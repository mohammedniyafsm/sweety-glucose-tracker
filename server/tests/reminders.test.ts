import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { getTodayIsoDate } from "../src/lib/dateUtils.js";
import { prisma } from "../src/lib/prisma.js";
import { processDailyReminders } from "../src/jobs/reminderService.js";
import { closeRedis } from "../src/lib/redis.js";

const app = createApp();
const stamp = Date.now();
const fullUserEmail = `rem-full-${stamp}@example.com`;
const partialUserEmail = `rem-part-${stamp}@example.com`;

describe("Daily Reminder Job", () => {
  const today = getTodayIsoDate();

  beforeAll(async () => {
    const resFull = await request(app).post("/api/auth/register").send({
      name: "Full User",
      email: fullUserEmail,
      password: "Password123!",
    });
    const fullToken = resFull.body.token;

    for (const [slot, value] of [
      ["Morning (fasting)", 95],
      ["After breakfast", 130],
      ["After lunch", 142],
      ["After dinner", 136],
    ] as const) {
      await request(app)
        .post("/api/readings")
        .set("Authorization", `Bearer ${fullToken}`)
        .send({ date: today, slot, value });
    }

    const resPartial = await request(app).post("/api/auth/register").send({
      name: "Partial User",
      email: partialUserEmail,
      password: "Password123!",
    });
    await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${resPartial.body.token}`)
      .send({ date: today, slot: "Morning (fasting)", value: 101 });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [fullUserEmail, partialUserEmail] } },
    });
    await closeRedis();
    await prisma.$disconnect();
  });

  it("includes users with fewer than 4 readings and excludes users with 4", async () => {
    const result = await processDailyReminders(today);
    const emails = result.reminders.map((r) => r.email);

    expect(emails).toContain(partialUserEmail);
    expect(emails).not.toContain(fullUserEmail);

    const partialTarget = result.reminders.find(
      (r) => r.email === partialUserEmail,
    );
    expect(partialTarget).toMatchObject({ count: 1, remaining: 3 });
  });
});
