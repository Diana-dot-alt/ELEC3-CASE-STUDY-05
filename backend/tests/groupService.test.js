jest.mock("../config/db", () => ({
  query: jest.fn(),
  connect: jest.fn(),
}));

const pool = require("../config/db");
const groupService = require("../services/groupService");
const bcrypt = require("bcryptjs");
const client = {
  query: jest.fn(),
  release: jest.fn(),
};

const group = {
  id: 1,
  groupName: "Team Alpha",
  projectTitle: "Capstone Project",
  representativeName: "Alex Santos",
  representativeEmail: "alex@example.com",
  status: "inactive",
  createdAt: "2026-12-10T00:00:00.000Z",
};

const validInput = {
  groupName: group.groupName,
  projectTitle: group.projectTitle,
  representativeName: group.representativeName,
  representativeEmail: group.representativeEmail,
  status: "inactive",
};

describe("student group status compatibility", () => {
  beforeEach(() => {
    pool.query.mockReset();
    pool.connect.mockReset().mockResolvedValue(client);
    client.query.mockReset();
    client.release.mockReset();
  });

  test.each(["active", "inactive"])(
    "updates groups with the existing %s form status",
    async (status) => {
      const currentGroup = { ...group, status: "inactive" };
      const updatedGroup = { ...group, status };
      pool.query
        .mockResolvedValueOnce({ rowCount: 1, rows: [currentGroup] })
        .mockResolvedValueOnce({ rowCount: 0, rows: [] });
      client.query
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({ rowCount: 1, rows: [updatedGroup] })
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({});

      await expect(
        groupService.updateGroup(1, { ...validInput, status })
      ).resolves.toMatchObject({ id: 1, status });
    }
  );

  test("accepts Active/Inactive status filters", async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 1, rows: [group] });

    await expect(
      groupService.listGroups({ status: "inactive" })
    ).resolves.toMatchObject([{ id: 1, status: "inactive" }]);

    expect(pool.query.mock.calls[0][1]).toEqual(["inactive"]);
  });

  test("continues accepting existing workflow statuses", async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 1, rows: [group] });

    await expect(
      groupService.listGroups({ status: "pending" })
    ).resolves.toMatchObject([{ id: 1 }]);

    expect(pool.query.mock.calls[0][1]).toEqual(["pending"]);
  });

  test("replaces group members in the existing member table on update", async () => {
    const updatedGroup = { ...group, status: "inactive" };
    pool.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [group] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] });
    client.query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rowCount: 1, rows: [updatedGroup] })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({});

    await expect(
      groupService.updateGroup(1, {
        ...validInput,
        members: ["Maria Reyes", "John Cruz"],
      })
    ).resolves.toMatchObject({
      members: ["Maria Reyes", "John Cruz"],
    });

    expect(client.query.mock.calls[2][0]).toContain(
      "DELETE FROM group_members"
    );
    expect(client.query.mock.calls[3][0]).toContain(
      "INSERT INTO group_members"
    );
    expect(client.query.mock.calls[3][1]).toEqual([
      1,
      ["Maria Reyes", "John Cruz"],
    ]);
  });

  test("does not convert a coordinator account into a student account", async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    client.query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: 2 }],
      })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({});

    await expect(
      groupService.createGroup({
        groupName: "Team Beta",
        projectTitle: "Campus App",
        representativeName: "Rae Student",
        representativeEmail: "coordinator@example.com",
        members: ["Rae Student"],
        status: "active",
      })
    ).rejects.toMatchObject({
      statusCode: 409,
      message: "Representative email is already registered to a non-student account.",
    });

    expect(client.query.mock.calls[3][0]).toContain(
      "WHERE users.role = 'student'"
    );
    expect(client.query.mock.calls[3][1]).toContain("coordinator@example.com");
    expect(client.query).toHaveBeenCalledWith("ROLLBACK");
  });

  test("stores a supplied student account password as a bcrypt hash", async () => {
    const createdGroup = {
      ...group,
      status: "active",
    };
    pool.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    client.query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rowCount: 1, rows: [createdGroup] })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 2 }] })
      .mockResolvedValueOnce({});

    await groupService.createGroup({
      ...validInput,
      status: "active",
      members: ["Alex Santos"],
      password: "A-secure-student-password",
    });

    const passwordHash = client.query.mock.calls[3][1][2];
    expect(passwordHash).not.toBe("A-secure-student-password");
    await expect(
      bcrypt.compare("A-secure-student-password", passwordHash)
    ).resolves.toBe(true);
  });

  test("rejects a supplied student account password shorter than eight characters", async () => {
    await expect(
      groupService.createGroup({
        ...validInput,
        password: "short",
      })
    ).rejects.toMatchObject({
      statusCode: 400,
      message: "Invalid student group information.",
    });

    expect(pool.query).not.toHaveBeenCalled();
  });
});
