import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { emailOTP } from "better-auth/plugins";
import { OTP, PASSWORD, type OtpPurpose } from "@parcelo/shared";
import { env, googleAuth, isProduction } from "../../config/env";
import { logger } from "../../lib/logger";
import { sendMailInBackground } from "../../lib/mailer";
import { db, mongoClient } from "../../lib/mongo";
import { deleteAdminInvite, hasAdminInvite } from "../users/admin-invites";
import { authStorage } from "../../lib/redis";
import { CLIENT_IP_HEADER } from "../../middleware/client-ip";
import { existingAccountEmail, otpEmail, welcomeEmail } from "./emails";
import { authActivity, isBanned, recordAuthEvent } from "./activity";
import { authBeforeHook } from "./hooks";
import { roleForNewUser } from "./roles";
import { generateOtp, startOtpCooldown } from "./otp";
import { assertHashedBeforeSave, hashPassword, verifyPassword } from "./password";

type WelcomeUser = Parameters<typeof welcomeEmail>[0];

/** Google serves a 96px photo by default; ask for a sharper one. */
function largerGooglePhoto(url: string | undefined): string | undefined {
  return url?.replace(/=s\d+-c$/, "=s256-c");
}

/**
 * Parcelo authentication.
 *
 * Where data lives:
 * - MongoDB: users, accounts (Google links, argon2 password hashes) and sessions.
 * - Redis: OTP codes (hashed, with a 10-minute expiry), resend cooldowns,
 *   rate-limit counters and a session cache.
 *
 * Mounted at /api/auth by auth.router.ts.
 */
export const auth = betterAuth({
  appName: "Parcelo",
  baseURL: env.BETTER_AUTH_URL,
  basePath: "/api/auth",
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [env.WEB_ORIGIN],

  database: mongodbAdapter(db, { client: mongoClient }),
  secondaryStorage: authStorage,

  logger: {
    level: isProduction ? "warn" : "info",
    log: (level, message, ...args) => logger[level]({ args }, `[auth] ${message}`),
  },

  user: {
    additionalFields: {
      phone: { type: "string", required: false },
      // "customer" | "rider" | "admin". Never writable by clients: sign-up
      // picks customer or rider through `accountType` (see roles.ts).
      role: { type: "string", required: false, defaultValue: "customer", input: false },
      // Riders only: "pending" until Parcelo approves them.
      riderStatus: { type: "string", required: false, input: false },
      // Staff can ban an account: it can't sign in, and its sessions end.
      banned: { type: "boolean", required: false, defaultValue: false, input: false },
      banReason: { type: "string", required: false, input: false },
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refreshed at most once a day
    // Keep sessions in MongoDB too, not only in the Redis cache.
    storeSessionInDatabase: true,
  },

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: PASSWORD.minLength,
    maxPasswordLength: PASSWORD.maxLength,
    revokeSessionsOnPasswordReset: true,
    // argon2id: the password is hashed before anything is saved.
    password: { hash: hashPassword, verify: verifyPassword },
    onExistingUserSignUp: async ({ user }) => {
      sendMailInBackground(existingAccountEmail(user.email));
    },
  },

  emailVerification: {
    // Verifying the code signs the person in, then the app shows success.
    autoSignInAfterVerification: true,
    // The account is ready now: send the "account created" email.
    afterEmailVerification: async (user) => {
      sendMailInBackground(welcomeEmail(user as WelcomeUser));
    },
  },

  socialProviders: googleAuth
    ? {
        google: {
          ...googleAuth,
          prompt: "select_account",
          mapProfileToUser: (profile) => ({ image: largerGooglePhoto(profile.picture) }),
        },
      }
    : {},

  account: {
    accountLinking: {
      enabled: true,
      // Google has already verified the email, so its account can join an
      // existing email + password account with the same address.
      trustedProviders: ["google"],
    },
  },

  databaseHooks: {
    user: {
      create: {
        // Email sign-ups send the choice in the body; Google sign-ups carry
        // it through the OAuth state.
        // Emails in ADMIN_EMAILS, or invited by staff (Admin -> Admins),
        // become staff, whatever they picked.
        before: async (user, ctx) => {
          const email = user.email.toLowerCase();
          if (env.ADMIN_EMAILS.includes(email) || (await hasAdminInvite(email))) {
            return { data: { ...user, role: "admin", riderStatus: null } };
          }
          const { role, riderStatus } = await roleForNewUser(
            ctx?.body as Record<string, unknown> | undefined,
          );
          return { data: { ...user, role, riderStatus } };
        },
        // Google sign-ups arrive already verified, so they're ready at once.
        // Email sign-ups get the welcome email after verifying instead.
        after: async (user) => {
          authActivity(); // a new account: the admin users list updates
          // An invitation works once.
          if ((user as { role?: string }).role === "admin") {
            deleteAdminInvite(user.email).catch((error: unknown) =>
              logger.error({ err: error }, "Couldn't remove a used admin invitation"),
            );
          }
          if (user.emailVerified) sendMailInBackground(welcomeEmail(user as WelcomeUser));
        },
      },
    },
    session: {
      create: {
        // Every way in (password, Google, verifying an email) makes a
        // session: a banned account is stopped here, and sign-ins are logged.
        before: async (session) => {
          if (await isBanned(session.userId)) {
            recordAuthEvent({
              type: "LOGIN_BLOCKED",
              userId: session.userId,
              ip: session.ipAddress ?? null,
              userAgent: session.userAgent ?? null,
            });
            throw new APIError("FORBIDDEN", {
              message:
                "This account has been banned. Contact Parcelo support if you think this is a mistake.",
              code: "ACCOUNT_BANNED",
            });
          }
        },
        after: async (session) => {
          recordAuthEvent({
            type: "LOGIN",
            userId: session.userId,
            ip: session.ipAddress ?? null,
            userAgent: session.userAgent ?? null,
          });
        },
      },
    },
    account: {
      create: {
        before: async (account) => {
          assertHashedBeforeSave(account);
        },
      },
      update: {
        before: async (account) => {
          assertHashedBeforeSave(account);
        },
      },
    },
  },

  rateLimit: {
    enabled: true,
    storage: "secondary-storage",
    window: 60,
    max: 100,
    // Per IP. Codes also have a per-email cooldown (see otp.ts).
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 10 * 60, max: 5 },
      "/email-otp/send-verification-otp": { window: 10 * 60, max: 6 },
      "/email-otp/request-password-reset": { window: 10 * 60, max: 6 },
      "/email-otp/verify-email": { window: 10 * 60, max: 10 },
      "/email-otp/reset-password": { window: 10 * 60, max: 10 },
      "/get-session": false,
    },
  },

  hooks: { before: authBeforeHook },

  plugins: [
    emailOTP({
      otpLength: OTP.length,
      expiresIn: OTP.expiresInSeconds,
      allowedAttempts: OTP.maxAttempts,
      generateOTP: () => generateOtp(),
      // Codes are stored hashed in Redis: even a Redis dump doesn't reveal them.
      storeOTP: "hashed",
      sendVerificationOnSignUp: true,
      overrideDefaultEmailVerification: true,
      disableSignUp: true,
      async sendVerificationOTP({ email, otp, type }) {
        if (type !== "email-verification" && type !== "forget-password") return;
        const purpose: OtpPurpose = type;
        // Codes sent automatically (on sign-up) start the resend cooldown too.
        await startOtpCooldown(email, purpose);
        sendMailInBackground(otpEmail({ email, otp, purpose }));
      },
    }),
  ],

  advanced: {
    cookiePrefix: "parcelo",
    useSecureCookies: isProduction,
    ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
  },
});

export type Session = typeof auth.$Infer.Session;

/** Ends every session of a user at once (on ban), in Redis and MongoDB. */
export async function revokeUserSessions(userId: string): Promise<void> {
  const context = await auth.$context;
  await context.internalAdapter.deleteUserSessions(userId);
}
