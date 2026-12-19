/**
 * Public API of the auth module: log in, sign up (with Google or email),
 * email verification by code, and password reset by code. Talks to the
 * Express API through the Better Auth client.
 */
export { AuthPage, ForgotPasswordPage, VerifyEmailPage } from "./components/auth-page";
