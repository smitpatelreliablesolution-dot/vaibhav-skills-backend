import { env } from "../config/env.js";
import { connectMongo, disconnectMongo } from "../db/mongo.js";
import { writeBackupSnapshot } from "../services/backup.js";

async function runCliBackup() {
  await connectMongo(env.mongodbUri);
  try {
    const meta = await writeBackupSnapshot(true);
    console.log(
      `Snapshot written: ${meta.filename} (${meta.sizeBytes} bytes) in ${env.backupDir}`
    );
  } finally {
    await disconnectMongo();
  }
}

runCliBackup().catch((err) => {
  console.error("Backup CLI failed:", err);
  process.exit(1);
});
