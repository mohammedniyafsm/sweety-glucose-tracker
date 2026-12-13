import "dotenv/config";
import bcrypt from "bcrypt";
import { ReadingSlot, Role } from "../src/generated/prisma/client.js";
import { prisma } from "../src/lib/prisma.js";

const SALT_ROUNDS = 10;

function utcDate(year: number, monthIndex: number, day: number): Date {
  return new Date(Date.UTC(year, monthIndex, day));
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

  const demoEmail = "demo@sweety.app";
  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {
      name: "Demo Patient",
      role: Role.PATIENT,
      doctorId: doctor.id,
      passwordHash,
    },
    create: {
      name: "Demo Patient",
      email: demoEmail,
      role: Role.PATIENT,
      doctorId: doctor.id,
      passwordHash,
    },
  });

  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const today = now.getUTCDate();

  const prevMonthDate = new Date(Date.UTC(y, m - 1, 1));
  const py = prevMonthDate.getUTCFullYear();
  const pm = prevMonthDate.getUTCMonth();

  const sampleReadings: Array<{ date: Date; slot: ReadingSlot; value: number }> = [
    // Previous month sample readings (for Monthly report)
    { date: utcDate(py, pm, 3), slot: ReadingSlot.MORNING_FASTING, value: 98 },
    { date: utcDate(py, pm, 3), slot: ReadingSlot.AFTER_BREAKFAST, value: 142 },
    { date: utcDate(py, pm, 10), slot: ReadingSlot.MORNING_FASTING, value: 105 },
    { date: utcDate(py, pm, 10), slot: ReadingSlot.AFTER_LUNCH, value: 164 },
    { date: utcDate(py, pm, 18), slot: ReadingSlot.AFTER_DINNER, value: 151 },
    { date: utcDate(py, pm, 25), slot: ReadingSlot.MORNING_FASTING, value: 94 },
    { date: utcDate(py, pm, 25), slot: ReadingSlot.AFTER_DINNER, value: 138 },
  ];

  // Current month readings up to today (for Daily and Month-to-date reports)
  if (today >= 2) {
    sampleReadings.push(
      { date: utcDate(y, m, 1), slot: ReadingSlot.MORNING_FASTING, value: 101 },
      { date: utcDate(y, m, 1), slot: ReadingSlot.AFTER_BREAKFAST, value: 136 },
      { date: utcDate(y, m, 1), slot: ReadingSlot.AFTER_LUNCH, value: 158 },
    );
  }

  sampleReadings.push(
    { date: utcDate(y, m, today), slot: ReadingSlot.MORNING_FASTING, value: 96 },
    { date: utcDate(y, m, today), slot: ReadingSlot.AFTER_BREAKFAST, value: 134 },
    { date: utcDate(y, m, today), slot: ReadingSlot.AFTER_LUNCH, value: 149 },
  );

  for (const r of sampleReadings) {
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

  console.log(
    `Seeded user ${user.email} (password: Password123!) with ${sampleReadings.length} readings.`,
  );
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
