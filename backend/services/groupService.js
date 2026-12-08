const collections = require("../data/collections");
const AppError = require("../utils/AppError");

function getNextId(records) {
  if (records.length === 0) {
    return 1;
  }

  return Math.max(...records.map((record) => record.id)) + 1;
}

function parsePositiveInteger(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function isValidEmail(value) {
  return typeof value === "string" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function findGroupById(id) {
  const group = collections.studentGroups.find((record) => record.id === id);

  if (!group) {
    throw new AppError("Student group not found.", 404);
  }

  return group;
}

function validateGroupInput(body, existingId = null) {
  const errors = [];

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError("Invalid student group information.", 400, [
      "Request body must be a JSON object",
    ]);
  }

  if (!body.groupName || typeof body.groupName !== "string" || body.groupName.trim() === "") {
    errors.push("groupName is required");
  }

  if (!body.projectTitle || typeof body.projectTitle !== "string" || body.projectTitle.trim() === "") {
    errors.push("projectTitle is required");
  }

  if (!body.representativeName || typeof body.representativeName !== "string" ||
      body.representativeName.trim() === "") {
    errors.push("representativeName is required");
  }

  if (!body.representativeEmail || !isValidEmail(body.representativeEmail)) {
    errors.push("representativeEmail must be a valid email address");
  }

  if (body.members !== undefined &&
      (!Array.isArray(body.members) ||
       body.members.some((member) =>
         typeof member !== "string" || member.trim() === ""
       ))) {
    errors.push("members must be an array of non-empty strings");
  }

  if (body.status !== undefined && !["active", "inactive"].includes(body.status)) {
    errors.push("status must be either active or inactive");
  }

  if (body.groupName && typeof body.groupName === "string") {
    const duplicate = collections.studentGroups.find(
      (group) =>
        group.id !== existingId &&
        group.groupName.toLowerCase() === body.groupName.trim().toLowerCase()
    );

    if (duplicate) {
      errors.push("groupName already exists");
    }
  }

  if (body.representativeEmail && isValidEmail(body.representativeEmail)) {
    const duplicate = collections.studentGroups.find(
      (group) =>
        group.id !== existingId &&
        group.representativeEmail.toLowerCase() ===
          body.representativeEmail.trim().toLowerCase()
    );

    if (duplicate) {
      errors.push("representativeEmail is already assigned to another group");
    }
  }

  if (errors.length > 0) {
    throw new AppError("Invalid student group information.", 400, errors);
  }
}

function listGroups(query) {
  const search = (query.search || "").trim().toLowerCase();
  const status = (query.status || "").trim().toLowerCase();

  return collections.studentGroups
    .filter((group) => {
      const matchesSearch = !search ||
        group.groupName.toLowerCase().includes(search) ||
        group.projectTitle.toLowerCase().includes(search) ||
        group.representativeName.toLowerCase().includes(search) ||
        group.representativeEmail.toLowerCase().includes(search);

      const matchesStatus = !status ||
        group.status.toLowerCase() === status;

      return matchesSearch && matchesStatus;
    })
    .sort((first, second) => first.groupName.localeCompare(second.groupName));
}

function getGroupById(id) {
  return findGroupById(id);
}

function createGroup(body) {
  validateGroupInput(body);

  const timestamp = new Date().toISOString();
  const group = {
    id: getNextId(collections.studentGroups),
    groupName: body.groupName.trim(),
    projectTitle: body.projectTitle.trim(),
    representativeName: body.representativeName.trim(),
    representativeEmail: body.representativeEmail.trim().toLowerCase(),
    members: body.members ? body.members.map((member) => member.trim()) : [],
    status: body.status || "active",
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  collections.studentGroups.push(group);
  return group;
}

function updateGroup(id, body) {
  const group = findGroupById(id);
  validateGroupInput(body, id);

  group.groupName = body.groupName.trim();
  group.projectTitle = body.projectTitle.trim();
  group.representativeName = body.representativeName.trim();
  group.representativeEmail = body.representativeEmail.trim().toLowerCase();
  group.members = body.members ? body.members.map((member) => member.trim()) : [];
  group.status = body.status || group.status;
  group.updatedAt = new Date().toISOString();

  return group;
}

function deleteGroup(id) {
  const group = findGroupById(id);
  const index = collections.studentGroups.findIndex((record) => record.id === id);
  collections.studentGroups.splice(index, 1);
  return group;
}

function getPublishedGroupSchedule(user, groupId) {
  if (user.role === "student" && user.studentGroupId !== groupId) {
    throw new AppError("You can only access your own student group schedule.", 403);
  }

  if (!["coordinator", "student"].includes(user.role)) {
    throw new AppError("You do not have permission to access student group schedules.", 403);
  }

  const group = findGroupById(groupId);

  return collections.schedules
    .filter((schedule) =>
      schedule.status === "published" &&
      schedule.studentGroupId === groupId
    )
    .sort((first, second) =>
      `${first.defenseDate} ${first.startTime}`.localeCompare(
        `${second.defenseDate} ${second.startTime}`
      )
    )
    .map((schedule) => {
      const room = collections.rooms.find((item) => item.id === schedule.roomId);
      const panelists = collections.panelists
        .filter((panelist) => schedule.panelistIds.includes(panelist.id))
        .map((panelist) => ({
          id: panelist.id,
          name: panelist.name,
          email: panelist.email,
          department: panelist.department,
        }));

      return {
        id: schedule.id,
        defenseDate: schedule.defenseDate,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        room: room
          ? { id: room.id, name: room.name, location: room.location }
          : null,
        studentGroup: {
          id: group.id,
          groupName: group.groupName,
          projectTitle: group.projectTitle,
          representativeName: group.representativeName,
        },
        projectTitle: schedule.projectTitle,
        panelists,
        status: schedule.status,
      };
    });
}

module.exports = {
  parsePositiveInteger,
  listGroups,
  getGroupById,
  createGroup,
  updateGroup,
  deleteGroup,
  getPublishedGroupSchedule,
};
