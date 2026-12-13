import "dotenv/config";
import bcrypt from "bcrypt";
import { ReadingSlot, Role } from "../src/generated/prisma/client.js";
import { prisma } from "../src/lib/prisma.js";

const SALT_ROUNDS = 10;

function daysAgoUtc(daysAgo: number): Date {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysAgo),
  );
}

function prevMonthUtc(day: number): Date {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, day));
  return d;
}

interface PatientSeed {
  name: string;
  email: string;
  readings: Array<{ date: Date; slot: ReadingSlot; value: number }>;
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

  const patients: PatientSeed[] = [
    {
      name: "Demo Patient",
      email: "demo@sweety.app",
      readings: [
        { date: prevMonthUtc(3), slot: ReadingSlot.MORNING_FASTING, value: 98 },
        { date: prevMonthUtc(3), slot: ReadingSlot.AFTER_BREAKFAST, value: 142 },
        { date: prevMonthUtc(10), slot: ReadingSlot.MORNING_FASTING, value: 105 },
        { date: prevMonthUtc(10), slot: ReadingSlot.AFTER_LUNCH, value: 164 },
        { date: prevMonthUtc(18), slot: ReadingSlot.AFTER_DINNER, value: 151 },
        { date: prevMonthUtc(25), slot: ReadingSlot.MORNING_FASTING, value: 94 },
        { date: prevMonthUtc(25), slot: ReadingSlot.AFTER_DINNER, value: 138 },
        { date: daysAgoUtc(22), slot: ReadingSlot.MORNING_FASTING, value: 102 },
        { date: daysAgoUtc(14), slot: ReadingSlot.AFTER_LUNCH, value: 148 },
        { date: daysAgoUtc(7), slot: ReadingSlot.MORNING_FASTING, value: 95 },
        { date: daysAgoUtc(3), slot: ReadingSlot.AFTER_DINNER, value: 132 },
        { date: daysAgoUtc(0), slot: ReadingSlot.MORNING_FASTING, value: 96 },
        { date: daysAgoUtc(0), slot: ReadingSlot.AFTER_BREAKFAST, value: 134 },
        { date: daysAgoUtc(0), slot: ReadingSlot.AFTER_LUNCH, value: 149 },
      ],
    },
    {
      name: "Aarav Mehta",
      email: "aarav.mehta@sweety.app",
      readings: [
        { date: prevMonthUtc(5), slot: ReadingSlot.MORNING_FASTING, value: 112 },
        { date: prevMonthUtc(12), slot: ReadingSlot.AFTER_LUNCH, value: 178 },
        { date: prevMonthUtc(20), slot: ReadingSlot.AFTER_DINNER, value: 165 },
        { date: daysAgoUtc(20), slot: ReadingSlot.MORNING_FASTING, value: 108 },
        { date: daysAgoUtc(10), slot: ReadingSlot.AFTER_BREAKFAST, value: 156 },
        { date: daysAgoUtc(4), slot: ReadingSlot.AFTER_LUNCH, value: 172 },
        { date: daysAgoUtc(0), slot: ReadingSlot.MORNING_FASTING, value: 104 },
      ],
    },
    {
      name: "Priya Menon",
      email: "priya.menon@sweety.app",
      readings: [
        { date: prevMonthUtc(4), slot: ReadingSlot.MORNING_FASTING, value: 66 },
        { date: prevMonthUtc(15), slot: ReadingSlot.AFTER_BREAKFAST, value: 118 },
        { date: daysAgoUtc(12), slot: ReadingSlot.MORNING_FASTING, value: 68 },
        { date: daysAgoUtc(5), slot: ReadingSlot.AFTER_LUNCH, value: 124 },
        { date: daysAgoUtc(1), slot: ReadingSlot.AFTER_DINNER, value: 116 },
        { date: daysAgoUtc(0), slot: ReadingSlot.MORNING_FASTING, value: 74 },
      ],
    },
    {
      name: "Rohan Kapoor",
      email: "rohan.kapoor@sweety.app",
      readings: [
        { date: prevMonthUtc(8), slot: ReadingSlot.MORNING_FASTING, value: 128 },
        { date: prevMonthUtc(19), slot: ReadingSlot.AFTER_DINNER, value: 194 },
        { date: daysAgoUtc(18), slot: ReadingSlot.AFTER_LUNCH, value: 186 },
        { date: daysAgoUtc(9), slot: ReadingSlot.MORNING_FASTING, value: 121 },
        { date: daysAgoUtc(2), slot: ReadingSlot.AFTER_BREAKFAST, value: 168 },
        { date: daysAgoUtc(0), slot: ReadingSlot.AFTER_LUNCH, value: 182 },
      ],
    },
    {
      name: "Ananya Iyer",
      email: "ananya.iyer@sweety.app",
      readings: [
        { date: prevMonthUtc(2), slot: ReadingSlot.MORNING_FASTING, value: 92 },
        { date: prevMonthUtc(14), slot: ReadingSlot.AFTER_BREAKFAST, value: 129 },
        { date: daysAgoUtc(11), slot: ReadingSlot.AFTER_LUNCH, value: 136 },
        { date: daysAgoUtc(6), slot: ReadingSlot.MORNING_FASTING, value: 89 },
        { date: daysAgoUtc(0), slot: ReadingSlot.MORNING_FASTING, value: 91 },
        { date: daysAgoUtc(0), slot: ReadingSlot.AFTER_BREAKFAST, value: 126 },
      ],
    },
  ];

  for (const p of patients) {
    const user = await prisma.user.upsert({
      where: { email: p.email },
      update: {
        name: p.name,
        role: Role.PATIENT,
        doctorId: doctor.id,
        passwordHash,
      },
      create: {
        name: p.name,
        email: p.email,
        role: Role.PATIENT,
        doctorId: doctor.id,
        passwordHash,
      },
    });

    for (const r of p.readings) {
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
  }

  console.log(
    `Seeded doctor ${doctor.email} with ${patients.length} assigned patients (password: Password123!).`,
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
