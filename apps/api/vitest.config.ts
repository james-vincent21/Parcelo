import { defineConfig } from "vitest/config";

/**
 * Tests run against real databases from docker compose, never mocks, and
 * never the development data:
 *   Postgres  parcelo_test on the docker server (TEST_DATABASE_URL)
 *   MongoDB   the docker one, database parcelo_test (TEST_MONGODB_URI)
 *   Redis     the docker one, database 1
 * Every value has a default, so a clean clone only needs `docker compose up -d`.
 */
const testEnv = {
  NODE_ENV: "test",
  LOG_LEVEL: "warn",
  WEB_ORIGIN: "http://localhost:3000",
  BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-1234",
  BETTER_AUTH_URL: "http://localhost:3000",
  DATABASE_URL:
    process.env.TEST_DATABASE_URL ?? "postgres://parcelo:parcelo@127.0.0.1:5440/parcelo_test",
  MONGODB_URI: process.env.TEST_MONGODB_URI ?? "mongodb://127.0.0.1:27030",
  MONGODB_DB: "parcelo_test",
  REDIS_URL: "redis://127.0.0.1:6390/1",
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: "1025",
  SMTP_SECURE: "false",
  MAIL_FROM: "Parcelo <test@parcelo.test>",
  ADMIN_EMAILS: "boss@parcelo.test",
};

export default defineConfig({
  test: {
    env: testEnv,
    globalSetup: ["./test/global-setup.ts"],
    // One database: test files run one after another.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
