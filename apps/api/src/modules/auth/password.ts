import { hash, verify } from "@node-rs/argon2";

/**
 * Argon2id with the OWASP-recommended baseline (19 MiB, 2 passes, 1 lane).
 * `algorithm: 2` is Argon2id; the package's enum is a const enum, which
 * isolated modules can't import.
 */
const ARGON2ID = {
  algorithm: 2,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

/** Every stored password hash starts with this. */
const ARGON2ID_PREFIX = "$argon2id$";

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2ID);
}

/** Constant-time check of a password against its stored hash. */
export async function verifyPassword({
  hash: stored,
  password,
}: {
  hash: string;
  password: string;
}): Promise<boolean> {
  if (!isPasswordHash(stored)) return false;
  return verify(stored, password);
}

export function isPasswordHash(value: string): boolean {
  return value.startsWith(ARGON2ID_PREFIX);
}

/**
 * Pre-save check for credential accounts: runs right before an account is
 * written to MongoDB (create and update). Passwords are hashed with argon2
 * before they get here; this refuses the write if a value that isn't an
 * argon2id hash ever slips through, so a plain-text password can never be
 * stored.
 */
export function assertHashedBeforeSave(account: Record<string, unknown>): void {
  const password = account.password;
  if (password == null) return;
  if (typeof password !== "string" || !isPasswordHash(password)) {
    throw new Error("Refusing to save a password that isn't an argon2id hash.");
  }
}
