jest.mock("../config/db", () => ({
  query: jest.fn(),
  connect: jest.fn(),
}));

const pool = require("../config/db");
const groupService = require("../services/groupService");

const client = {
  query: jest.fn(),
  release: jest.fn(),
};

const validInput = {
  groupName: "Team Alpha",
  projectTitle: "Capstone Project",
  memberIds: [1, 2, 3, 4],
  status: "active",
};

describe("student group class-list requirements", () => {
  beforeEach(() => {
    pool.query.mockReset();
    pool.connect.mockReset().mockResolvedValue(client);
    client.query.mockReset();
    client.release.mockReset();
  });

  test.each([
    [1, 2, 3],
    [1, 2, 3, 4, 5],
    [1, 2, 2, 4],
  ])("rejects invalid member lists %p", async (...memberIds) => {
    await expect(
      groupService.createGroup({ ...validInput, memberIds })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(pool.connect).not.toHaveBeenCalled();
  });

  test("creates a group with exactly four class-list members", async () => {
    client.query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: validInput.memberIds.map((id) => ({
          id,
          fullName: `Student ${id}`,
          email: `student${id}@example.com`,
          classSection: "CS-4A",
        })),
      })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 10 }] })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({});

    pool.query.mockResolvedValueOnce({
      rows: [{
        id: 10,
        groupName: validInput.groupName,
        projectTitle: validInput.projectTitle,
        memberDetails: validInput.memberIds.map((id) => ({
          id,
          fullName: `Student ${id}`,
          email: `student${id}@example.com`,
          classSection: "CS-4A",
        })),
        status: "active",
      }],
    });

    await expect(groupService.createGroup(validInput)).resolves.toMatchObject({
      id: 10,
      memberIds: [1, 2, 3, 4],
      members: ["Student 1", "Student 2", "Student 3", "Student 4"],
    });

    expect(client.query.mock.calls[6][0]).toContain(
      "INSERT INTO group_members"
    );
    expect(client.query.mock.calls[6][1]).toEqual([10, [1, 2, 3, 4]]);
  });

  test("rejects a student already assigned to an active group", async () => {
    client.query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: validInput.memberIds.map((id) => ({ id })),
      })
      .mockResolvedValueOnce({
        rows: [{ fullName: "Student 2", groupName: "Existing Team" }],
      });

    await expect(groupService.createGroup(validInput)).rejects.toMatchObject({
      statusCode: 409,
      message: "Student 2 is already assigned to Existing Team.",
    });

    expect(client.query).toHaveBeenCalledWith("ROLLBACK");
  });
});
