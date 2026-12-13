import "dotenv/config";
import {
  createReminderQueue,
  scheduleDailyReminders,
  startReminderWorker,
} from "./jobs/reminderQueue.js";
import { prisma } from "./lib/prisma.js";

async function main() {
  const queue = createReminderQueue();
  await scheduleDailyReminders(queue);

  // Enqueue an immediate check on startup so logs are visible right away
  await queue.add("send-daily-reminders", {});

  const worker = startReminderWorker();
  console.log("Sweety BullMQ reminder worker started (daily schedule: 20:00).");

  const shutdown = async () => {
    await worker.close();
    await queue.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

main().catch((err) => {
  console.error("Worker startup failed:", err);
  process.exit(1);
});
