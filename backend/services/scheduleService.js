const collections = require("../data/collections");
const AppError = require("../utils/AppError");
const { validateScheduleConflicts } = require("./conflictService");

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

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

function isValidTime(value) {
  return typeof value === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function findScheduleById(id) {
  const schedule = collections.schedules.find((record) => record.id === id);

  if (!schedule) {
    throw new AppError("Defense schedule not found.", 404);
  }

  return schedule;
}

function validateScheduleInput(body) {
  const errors = [];

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError("Invalid defense schedule information.", 400, [
      "Request body must be a JSON object",
    ]);
  }

  const groupId = parsePositiveInteger(body.studentGroupId);
  const roomId = parsePositiveInteger(body.roomId);

  if (groupId === null) {
    errors.push("studentGroupId must be a positive integer");
  }

  if (!isValidDate(body.defenseDate)) {
    errors.push("defenseDate must be a valid date in YYYY-MM-DD format");
  }

  if (!isValidTime(body.startTime)) {
    errors.push("startTime must be a valid time in HH:mm format");
  }

  if (!isValidTime(body.endTime)) {
    errors.push("endTime must be a valid time in HH:mm format");
  }

  if (isValidTime(body.startTime) && isValidTime(body.endTime) &&
      body.endTime <= body.startTime) {
    errors.push("endTime must be later than startTime");
  }

  if (roomId === null) {
    errors.push("roomId must be a positive integer");
  }

  if (!Array.isArray(body.panelistIds) || body.panelistIds.length === 0) {
    errors.push("panelistIds must be a non-empty array");
  } else if (body.panelistIds.some((id) => parsePositiveInteger(id) === null)) {
    errors.push("panelistIds must contain positive integers");
  } else if (new Set(body.panelistIds.map(Number)).size !== body.panelistIds.length) {
    errors.push("panelistIds must not contain duplicates");
  }

  if (body.projectTitle !== undefined &&
      (typeof body.projectTitle !== "string" || body.projectTitle.trim() === "")) {
    errors.push("projectTitle must be a non-empty string");
  }

  if (body.status !== undefined && !["draft", "cancelled"].includes(body.status)) {
    errors.push("status must be draft or cancelled");
  }

  if (errors.length > 0) {
    throw new AppError("Invalid defense schedule information.", 400, errors);
  }

  const group = collections.studentGroups.find((item) => item.id === groupId);
  if (!group) {
    throw new AppError("Student group not found.", 404);
  }

  const room = collections.rooms.find((item) => item.id === roomId);
  if (!room) {
    throw new AppError("Room not found.", 404);
  }

  if (room.status !== "active") {
    throw new AppError("Room is unavailable.", 400);
  }

  const panelistIds = body.panelistIds.map(Number);
  const panelists = panelistIds.map((id) => {
    const panelist = collections.panelists.find((item) => item.id === id);

    if (!panelist) {
      throw new AppError("Assigned panelist not found.", 404);
    }

    if (panelist.status !== "active") {
      throw new AppError("Assigned panelist is inactive.", 400);
    }

    return panelist;
  });

  return {
    studentGroupId: groupId,
    projectTitle: body.projectTitle?.trim() || group.projectTitle,
    defenseDate: body.defenseDate,
    startTime: body.startTime,
    endTime: body.endTime,
    roomId,
    panelistIds,
  };
}

function listSchedules(query) {
  let records = [...collections.schedules];

  if (query.date) {
    records = records.filter((schedule) => schedule.defenseDate === query.date);
  }

  if (query.roomId) {
    const roomId = parsePositiveInteger(query.roomId);
    if (roomId === null) {
      throw new AppError("roomId must be a positive integer.", 400);
    }
    records = records.filter((schedule) => schedule.roomId === roomId);
  }

  if (query.panelistId) {
    const panelistId = parsePositiveInteger(query.panelistId);
    if (panelistId === null) {
      throw new AppError("panelistId must be a positive integer.", 400);
    }
    records = records.filter((schedule) =>
      schedule.panelistIds.includes(panelistId)
    );
  }

  if (query.status) {
    if (!["draft", "published", "cancelled"].includes(query.status)) {
      throw new AppError("status must be draft, published, or cancelled.", 400);
    }
    records = records.filter((schedule) => schedule.status === query.status);
  }

  return records.sort((first, second) =>
    `${first.defenseDate} ${first.startTime}`.localeCompare(
      `${second.defenseDate} ${second.startTime}`
    )
  );
}

function getScheduleById(id) {
  return findScheduleById(id);
}

function createSchedule(body) {
  const input = validateScheduleInput(body);
  validateScheduleConflicts(input);

  const timestamp = new Date().toISOString();
  const schedule = {
    id: getNextId(collections.schedules),
    ...input,
    status: "draft",
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  collections.schedules.push(schedule);
  return schedule;
}

function checkScheduleConflicts(body) {
  const input = validateScheduleInput(body);
  validateScheduleConflicts(input);
  return input;
}

function updateSchedule(id, body) {
  const schedule = findScheduleById(id);

  if (schedule.status !== "draft") {
    throw new AppError("Only draft schedules can be edited.", 400);
  }

  const input = validateScheduleInput(body);
  validateScheduleConflicts(input, id);

  Object.assign(schedule, input, {
    status: "draft",
    updatedAt: new Date().toISOString(),
  });

  return schedule;
}

function cancelSchedule(id) {
  const schedule = findScheduleById(id);

  if (schedule.status !== "draft") {
    throw new AppError("Only draft schedules can be cancelled.", 400);
  }

  schedule.status = "cancelled";
  schedule.updatedAt = new Date().toISOString();
  return schedule;
}

function listPendingSchedules() {
  return collections.schedules
    .filter((schedule) => schedule.status === "draft")
    .sort((first, second) =>
      `${first.defenseDate} ${first.startTime}`.localeCompare(
        `${second.defenseDate} ${second.startTime}`
      )
    );
}

function publishSchedule(id) {
  const schedule = findScheduleById(id);

  if (schedule.status !== "draft") {
    throw new AppError("Only draft schedules can be published.", 400);
  }

  validateScheduleConflicts(schedule, id);

  schedule.status = "published";
  schedule.publishedAt = new Date().toISOString();
  schedule.updatedAt = schedule.publishedAt;

  return schedule;
}

module.exports = {
  parsePositiveInteger,
  listSchedules,
  getScheduleById,
  createSchedule,
  checkScheduleConflicts,
  updateSchedule,
  cancelSchedule,
  listPendingSchedules,
  publishSchedule,
};
