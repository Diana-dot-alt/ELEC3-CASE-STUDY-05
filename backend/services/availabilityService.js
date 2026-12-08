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
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return false;
  }

  return true;
}

function validateAvailabilityInput(body) {
  const errors = [];

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError("Invalid availability information.", 400, ["Request body must be a JSON object"]);
  }

  if (body.panelistId === undefined ||
      parsePositiveInteger(body.panelistId) === null) {
    errors.push("panelistId must be a positive integer");
  }

  if (!isValidDate(body.date)) {
    errors.push("date must be a valid date in YYYY-MM-DD format");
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

  if (errors.length > 0) {
    throw new AppError("Invalid availability information.", 400, errors);
  }

  return {
    panelistId: Number(body.panelistId),
    date: body.date,
    startTime: body.startTime,
    endTime: body.endTime,
  };
}

function ensurePanelistExists(panelistId) {
  const panelist = collections.panelists.find((item) => item.id === panelistId);

  if (!panelist) {
    throw new AppError("Panelist not found.", 404);
  }

  if (panelist.status !== "active") {
    throw new AppError("Panelist is inactive.", 400);
  }

  return panelist;
}

function ensureOwnership(user, panelistId) {
  if (user.role === "coordinator") {
    return;
  }

  if (user.role !== "panelist") {
    throw new AppError("You do not have permission to access availability.", 403);
  }

  if (user.panelistId !== panelistId) {
    throw new AppError("You can only access your own availability.", 403);
  }
}

function findAvailabilityById(id) {
  const availability = collections.availabilities.find((item) => item.id === id);

  if (!availability) {
    throw new AppError("Availability record not found.", 404);
  }

  return availability;
}

function listAvailability(user, query) {
  let records = [...collections.availabilities];

  if (user.role === "panelist") {
    records = records.filter((item) => item.panelistId === user.panelistId);
  } else if (user.role !== "coordinator") {
    throw new AppError("You do not have permission to access availability.", 403);
  }

  if (query.date) {
    records = records.filter((item) => item.date === query.date);
  }

  if (query.panelistId) {
    const panelistId = parsePositiveInteger(query.panelistId);

    if (panelistId === null) {
      throw new AppError("panelistId must be a positive integer.", 400);
    }

    if (user.role === "panelist" && panelistId !== user.panelistId) {
      throw new AppError("You can only access your own availability.", 403);
    }

    records = records.filter((item) => item.panelistId === panelistId);
  }

  return records.sort((first, second) =>
    `${first.date} ${first.startTime}`.localeCompare(
      `${second.date} ${second.startTime}`
    )
  );
}

function getAvailability(user, id) {
  const availability = findAvailabilityById(id);
  ensureOwnership(user, availability.panelistId);
  return availability;
}

function createAvailability(user, body) {
  const input = validateAvailabilityInput(body);
  ensureOwnership(user, input.panelistId);
  ensurePanelistExists(input.panelistId);

  const timestamp = new Date().toISOString();
  const availability = {
    id: getNextId(collections.availabilities),
    ...input,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  collections.availabilities.push(availability);
  return availability;
}

function updateAvailability(user, id, body) {
  const availability = findAvailabilityById(id);
  ensureOwnership(user, availability.panelistId);

  const input = validateAvailabilityInput(body);

  if (input.panelistId !== availability.panelistId) {
    ensureOwnership(user, input.panelistId);
  }

  ensurePanelistExists(input.panelistId);

  Object.assign(availability, input, {
    updatedAt: new Date().toISOString(),
  });

  return availability;
}

function deleteAvailability(user, id) {
  const availability = findAvailabilityById(id);
  ensureOwnership(user, availability.panelistId);

  const index = collections.availabilities.findIndex((item) => item.id === id);
  collections.availabilities.splice(index, 1);

  return availability;
}

module.exports = {
  parsePositiveInteger,
  listAvailability,
  getAvailability,
  createAvailability,
  updateAvailability,
  deleteAvailability,
};
