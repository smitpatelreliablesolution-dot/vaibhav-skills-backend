import { connectMongo, disconnectMongo } from "./mongo.js";
import { seedDatabase } from "./seed-data.js";

async function main() {
  await connectMongo();
  await seedDatabase();
  console.log("MongoDB cluster connected and Vaibhav Silks collections seeded.");
}

main()
  .catch((err) => {
    console.error("MongoDB seed failed:", err);
    process.exit(1);
  })
  .finally(() => disconnectMongo());
