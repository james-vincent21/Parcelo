import { execFileSync } from "node:child_process";

/** Brings the test database's schema up to date before any test runs. */
export default function setup() {
  const url =
    process.env.TEST_DATABASE_URL ?? "postgres://parcelo:parcelo@127.0.0.1:5440/parcelo_test";
  if (!/\/parcelo_test(\?|$)/.test(url)) {
    throw new Error(
      "Refusing to run: TEST_DATABASE_URL must point at a database named parcelo_test.",
    );
  }
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: "inherit",
  });
}
