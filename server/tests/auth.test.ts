import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

const app = createApp();
const testEmail = `auth-test-${Date.now()}@example.com`;

describe("Auth API", () => {
  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: testEmail } });
    await prisma.$disconnect();
  });

  it("registers a new user and stores a bcrypt-hashed password", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Alice",
      email: testEmail,
      password: "Password123!",
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({ name: "Alice", email: testEmail });
    expect(res.body.user.passwordHash).toBeUndefined();

    const dbUser = await prisma.user.findUnique({ where: { email: testEmail } });
    expect(dbUser).not.toBeNull();
    expect(dbUser?.passwordHash).not.toBe("Password123!");
    expect(dbUser?.passwordHash.startsWith("$2")).toBe(true);
  });

  it("rejects duplicate email registration with 409", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Alice Again",
      email: testEmail,
      password: "Password123!",
    });

    expect(res.status).toBe(409);
    expect(res.body.error).toBe("An account with this email already exists.");
  });

  it("logs in with valid credentials and rejects wrong password", async () => {
    const okRes = await request(app).post("/api/auth/login").send({
      email: testEmail,
      password: "Password123!",
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.token).toBeTruthy();

    const badRes = await request(app).post("/api/auth/login").send({
      email: testEmail,
      password: "WrongPassword",
    });
    expect(badRes.status).toBe(401);
    expect(badRes.body.error).toBe("Invalid email or password.");
  });

  it("requires a valid Bearer token on /api/auth/me", async () => {
    const unauth = await request(app).get("/api/auth/me");
    expect(unauth.status).toBe(401);

    const login = await request(app).post("/api/auth/login").send({
      email: testEmail,
      password: "Password123!",
    });
    const me = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${login.body.token}`);

    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(testEmail);
  });
});
