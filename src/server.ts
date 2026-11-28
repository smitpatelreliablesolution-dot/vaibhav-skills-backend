import { env } from "./config/env.js";
import { connectMongo, disconnectMongo } from "./db/mongo.js";
import { seedDatabase } from "./db/seed-data.js";
import { createApp } from "./app.js";

async function startServer() {
  await connectMongo();
  console.log(`Connected to MongoDB cluster (db: ${env.mongodbDbName})`);

  // Auto-seed on startup (upsert — safe to run every time)
  await seedDatabase();
  console.log("Database seeded / verified.");

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`Vaibhav Silks Backend API listening on http://localhost:${env.port}`);
    console.log(`Admin Portal available at http://localhost:${env.port}/admin`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await disconnectMongo();
      process.exit(0);
    });
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
