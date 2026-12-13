import "dotenv/config";
import bcrypt from "bcrypt";
import { ReadingSlot, Role } from "../src/generated/prisma/client.js";
import { prisma } from "../src/lib/prisma.js";
import { closeRedis, invalidateUserReports } from "../src/lib/redis.js";

const SALT_ROUNDS = 10;

interface ReadingSeed {
  date: Date;
  slot: ReadingSlot;
  value: number;
}

interface PatientProfile {
  name: string;
  email: string;
  baseline: number;
  variance: number;
}

const ALL_SLOTS: ReadingSlot[] = [
  ReadingSlot.MORNING_FASTING,
  ReadingSlot.AFTER_BREAKFAST,
  ReadingSlot.AFTER_LUNCH,
  ReadingSlot.AFTER_DINNER,
];

const SLOT_OFFSET: Record<ReadingSlot, number> = {
  [ReadingSlot.MORNING_FASTING]: -12,
  [ReadingSlot.AFTER_BREAKFAST]: 22,
  [ReadingSlot.AFTER_LUNCH]: 34,
  [ReadingSlot.AFTER_DINNER]: 26,
};

/**
 * Generates deterministic readings across the current month and past 3 months,
 * never exceeding today's UTC calendar date.
 */
function buildThreeMonthReadings(
  baseline: number,
  variance: number,
  seedOffset: number,
): ReadingSeed[] {
  const now = new Date();
  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const readings: ReadingSeed[] = [];

  for (let monthsAgo = 0; monthsAgo <= 3; monthsAgo++) {
    const targetMonth = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 1),
    );
    const year = targetMonth.getUTCFullYear();
    const month = targetMonth.getUTCMonth();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

    const sampleDays = [2, 5, 9, 12, 15, 19, 23, 27];
    for (const day of sampleDays) {
      if (day > daysInMonth) continue;
      const date = new Date(Date.UTC(year, month, day));
      if (date > todayUtc) continue;

      // Pick 2-3 slots per sampled day deterministically
      const slotsForDay = ALL_SLOTS.filter(
        (_, idx) => (day + idx + seedOffset) % 2 === 0 || idx === 0,
      ).slice(0, 3);

      for (const slot of slotsForDay) {
        const wave = ((day * 7 + monthsAgo * 13 + seedOffset * 5) % (variance * 2)) - variance;
        const raw = baseline + SLOT_OFFSET[slot] + wave;
        const value = Math.max(52, Math.min(320, raw));
        readings.push({ date, slot, value });
      }
    }
  }

  // Ensure today has readings for immediate Daily schedule visibility
  readings.push(
    { date: todayUtc, slot: ReadingSlot.MORNING_FASTING, value: Math.max(58, baseline - 8) },
    { date: todayUtc, slot: ReadingSlot.AFTER_BREAKFAST, value: baseline + 24 },
  );

  // Deduplicate by (date, slot) in case today overlapped a sample day
  const unique = new Map<string, ReadingSeed>();
  for (const r of readings) {
    unique.set(`${r.date.toISOString().slice(0, 10)}:${r.slot}`, r);
  }
  return Array.from(unique.values());
}

async function main(): Promise<void> {
  const passwordHash = await bcrypt.hash("Password123!", SALT_ROUNDS);

  const doctor = await prisma.user.upsert({
    where: { email: "doctor@sweety.app" },
    update: { name: "Dr. Sarah Nair", role: Role.DOCTOR, passwordHash },
    create: {
      name: "Dr. Sarah Nair",
      email: "doctor@sweety.app",
      role: Role.DOCTOR,
      passwordHash,
    },
  });

  const profiles: PatientProfile[] = [
    { name: "Demo Patient", email: "demo@sweety.app", baseline: 108, variance: 22 },
    { name: "Aarav Mehta", email: "aarav.mehta@sweety.app", baseline: 124, variance: 28 },
    { name: "Priya Menon", email: "priya.menon@sweety.app", baseline: 82, variance: 20 },
    { name: "Rohan Kapoor", email: "rohan.kapoor@sweety.app", baseline: 138, variance: 30 },
    { name: "Ananya Iyer", email: "ananya.iyer@sweety.app", baseline: 98, variance: 16 },
  ];

  let totalReadings = 0;

  for (const [index, profile] of profiles.entries()) {
    const user = await prisma.user.upsert({
      where: { email: profile.email },
      update: {
        name: profile.name,
        role: Role.PATIENT,
        doctorId: doctor.id,
        passwordHash,
      },
      create: {
        name: profile.name,
        email: profile.email,
        role: Role.PATIENT,
        doctorId: doctor.id,
        passwordHash,
      },
    });

    const readings = buildThreeMonthReadings(
      profile.baseline,
      profile.variance,
      index + 1,
    );

    for (const r of readings) {
      await prisma.reading.upsert({
        where: {
          userId_date_slot: {
            userId: user.id,
            date: r.date,
            slot: r.slot,
          },
        },
        update: { value: r.value },
        create: {
          userId: user.id,
          date: r.date,
          slot: r.slot,
          value: r.value,
        },
      });
    }

    await invalidateUserReports(user.id);
    totalReadings += readings.length;
  }

  console.log(
    `Seeded doctor ${doctor.email} with ${profiles.length} patients and ${totalReadings} readings across the last 3+ months.`,
  );
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await closeRedis();
    await prisma.$disconnect();
  });
