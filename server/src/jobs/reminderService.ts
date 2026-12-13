import { Role } from "../generated/prisma/client.js";
import { getTodayIsoDate, parseIsoDateOnly } from "../lib/dateUtils.js";
import { prisma } from "../lib/prisma.js";

const DAILY_TARGET_READINGS = 4;

export interface ReminderTarget {
  userId: number;
  name: string;
  email: string;
  count: number;
  remaining: number;
}

/**
 * Finds users who have recorded fewer than 4 glucose readings on the given date.
 */
export async function findUsersNeedingReminder(
  targetDate: Date,
): Promise<ReminderTarget[]> {
  const users = await prisma.user.findMany({
    where: { role: Role.PATIENT },
    select: {
      id: true,
      name: true,
      email: true,
      _count: {
        select: {
          readings: {
            where: { date: targetDate },
          },
        },
      },
    },
  });

  return users
    .filter((u) => u._count.readings < DAILY_TARGET_READINGS)
    .map((u) => ({
      userId: u.id,
      name: u.name,
      email: u.email,
      count: u._count.readings,
      remaining: DAILY_TARGET_READINGS - u._count.readings,
    }));
}

/**
 * Logs daily reminder entries for every user with fewer than 4 readings.
 */
export async function processDailyReminders(
  dateIso = getTodayIsoDate(),
): Promise<{ date: string; reminders: ReminderTarget[] }> {
  const targetDate = parseIsoDateOnly(dateIso);
  if (!targetDate) {
    throw new Error(`Invalid date for reminder job: ${dateIso}`);
  }

  const reminders = await findUsersNeedingReminder(targetDate);
  for (const r of reminders) {
    console.log(
      `[Reminder] ${r.name} <${r.email}> has ${r.count}/${DAILY_TARGET_READINGS} readings on ${dateIso} (${r.remaining} remaining).`,
    );
  }

  return { date: dateIso, reminders };
}
