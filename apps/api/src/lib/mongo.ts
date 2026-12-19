import { MongoClient } from "mongodb";
import { env } from "../config/env";
import { logger } from "./logger";

/**
 * The one MongoDB connection for the process. The driver pools connections
 * itself, so every module shares this client.
 */
export const mongoClient = new MongoClient(env.MONGODB_URI, {
  appName: "parcelo-api",
  maxPoolSize: 20,
  // Atlas can be far away on a slow network: allow time to connect.
  serverSelectionTimeoutMS: 30_000,
  connectTimeoutMS: 30_000,
});

export const db = mongoClient.db(env.MONGODB_DB);

export async function connectMongo(): Promise<void> {
  // One slow moment shouldn't stop the API from starting: try a few times.
  for (let attempt = 1; ; attempt++) {
    try {
      await mongoClient.connect();
      await db.command({ ping: 1 });
      break;
    } catch (error) {
      if (attempt >= 4) throw error;
      logger.warn({ attempt, err: error }, "MongoDB not reachable yet, retrying");
      await new Promise((resolve) => setTimeout(resolve, attempt * 2_000));
    }
  }
  logger.info({ db: env.MONGODB_DB }, "MongoDB connected");
}

export async function pingMongo(): Promise<boolean> {
  try {
    await db.command({ ping: 1 });
    return true;
  } catch {
    return false;
  }
}

export async function closeMongo(): Promise<void> {
  await mongoClient.close();
}
