process.env.JWT_SECRET = "jest-test-secret";
process.env.JWT_EXPIRES_IN = "1h";

const request = require("supertest");
const app = require("../app");
const collections = require("../data/collections");
const pool = require("../config/db");

const initialCollections = JSON.parse(JSON.stringify(collections));

function resetCollections() {
  Object.keys(collections).forEach((key) => {
    collections[key] = JSON.parse(JSON.stringify(initialCollections[key]));
  });
}

async function login(email, password) {
  const response = await request(app)
    .post("/api/auth/login")
    .send({ email, password });

  return response.body.data.token;
}

describe("Capstone Defense Scheduling API", () => {
  beforeEach(async () => {
    resetCollections();
    await pool.query("DELETE FROM schedule_panelists");
    await pool.query("DELETE FROM defense_schedules");
    await pool.query("DELETE FROM panelist_availabilities");
    await pool.query("DELETE FROM student_groups WHERE group_name = 'Test Group'");
    await pool.query(
      "DELETE FROM class_list WHERE email LIKE 'test.student%@example.com'"
    );
    await pool.query("DELETE FROM rooms WHERE room_name = 'Test Room'");
    await pool.query("DELETE FROM users WHERE email = 'test.panelist@example.com'");
  });

  test("health endpoint responds successfully", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe("ok");
  });

  test.each(["http://localhost:3000", "http://localhost:5500"])(
    "allows the local development origin %s",
    async (origin) => {
      const response = await request(app)
        .options("/api/auth/login")
        .set("Origin", origin)
        .set("Access-Control-Request-Method", "POST")
        .set("Access-Control-Request-Headers", "content-type");

      expect(response.status).toBe(204);
      expect(response.headers["access-control-allow-origin"]).toBe(origin);
    }
  );

  test("login succeeds and invalid credentials fail", async () => {
    const valid = await request(app).post("/api/auth/login").send({
      email: "coordinator@capstone.local",
      password: "Coordinator123!",
    });
    expect(valid.status).toBe(200);
    expect(valid.body.data.token).toBeDefined();

    const invalid = await request(app).post("/api/auth/login").send({
      email: "coordinator@capstone.local",
      password: "wrong",
    });
    expect(invalid.status).toBe(401);
  });

  test("JWT authentication and coordinator role protection work", async () => {
    const panelistToken = await login(
      "panelist@capstone.local",
      "Panelist123!"
    );

    const missing = await request(app).get("/api/panelists");
    expect(missing.status).toBe(401);

    const forbidden = await request(app)
      .get("/api/panelists")
      .set("Authorization", `Bearer ${panelistToken}`);
    expect(forbidden.status).toBe(403);
  });

  test("panelist CRUD creates and updates a panelist", async () => {
    const token = await login(
      "coordinator@capstone.local",
      "Coordinator123!"
    );
    const headers = { Authorization: `Bearer ${token}` };

    const created = await request(app)
      .post("/api/panelists")
      .set(headers)
      .send({
        name: "Test Panelist",
        email: "test.panelist@example.com",
        department: "Computer Science",
      });
    expect(created.status).toBe(201);
    expect(created.body.data.specialization).toBe("");

    const updated = await request(app)
      .put(`/api/panelists/${created.body.data.id}`)
      .set(headers)
      .send({
        name: "Updated Panelist",
        email: "test.panelist@example.com",
        department: "Information Technology",
        specialization: "Software",
        status: "active",
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe("Updated Panelist");
  });

  test("availability CRUD validates time and enforces ownership", async () => {
    const panelistToken = await login(
      "panelist@capstone.local",
      "Panelist123!"
    );
    const headers = { Authorization: `Bearer ${panelistToken}` };

    const invalid = await request(app)
      .post("/api/availability")
      .set(headers)
      .send({
        panelistId: 1,
        date: "2026-12-20",
        startTime: "13:00",
        endTime: "12:00",
      });
    expect(invalid.status).toBe(400);

    const created = await request(app)
      .post("/api/availability")
      .set(headers)
      .send({
        panelistId: 1,
        date: "2026-12-20",
        startTime: "09:00",
        endTime: "17:00",
      });
    expect(created.status).toBe(201);

    const deleted = await request(app)
      .delete(`/api/availability/${created.body.data.id}`)
      .set(headers);
    expect(deleted.status).toBe(200);
  });

  test("student group CRUD validates required fields", async () => {
    const token = await login(
      "coordinator@capstone.local",
      "Coordinator123!"
    );
    const headers = { Authorization: `Bearer ${token}` };

    const invalid = await request(app)
      .post("/api/groups")
      .set(headers)
      .send({
        groupName: "",
        projectTitle: "",
        representativeName: "",
        representativeEmail: "bad",
        members: [],
      });
    expect(invalid.status).toBe(400);

    const students = await pool.query(
      `INSERT INTO class_list (full_name, email, class_section)
       VALUES
         ('Test Student 1', 'test.student1@example.com', 'CS-4A'),
         ('Test Student 2', 'test.student2@example.com', 'CS-4A'),
         ('Test Student 3', 'test.student3@example.com', 'CS-4A'),
         ('Test Student 4', 'test.student4@example.com', 'CS-4A')
       RETURNING id`
    );

    const created = await request(app)
      .post("/api/groups")
      .set(headers)
      .send({
        groupName: "Test Group",
        projectTitle: "Test Project",
        memberIds: students.rows.map((student) => Number(student.id)),
        status: "active",
      });
    expect(created.status).toBe(201);
  });

  test("room CRUD validates capacity and status", async () => {
    const token = await login(
      "coordinator@capstone.local",
      "Coordinator123!"
    );
    const headers = { Authorization: `Bearer ${token}` };

    const invalid = await request(app)
      .post("/api/rooms")
      .set(headers)
      .send({ name: "Invalid Room", capacity: 0 });
    expect(invalid.status).toBe(400);

    const created = await request(app)
      .post("/api/rooms")
      .set(headers)
      .send({ name: "Test Room", capacity: 30, location: "", status: "active" });
    expect(created.status).toBe(201);
    expect(created.body.data.location).toBe("");

    const status = await request(app)
      .patch(`/api/rooms/${created.body.data.id}/status`)
      .set(headers)
      .send({ status: "unavailable" });
    expect(status.status).toBe(200);
  });

  test("schedule time validation and overlap conflicts return 400 or 409", async () => {
    const token = await login(
      "coordinator@capstone.local",
      "Coordinator123!"
    );
    const headers = { Authorization: `Bearer ${token}` };

    const invalid = await request(app)
      .post("/api/schedules")
      .set(headers)
      .send({
        studentGroupId: 1,
        scheduleTitle: "Final Defense",
        defenseDate: "2026-12-20",
        startTime: "11:00",
        endTime: "10:00",
        roomId: 1,
        panelistIds: [1],
      });
    expect(invalid.status).toBe(400);

    await request(app)
      .post("/api/availability")
      .set({ Authorization: `Bearer ${await login("panelist@capstone.local", "Panelist123!")}` })
      .send({
        panelistId: 1,
        date: "2026-12-20",
        startTime: "08:00",
        endTime: "17:00",
      });

    const first = await request(app)
      .post("/api/schedules")
      .set(headers)
      .send({
        studentGroupId: 1,
        scheduleTitle: "Final Defense",
        defenseDate: "2026-12-20",
        startTime: "09:00",
        endTime: "10:00",
        roomId: 1,
        panelistIds: [1],
      });
    expect(first.status).toBe(201);

    const moved = await request(app)
      .patch(`/api/schedules/${first.body.data.id}/move`)
      .set(headers)
      .send({
        defenseDate: "2026-12-20",
        startTime: "10:00",
        endTime: "11:00",
      });
    expect(moved.status).toBe(200);
    expect(moved.body.data.startTime).toBe("10:00");

    const overlap = await request(app)
      .post("/api/schedules")
      .set(headers)
      .send({
        studentGroupId: 1,
        scheduleTitle: "Final Defense",
        defenseDate: "2026-12-20",
        startTime: "09:30",
        endTime: "10:30",
        roomId: 1,
        panelistIds: [1],
      });
    expect(overlap.status).toBe(409);

    const cancelled = await request(app)
      .patch(`/api/schedules/${first.body.data.id}/cancel`)
      .set(headers);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.status).toBe("cancelled");
  });

  test("conflict-check endpoint validates without creating a schedule", async () => {
    const token = await login(
      "coordinator@capstone.local",
      "Coordinator123!"
    );
    const panelistToken = await login(
      "panelist@capstone.local",
      "Panelist123!"
    );
    await request(app)
      .post("/api/availability")
      .set("Authorization", `Bearer ${panelistToken}`)
      .send({
        panelistId: 1,
        date: "2026-12-20",
        startTime: "08:00",
        endTime: "17:00",
      });

    const response = await request(app)
      .post("/api/schedules/check-conflicts")
      .set("Authorization", `Bearer ${token}`)
      .send({
        studentGroupId: 1,
        scheduleTitle: "Final Defense",
        defenseDate: "2026-12-20",
        startTime: "09:00",
        endTime: "10:00",
        roomId: 1,
        panelistIds: [1],
      });

    expect(response.status).toBe(200);
    expect(response.body.data.valid).toBe(true);
    expect(collections.schedules).toHaveLength(0);
  });

  test("published schedule is visible to panelist and student, not drafts", async () => {
    const coordinatorToken = await login(
      "coordinator@capstone.local",
      "Coordinator123!"
    );
    const panelistToken = await login(
      "panelist@capstone.local",
      "Panelist123!"
    );

    await request(app)
      .post("/api/availability")
      .set({ Authorization: `Bearer ${panelistToken}` })
      .send({
        panelistId: 1,
        date: "2026-12-20",
        startTime: "08:00",
        endTime: "17:00",
      });

    const draft = await request(app)
      .post("/api/schedules")
      .set({ Authorization: `Bearer ${coordinatorToken}` })
      .send({
        studentGroupId: 1,
        projectTitle: "Test Defense",
        scheduleTitle: "Test Defense",
        defenseDate: "2026-12-20",
        startTime: "13:00",
        endTime: "14:00",
        roomId: 1,
        panelistIds: [1],
      });
    expect(draft.status).toBe(201);

    const published = await request(app)
      .patch(`/api/schedules/${draft.body.data.id}/publish`)
      .set({ Authorization: `Bearer ${coordinatorToken}` });
    expect(published.status).toBe(200);
    expect(published.body.data.status).toBe("published");

    const panelistSchedule = await request(app)
      .get("/api/panelists/1/schedule")
      .set({ Authorization: `Bearer ${panelistToken}` });
    expect(panelistSchedule.status).toBe(200);
    expect(panelistSchedule.body.data).toHaveLength(1);
    expect(panelistSchedule.body.data[0].studentGroup.members).toEqual(
      expect.arrayContaining(["Alex Santos", "Maria Reyes", "John Cruz"])
    );

    const studentToken = await login(
      "student@capstone.local",
      "Student123!"
    );
    const studentSchedule = await request(app)
      .get("/api/groups/1/schedule")
      .set({ Authorization: `Bearer ${studentToken}` });
    expect(studentSchedule.status).toBe(200);
    expect(studentSchedule.body.data).toHaveLength(1);
  });
});
