import mongoose from "mongoose";
import { env } from "../config/env.js";

mongoose.set("strictQuery", true);

export async function connectMongo(uriOverride?: string): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  const uri = uriOverride || env.mongodbUri;
  return mongoose.connect(uri, {
    dbName: env.mongodbDbName,
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 10000,
  });
}

export async function disconnectMongo(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function isMongoConnected(): boolean {
  return mongoose.connection.readyState === 1;
}
