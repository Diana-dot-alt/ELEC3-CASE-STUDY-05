const pool = require("../config/db");
const AppError = require("../utils/AppError");

function parsePositiveInteger(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function validateRoomInput(body, existingId = null) {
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

  if (body.location !== undefined && typeof body.location !== "string") {
    errors.push("location must be a string");
  }

  if (body.status !== undefined && !["active", "unavailable"].includes(body.status)) {
    errors.push("status must be either active or unavailable");
  }

  if (body.name && typeof body.name === "string") {
    const duplicate = await pool.query(
      `SELECT id FROM rooms
       WHERE LOWER(room_name) = LOWER($1)
         AND ($2::integer IS NULL OR id <> $2)
       LIMIT 1`,
      [body.name.trim(), existingId]
    );
    if (duplicate.rowCount > 0) errors.push("room name already exists");
  }

  if (errors.length > 0) {
    throw new AppError("Invalid room information.", 400, errors);
  }
}

async function listRooms(query = {}) {
  const search = String(query.search || "").trim();
  const status = String(query.status || "").trim().toLowerCase();
  const minimumCapacity = query.minimumCapacity ? Number(query.minimumCapacity) : null;
  if (minimumCapacity !== null && (!Number.isInteger(minimumCapacity) || minimumCapacity <= 0)) {
    throw new AppError("minimumCapacity must be a positive integer.", 400);
  }
  const conditions = [];
  const values = [];
  if (search) {
    values.push(`%${search}%`);
    conditions.push(`(room_name ILIKE $${values.length} OR COALESCE(location, '') ILIKE $${values.length})`);
  }
  if (status) {
    if (!["active", "unavailable"].includes(status)) throw new AppError("Invalid room status.", 400);
    values.push(status === "active");
    conditions.push(`is_active = $${values.length}`);
  }
  if (minimumCapacity !== null) {
    values.push(minimumCapacity);
    conditions.push(`capacity >= $${values.length}`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const result = await pool.query(
    `SELECT id, room_name AS name, capacity, COALESCE(location, '') AS location,
            CASE WHEN is_active THEN 'active' ELSE 'unavailable' END AS status,
            created_at AS "createdAt", updated_at AS "updatedAt"
     FROM rooms ${where} ORDER BY room_name`,
    values
  );
  return result.rows;
}

async function getRoomById(id) {
  const result = await pool.query(
    `SELECT id, room_name AS name, capacity, COALESCE(location, '') AS location,
            CASE WHEN is_active THEN 'active' ELSE 'unavailable' END AS status,
            created_at AS "createdAt", updated_at AS "updatedAt"
     FROM rooms WHERE id = $1`,
    [id]
  );
  if (result.rowCount === 0) throw new AppError("Room not found.", 404);
  return result.rows[0];
}

async function createRoom(body) {
  await validateRoomInput(body);
  const result = await pool.query(
    `INSERT INTO rooms (room_name, capacity, location, is_active)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [body.name.trim(), body.capacity, body.location?.trim() || null, (body.status || "active") === "active"]
  );
  return getRoomById(result.rows[0].id);
}

async function updateRoom(id, body) {
  await validateRoomInput(body, id);
  const result = await pool.query(
    `UPDATE rooms SET room_name = $1, capacity = $2, location = $3,
                     is_active = $4, updated_at = NOW()
     WHERE id = $5 RETURNING id`,
    [body.name.trim(), body.capacity, body.location?.trim() || null, (body.status || "active") === "active", id]
  );
  if (result.rowCount === 0) throw new AppError("Room not found.", 404);
  return getRoomById(id);
}

async function updateRoomStatus(id, status) {
  if (!["active", "unavailable"].includes(status)) {
    throw new AppError(
      "Invalid room status.",
      400,
      ["status must be either active or unavailable"]
    );
  }

  const result = await pool.query(
    `UPDATE rooms SET is_active = $1, updated_at = NOW()
     WHERE id = $2 RETURNING id`,
    [status === "active", id]
  );
  if (result.rowCount === 0) throw new AppError("Room not found.", 404);
  return getRoomById(id);
}

module.exports = {
  parsePositiveInteger,
  listRooms,
  getRoomById,
  createRoom,
  updateRoom,
  updateRoomStatus,
};
