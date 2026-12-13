import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

const app = createApp();
const stamp = Date.now();
const userAEmail = `readings-a-${stamp}@example.com`;
const userBEmail = `readings-b-${stamp}@example.com`;

let tokenA = "";
let tokenB = "";
const testDate = "2026-10-15";

function getFutureDateIso(): string {
  const future = new Date();
  future.setDate(future.getDate() + 2);
  return future.toLocaleDateString("en-CA");
}

describe("Readings API", () => {
  beforeAll(async () => {
    const resA = await request(app).post("/api/auth/register").send({
      name: "User A",
      email: userAEmail,
      password: "Password123!",
    });
    tokenA = resA.body.token;

    const resB = await request(app).post("/api/auth/register").send({
      name: "User B",
      email: userBEmail,
      password: "Password123!",
    });
    tokenB = resB.body.token;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [userAEmail, userBEmail] } },
    });
    await prisma.$disconnect();
  });

  it("rejects missing value, out-of-range values, decimals, and future dates", async () => {
    const missing = await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ date: testDate, slot: "Morning (fasting)", value: "" });
    expect(missing.status).toBe(400);
    expect(missing.body.error).toBe("Please enter a glucose value.");

    const tooLow = await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ date: testDate, slot: "Morning (fasting)", value: 39 });
    expect(tooLow.status).toBe(400);
    expect(tooLow.body.error).toBe("Value must be between 40 and 600 mg/dl.");

    const tooHigh = await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ date: testDate, slot: "Morning (fasting)", value: 601 });
    expect(tooHigh.status).toBe(400);
    expect(tooHigh.body.error).toBe("Value must be between 40 and 600 mg/dl.");

    const decimal = await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ date: testDate, slot: "Morning (fasting)", value: 120.5 });
    expect(decimal.status).toBe(400);
    expect(decimal.body.error).toBe("Value must be between 40 and 600 mg/dl.");

    const future = await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ date: getFutureDateIso(), slot: "Morning (fasting)", value: 110 });
    expect(future.status).toBe(400);
    expect(future.body.error).toBe("Date cannot be in the future.");
  });

  it("enforces one reading per slot per day and max 4 readings per day", async () => {
    const r1 = await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ date: testDate, slot: "After lunch", value: 145 });
    expect(r1.status).toBe(201);

    // Duplicate slot on same day
    const dupSlot = await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ date: testDate, slot: "After lunch", value: 150 });
    expect(dupSlot.status).toBe(409);
    expect(dupSlot.body.error).toBe(
      "You already have an After lunch reading for this date.",
    );

    // Fill remaining 3 slots
    await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ date: testDate, slot: "Morning (fasting)", value: 95 });
    await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ date: testDate, slot: "After breakfast", value: 132 });
    await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ date: testDate, slot: "After dinner", value: 138 });

    // 5th reading on the same day
    const fifth = await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ date: testDate, slot: "Morning (fasting)", value: 100 });
    expect(fifth.status).toBe(400);
    expect(fifth.body.error).toBe("You can add only 4 readings per day.");
  });

  it("isolates readings per user and supports edit, pagination, and delete", async () => {
    const listA = await request(app)
      .get("/api/readings?page=1&limit=2")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(listA.status).toBe(200);
    expect(listA.body.readings).toHaveLength(2);
    expect(listA.body.pagination).toMatchObject({
      page: 1,
      limit: 2,
      total: 4,
      totalPages: 2,
    });

    const listB = await request(app)
      .get("/api/readings")
      .set("Authorization", `Bearer ${tokenB}`);
    expect(listB.status).toBe(200);
    expect(listB.body.readings).toHaveLength(0);

    const targetId = listA.body.readings[0].id as number;

    // User B cannot edit or delete User A's reading
    const forbiddenEdit = await request(app)
      .put(`/api/readings/${targetId}`)
      .set("Authorization", `Bearer ${tokenB}`)
      .send({ date: testDate, slot: "Morning (fasting)", value: 111 });
    expect(forbiddenEdit.status).toBe(404);

    const forbiddenDelete = await request(app)
      .delete(`/api/readings/${targetId}`)
      .set("Authorization", `Bearer ${tokenB}`);
    expect(forbiddenDelete.status).toBe(404);

    // User A can update and delete their own reading
    const updated = await request(app)
      .put(`/api/readings/${targetId}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        date: testDate,
        slot: listA.body.readings[0].slot,
        value: 115,
      });
    expect(updated.status).toBe(200);
    expect(updated.body.reading.value).toBe(115);

    const deleted = await request(app)
      .delete(`/api/readings/${targetId}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(deleted.status).toBe(204);
  });

  it("filters readings by month and glucose status", async () => {
    const byMonth = await request(app)
      .get("/api/readings?month=2026-10")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(byMonth.status).toBe(200);
    expect(byMonth.body.readings.length).toBeGreaterThanOrEqual(1);

    const elevatedOnly = await request(app)
      .get("/api/readings?month=2026-10&status=elevated")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(elevatedOnly.status).toBe(200);
    for (const r of elevatedOnly.body.readings as Array<{ value: number }>) {
      expect(r.value).toBeGreaterThan(140);
    }
  });
});
