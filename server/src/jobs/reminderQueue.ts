import { Queue, Worker } from "bullmq";
import { processDailyReminders } from "./reminderService.js";

export const REMINDER_QUEUE_NAME = "daily-glucose-reminders";

function getConnectionOptions() {
  const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
  const parsed = new URL(redisUrl);
  return {
    host: parsed.hostname,
    port: Number(parsed.port || 6379),
    ...(parsed.password ? { password: parsed.password } : {}),
  };
}

export function createReminderQueue(): Queue {
  return new Queue(REMINDER_QUEUE_NAME, {
    connection: getConnectionOptions(),
  });
}

export async function scheduleDailyReminders(queue: Queue): Promise<void> {
  await queue.upsertJobScheduler(
    "daily-glucose-reminder-8pm",
    { pattern: "0 20 * * *" },
    { name: "send-daily-reminders", data: {} },
  );
}

export function startReminderWorker(): Worker {
  const worker = new Worker(
    REMINDER_QUEUE_NAME,
    async (job) => {
      const dateIso =
        typeof job.data?.date === "string" ? job.data.date : undefined;
      return processDailyReminders(dateIso);
    },
    { connection: getConnectionOptions() },
  );

  worker.on("completed", (job, result) => {
    console.log(
      `[BullMQ] Job ${job.id} completed: ${result.reminders.length} reminder(s) logged for ${result.date}.`,
    );
  });

  worker.on("failed", (job, err) => {
    console.error(`[BullMQ] Job ${job?.id ?? "unknown"} failed:`, err);
  });

  return worker;
}
