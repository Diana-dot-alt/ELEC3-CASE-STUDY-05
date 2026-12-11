jest.mock("../config/db", () => ({
  query: jest.fn(),
}));

const pool = require("../config/db");
const scheduleService = require("../services/scheduleService");

const validInput = {
  studentGroupId: 1,
  scheduleTitle: "Capstone Defense",
  defenseDate: "2026-12-20",
  startTime: "09:00",
  endTime: "10:00",
  roomId: 1,
  panelistIds: [1],
};

function mockValidScheduleLookups(availabilityRows) {
  pool.query
    .mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: 1, projectTitle: "Capstone Project", status: "active" }],
    })
    .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] })
    .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] })
    .mockResolvedValueOnce({
      rowCount: availabilityRows.length,
      rows: availabilityRows,
    });

  if (availabilityRows.length === 0) {
    pool.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ full_name: "Panelist One" }],
    });
  }

  pool.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
  pool.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
}

describe("schedule conflict checks", () => {
  beforeEach(() => {
    pool.query.mockReset();
  });

  test("rejects a proposed schedule when a panelist is unavailable", async () => {
    mockValidScheduleLookups([]);

    await expect(
      scheduleService.checkScheduleConflicts(validInput)
    ).rejects.toMatchObject({
      statusCode: 409,
      errors: ["Panelist One is not available for the entire defense session."],
    });

  });

  test("rejects a panelist's explicitly unavailable time", async () => {
    pool.query
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: 1, projectTitle: "Capstone Project", status: "active" }],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 5 }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 8 }] })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ full_name: "Panelist One" }],
      })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] });

    await expect(
      scheduleService.checkScheduleConflicts(validInput)
    ).rejects.toMatchObject({
      statusCode: 409,
      errors: ["Panelist One has marked this time as unavailable."],
    });
  });

  test("returns the validated proposal when there are no conflicts", async () => {
    mockValidScheduleLookups([{ id: 5 }]);

    await expect(
      scheduleService.checkScheduleConflicts(validInput)
    ).resolves.toMatchObject({
      defenseDate: validInput.defenseDate,
      startTime: "09:00:00",
      endTime: "10:00:00",
      panelistIds: [1],
    });
  });

  test("rejects duplicate panelist IDs instead of silently deduplicating", async () => {
    await expect(
      scheduleService.checkScheduleConflicts({
        ...validInput,
        panelistIds: [1, 1],
      })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(pool.query).not.toHaveBeenCalled();
  });

  test("rejects non-object schedule input", async () => {
    await expect(
      scheduleService.checkScheduleConflicts(null)
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(pool.query).not.toHaveBeenCalled();
  });
});
