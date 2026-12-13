import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { closeRedis } from "../src/lib/redis.js";

const app = createApp();
const stamp = Date.now();
const doctorEmail = `doc-${stamp}@example.com`;
const assignedPatientEmail = `pat-assigned-${stamp}@example.com`;
const unassignedPatientEmail = `pat-other-${stamp}@example.com`;

let doctorToken = "";
let assignedPatientId = 0;
let unassignedPatientId = 0;
let patientToken = "";

describe("Doctor Role API", () => {
  beforeAll(async () => {
    const docRes = await request(app).post("/api/auth/register").send({
      name: "Dr. Test",
      email: doctorEmail,
      password: "Password123!",
      role: "DOCTOR",
    });
    doctorToken = docRes.body.token;
    const doctorId = docRes.body.user.id as number;

    const p1Res = await request(app).post("/api/auth/register").send({
      name: "Assigned Patient",
      email: assignedPatientEmail,
      password: "Password123!",
      role: "PATIENT",
      doctorId,
    });
    patientToken = p1Res.body.token;
    assignedPatientId = p1Res.body.user.id as number;

    await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ date: "2026-10-15", slot: "Morning (fasting)", value: 108 });

    const p2Res = await request(app).post("/api/auth/register").send({
      name: "Unassigned Patient",
      email: unassignedPatientEmail,
      password: "Password123!",
      role: "PATIENT",
    });
    unassignedPatientId = p2Res.body.user.id as number;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: {
        email: { in: [doctorEmail, assignedPatientEmail, unassignedPatientEmail] },
      },
    });
    await closeRedis();
    await prisma.$disconnect();
  });

  it("allows a doctor to list assigned patients and view their reports", async () => {
    const listRes = await request(app)
      .get("/api/doctor/patients")
      .set("Authorization", `Bearer ${doctorToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.patients).toHaveLength(1);
    expect(listRes.body.patients[0]).toMatchObject({
      id: assignedPatientId,
      email: assignedPatientEmail,
      readingCount: 1,
    });

    const reportRes = await request(app)
      .get(`/api/doctor/patients/${assignedPatientId}/reports?date=2026-10-15`)
      .set("Authorization", `Bearer ${doctorToken}`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.patient.id).toBe(assignedPatientId);
    expect(reportRes.body.daily).toMatchObject({
      count: 1,
      highest: 108,
      lowest: 108,
      average: 108,
    });

    const readingsRes = await request(app)
      .get(`/api/doctor/patients/${assignedPatientId}/readings?month=2026-10&status=normal`)
      .set("Authorization", `Bearer ${doctorToken}`);
    expect(readingsRes.status).toBe(200);
    expect(readingsRes.body.readings).toHaveLength(1);

    const searchRes = await request(app)
      .get("/api/doctor/patients?search=Assigned")
      .set("Authorization", `Bearer ${doctorToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.patients).toHaveLength(1);
    expect(searchRes.body.pagination.total).toBe(1);
  });

  it("denies access to unassigned patients and blocks patients from doctor routes", async () => {
    const deniedPatient = await request(app)
      .get(`/api/doctor/patients/${unassignedPatientId}/reports?date=2026-10-15`)
      .set("Authorization", `Bearer ${doctorToken}`);
    expect(deniedPatient.status).toBe(403);

    const patientCallingDoctorRoute = await request(app)
      .get("/api/doctor/patients")
      .set("Authorization", `Bearer ${patientToken}`);
    expect(patientCallingDoctorRoute.status).toBe(403);
  });
});
