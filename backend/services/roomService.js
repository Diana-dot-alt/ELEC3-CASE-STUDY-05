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

function findRoomById(id) {
  const room = collections.rooms.find((record) => record.id === id);

  if (!room) {
    throw new AppError("Room not found.", 404);
  }

  return room;
}

function validateRoomInput(body, existingId = null) {
  const errors = [];

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError("Invalid room information.", 400, [
      "Request body must be a JSON object",
    ]);
  }

  if (!body.name || typeof body.name !== "string" || body.name.trim() === "") {
    errors.push("name is required");
  }

  if (!Number.isInteger(body.capacity) || body.capacity <= 0) {
    errors.push("capacity must be a positive integer");
  }

  if (body.location !== undefined &&
      (typeof body.location !== "string" || body.location.trim() === "")) {
    errors.push("location must be a non-empty string");
  }

  if (body.status !== undefined && !["active", "unavailable"].includes(body.status)) {
    errors.push("status must be either active or unavailable");
  }

  if (body.name && typeof body.name === "string") {
    const duplicate = collections.rooms.find(
      (room) =>
        room.id !== existingId &&
        room.name.toLowerCase() === body.name.trim().toLowerCase()
    );

    if (duplicate) {
      errors.push("room name already exists");
    }
  }

  if (errors.length > 0) {
    throw new AppError("Invalid room information.", 400, errors);
  }
}

function listRooms(query) {
  const search = (query.search || "").trim().toLowerCase();
  const status = (query.status || "").trim().toLowerCase();
  const minimumCapacity = query.minimumCapacity
    ? Number(query.minimumCapacity)
    : null;

  if (minimumCapacity !== null &&
      (!Number.isInteger(minimumCapacity) || minimumCapacity <= 0)) {
    throw new AppError("minimumCapacity must be a positive integer.", 400);
  }

  return collections.rooms
    .filter((room) => {
      const matchesSearch = !search ||
        room.name.toLowerCase().includes(search) ||
        (room.location || "").toLowerCase().includes(search);

      const matchesStatus = !status ||
        room.status.toLowerCase() === status;

      const matchesCapacity = minimumCapacity === null ||
        room.capacity >= minimumCapacity;

      return matchesSearch && matchesStatus && matchesCapacity;
    })
    .sort((first, second) => first.name.localeCompare(second.name));
}

function getRoomById(id) {
  return findRoomById(id);
}

function createRoom(body) {
  validateRoomInput(body);

  const timestamp = new Date().toISOString();
  const room = {
    id: getNextId(collections.rooms),
    name: body.name.trim(),
    capacity: body.capacity,
    location: body.location ? body.location.trim() : "",
    status: body.status || "active",
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  collections.rooms.push(room);
  return room;
}

function updateRoom(id, body) {
  const room = findRoomById(id);
  validateRoomInput(body, id);

  room.name = body.name.trim();
  room.capacity = body.capacity;
  room.location = body.location ? body.location.trim() : "";
  room.status = body.status || room.status;
  room.updatedAt = new Date().toISOString();

  return room;
}

function updateRoomStatus(id, status) {
  if (!["active", "unavailable"].includes(status)) {
    throw new AppError(
      "Invalid room status.",
      400,
      ["status must be either active or unavailable"]
    );
  }

  const room = findRoomById(id);
  room.status = status;
  room.updatedAt = new Date().toISOString();
  return room;
}

module.exports = {
  parsePositiveInteger,
  listRooms,
  getRoomById,
  createRoom,
  updateRoom,
  updateRoomStatus,
};
