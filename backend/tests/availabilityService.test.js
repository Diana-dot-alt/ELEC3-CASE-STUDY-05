jest.mock("../config/db", () => ({
  query: jest.fn(),
}));

process.env.JWT_SECRET = "availability-test-secret";

const express = require("express");
const request = require("supertest");
const pool = require("../config/db");
const availabilityService = require("../services/availabilityService");
const { generateToken } = require("../utils/jwt");
const availabilityRoutes = require("../routes/availabilityRoutes");
const errorHandler = require("../middleware/errorHandler");
const validInput = {
  panelistId: 1,
  date: "2026-12-20",
  startTime: "09:00",
  endTime: "10:00",
};
const app = express();
app.use(express.json());
app.use("/", availabilityRoutes);
app.use(errorHandler);

describe("availability role and ownership rules", () => {
  beforeEach(() => {
    pool.query.mockReset();
  });

  test.each([
    [
      "createAvailability",
      [
        {
          panelistId: 1,
          date: "2026-12-20",
          startTime: "09:00",
          endTime: "10:00",
        },
      ],
    ],
    [
      "updateAvailability",
      [
        1,
        {
          panelistId: 1,
          date: "2026-12-20",
          startTime: "09:00",
          endTime: "10:00",
        },
      ],
    ],
    ["deleteAvailability", [1]],
  ])("coordinators cannot call %s", async (method, args) => {
    await expect(
      availabilityService[method]({ role: "coordinator" }, ...args)
    ).rejects.toMatchObject({ statusCode: 403 });

    expect(pool.query).not.toHaveBeenCalled();
  });

  test.each([
    ["post", "/", validInput],
    ["put", "/1", validInput],
    ["delete", "/1", undefined],
  ])("coordinator %s requests return HTTP 403", async (method, path, body) => {
    const token = generateToken({ id: 20, role: "coordinator" });
    let apiRequest = request(app)[method](path).set(
      "Authorization",
      `Bearer ${token}`
    );
    if (body) apiRequest = apiRequest.send(body);

    const response = await apiRequest;

    expect(response.status).toBe(403);
    expect(pool.query).not.toHaveBeenCalled();
  });

  test("a panelist cannot submit availability for another panelist", async () => {
    await expect(
      availabilityService.createAvailability(
        { role: "panelist", panelistId: 1 },
        {
          ...validInput,
          panelistId: 2,
        }
      )
    ).rejects.toMatchObject({ statusCode: 403 });

    expect(pool.query).not.toHaveBeenCalled();
  });

  test("coordinators can retrieve all panelist availability", async () => {
    const allRecords = [
      { id: 1, panelistId: 1 },
      { id: 2, panelistId: 2 },
    ];
    pool.query.mockResolvedValueOnce({ rowCount: 2, rows: allRecords });

    await expect(
      availabilityService.listAvailability({ role: "coordinator" })
    ).resolves.toEqual(allRecords);

    expect(pool.query.mock.calls[0][0]).not.toContain(
      "AND a.panelist_id ="
    );
  });

  test("panelist list queries are scoped to the authenticated panelist", async () => {
    pool.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: 1, panelistId: 1 }],
    });

    await availabilityService.listAvailability(
      { role: "panelist", panelistId: 1 }
    );

    expect(pool.query.mock.calls[0][0]).toContain(
      "AND a.panelist_id = $1"
    );
    expect(pool.query.mock.calls[0][1]).toEqual([1]);
  });

  test("panelists can only retrieve their own records", async () => {
    pool.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: 8, panelistId: 2 }],
    });

    await expect(
      availabilityService.getAvailability(
        { role: "panelist", panelistId: 1 },
        8
      )
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  test("panelists can create availability for their linked account", async () => {
    const newRecord = { id: 12, panelistId: 1, date: validInput.date };
    pool.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [newRecord] });

    await expect(
      availabilityService.createAvailability(
        { role: "panelist", panelistId: 1 },
        validInput
      )
    ).resolves.toEqual(newRecord);
  });

  test("panelists can mark an unavailable time period", async () => {
    const unavailableRecord = {
      id: 13,
      panelistId: 1,
      date: validInput.date,
      status: "unavailable",
    };
    pool.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [unavailableRecord] });

    await expect(
      availabilityService.createAvailability(
        { role: "panelist", panelistId: 1 },
        { ...validInput, status: "unavailable" }
      )
    ).resolves.toEqual(unavailableRecord);

    expect(pool.query.mock.calls[2][1]).toContain("unavailable");
  });

  test("panelists cannot update or delete another panelist's records", async () => {
    pool.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: 8, panelistId: 2 }],
      })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: 9, panelistId: 2 }],
      });

    await expect(
      availabilityService.updateAvailability(
        { role: "panelist", panelistId: 1 },
        8,
        validInput
      )
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      availabilityService.deleteAvailability(
        { role: "panelist", panelistId: 1 },
        9
      )
    ).rejects.toMatchObject({ statusCode: 403 });

    expect(pool.query).toHaveBeenCalledTimes(2);
  });

  test("panelists can update and delete their own records", async () => {
    const updatedRecord = { id: 8, panelistId: 1, date: validInput.date };
    pool.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: 8, panelistId: 1 }],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [updatedRecord] })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: 8, panelistId: 1 }],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 8 }] });

    await expect(
      availabilityService.updateAvailability(
        { role: "panelist", panelistId: 1 },
        8,
        validInput
      )
    ).resolves.toEqual(updatedRecord);
    await expect(
      availabilityService.deleteAvailability(
        { role: "panelist", panelistId: 1 },
        8
      )
    ).resolves.toEqual({ id: 8 });
  });

  test("panelist creation retains overlap detection", async () => {
    pool.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 4 }] });

    await expect(
      availabilityService.createAvailability(
        { role: "panelist", panelistId: 1 },
        validInput
      )
    ).rejects.toMatchObject({ statusCode: 409 });

    expect(pool.query).toHaveBeenCalledTimes(2);
  });
});
