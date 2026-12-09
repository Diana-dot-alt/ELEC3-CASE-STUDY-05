jest.mock("../config/db", () => ({
  query: jest.fn(),
}));

const pool = require("../config/db");
const panelistService = require("../services/panelistService");

describe("panelist schedule student details", () => {
  beforeEach(() => {
    pool.query.mockReset();
  });

  test("includes assigned group student names in schedule results", async () => {
    pool.query
      .mockResolvedValueOnce({
        rows: [{ id: 7, name: "Panelist" }],
      })
      .mockResolvedValueOnce({
        rows: [{
          id: 18,
          defense_date: "2026-12-11",
          start_time: "09:00:00",
          end_time: "10:30:00",
          status: "published",
          room_id: 3,
          room_name: "Conference Room A",
          room_location: "Engineering Building",
          group_id: 4,
          group_name: "Team Alpha",
          representative_name: "Alex Santos",
          project_title: "Campus Water Monitor",
          student_members: ["Alex Santos", "Maria Reyes", "John Cruz"],
        }],
      });

    const sessions = await panelistService.getPublishedPanelistSchedule(
      { role: "panelist", panelistId: 7 },
      7
    );

    expect(sessions[0].defenseDate).toBe("2026-12-11");
    expect(sessions[0].studentGroup.members).toEqual([
      "Alex Santos",
      "Maria Reyes",
      "John Cruz",
    ]);
    expect(pool.query.mock.calls[1][0]).toContain("FROM group_members gm");
    expect(pool.query.mock.calls[1][0]).toContain(
      "TO_CHAR(ds.defense_date, 'YYYY-MM-DD')"
    );
  });
});
