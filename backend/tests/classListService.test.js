jest.mock("../config/db", () => ({
  query: jest.fn(),
}));

const pool = require("../config/db");
const classListService = require("../services/classListService");

describe("class list service", () => {
  beforeEach(() => {
    pool.query.mockReset();
  });

  test("adds a student and prevents duplicate email addresses", async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [{
          id: 1,
          fullName: "Ada Lovelace",
          email: "ada@example.com",
          classSection: "CS-4A",
          isActive: true,
        }],
      });

    await expect(
      classListService.createStudent({
        fullName: "Ada Lovelace",
        email: "ada@example.com",
        classSection: "CS-4A",
      })
    ).resolves.toMatchObject({
      id: 1,
      fullName: "Ada Lovelace",
    });

    pool.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });
    await expect(
      classListService.createStudent({
        fullName: "Ada Lovelace",
        email: "ada@example.com",
      })
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  test("searches students by name, email, or section", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });

    await classListService.listStudents({ search: "CS-4A" });

    expect(pool.query.mock.calls[0][1]).toEqual(["%CS-4A%"]);
  });
});
