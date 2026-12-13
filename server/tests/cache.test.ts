import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { closeRedis } from "../src/lib/redis.js";

const app = createApp();
const email = `cache-test-${Date.now()}@example.com`;
let token = "";

describe("Redis Report Caching", () => {
  beforeAll(async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Cache User",
      email,
      password: "Password123!",
    });
    token = res.body.token;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await closeRedis();
    await prisma.$disconnect();
  });

  it("caches reports on GET and invalidates cache when readings change", async () => {
    const first = await request(app)
      .get("/api/reports?date=2026-10-15")
      .set("Authorization", `Bearer ${token}`);
    expect(first.status).toBe(200);
    expect(first.headers["x-cache"]).toBe("MISS");
    expect(first.body.daily.count).toBe(0);

    const second = await request(app)
      .get("/api/reports?date=2026-10-15")
      .set("Authorization", `Bearer ${token}`);
    expect(second.status).toBe(200);
    expect(second.headers["x-cache"]).toBe("HIT");
    expect(second.body.daily.count).toBe(0);

    // Mutate reading -> should invalidate cached report
    const created = await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${token}`)
      .send({ date: "2026-10-15", slot: "Morning (fasting)", value: 102 });
    expect(created.status).toBe(201);

    const afterAdd = await request(app)
      .get("/api/reports?date=2026-10-15")
      .set("Authorization", `Bearer ${token}`);
    expect(afterAdd.status).toBe(200);
    expect(afterAdd.headers["x-cache"]).toBe("MISS");
    expect(afterAdd.body.daily.count).toBe(1);
    expect(afterAdd.body.daily.average).toBe(102);
  });
});
