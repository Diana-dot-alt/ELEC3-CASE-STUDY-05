
const pool = require("../config/db");
const AppError = require("../utils/AppError");

// ==========================================
// 1. HELPER FUNCTIONS
// ==========================================

function parsePositiveInteger(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// ==========================================
// 2. INPUT VALIDATION
// ==========================================

function validateInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError("Invalid availability information.", 400);
  }

  const errors = [];
  const panelistId = parsePositiveInteger(body.panelistId);
  const status = String(body.status || "available").toLowerCase();

  if (!panelistId) {
    errors.push("panelistId must be a positive integer.");
  }

  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

  if (!datePattern.test(body.date || "")) {
    errors.push("Invalid date format. Use YYYY-MM-DD.");
  } else {
    const [year, month, day] = body.date.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));

    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      errors.push("Invalid calendar date.");
    }
  }

  if (!timePattern.test(body.startTime || "")) {
    errors.push("Invalid start time.");
  }

  if (!timePattern.test(body.endTime || "")) {
    errors.push("Invalid end time.");
  }

  if (
    timePattern.test(body.startTime || "") &&
    timePattern.test(body.endTime || "") &&
    body.endTime <= body.startTime
  ) {
    errors.push("End time must be later than start time.");
  }

  if (!["available", "unavailable"].includes(status)) {
    errors.push("status must be available or unavailable.");
  }

  if (errors.length > 0) {
    throw new AppError(
      "Invalid availability information.",
      400,
      errors
    );
  }

  return {
    panelistId,
    date: body.date,
    startTime: body.startTime,
    endTime: body.endTime,
    status
  };
}

// ==========================================
// 3. OWNERSHIP VALIDATION
// ==========================================

function ensureOwnership(user, panelistId) {
  if (user.role === "coordinator") {
    return;
  }

  if (
    user.role !== "panelist" ||
    Number(user.panelistId) !== Number(panelistId)
  ) {
    throw new AppError(
      "You can only access your own availability.",
      403
    );
  }
}

function requirePanelist(user) {
  const panelistId = parsePositiveInteger(user?.panelistId);

  if (user?.role !== "panelist" || !panelistId) {
    throw new AppError(
      "Only a linked panelist can manage availability.",
      403
    );
  }

  return panelistId;
}

// ==========================================
// 4. CHECK PANELIST
// ==========================================

async function ensurePanelistExists(panelistId) {
  const result = await pool.query(
    `SELECT p.id
     FROM panelists p
     INNER JOIN users u ON u.id = p.user_id
     WHERE p.id = $1
       AND u.role = 'panelist'
       AND u.is_active = TRUE`,
    [panelistId]
  );

  if (result.rowCount === 0) {
    throw new AppError(
      "Panelist not found or inactive.",
      404
    );
  }
}

// ==========================================
// 5. FIND AVAILABILITY
// ==========================================

async function findAvailability(id) {
  const result = await pool.query(
    `SELECT
       id,
       panelist_id AS "panelistId",
       TO_CHAR(availability_date, 'YYYY-MM-DD') AS date,
       TO_CHAR(start_time, 'HH24:MI') AS "startTime",
       TO_CHAR(end_time, 'HH24:MI') AS "endTime",
       status,
       created_at AS "createdAt",
       updated_at AS "updatedAt"
     FROM panelist_availabilities
     WHERE id = $1`,
    [id]
  );

  if (result.rowCount === 0) {
    throw new AppError(
      "Availability record not found.",
      404
    );
  }

  return result.rows[0];
}

// ==========================================
// 6. LIST AVAILABILITY
// ==========================================

async function listAvailability(user, query = {}) {
  let sql = `
    SELECT
      a.id,
      a.panelist_id AS "panelistId",
      u.full_name AS name,
      u.email,
      p.department,
      p.specialization,
      TO_CHAR(a.availability_date, 'YYYY-MM-DD') AS date,
      TO_CHAR(a.start_time, 'HH24:MI') AS "startTime",
      TO_CHAR(a.end_time, 'HH24:MI') AS "endTime",
      a.status,
      a.created_at AS "createdAt",
      a.updated_at AS "updatedAt"
    FROM panelist_availabilities a
    INNER JOIN panelists p ON p.id = a.panelist_id
    INNER JOIN users u ON u.id = p.user_id
    WHERE 1 = 1
  `;

  const values = [];

  if (user.role === "panelist") {
    const ownPanelistId = parsePositiveInteger(user.panelistId);

    if (!ownPanelistId) {
      throw new AppError(
        "Panelist account is not properly linked.",
        403
      );
    }

    values.push(ownPanelistId);
    sql += ` AND a.panelist_id = $${values.length}`;
  } else if (user.role !== "coordinator") {
    throw new AppError(
      "You do not have permission.",
      403
    );
  }

  if (query.date) {
    values.push(query.date);
    sql += ` AND a.availability_date = $${values.length}`;
  }

  if (query.panelistId) {
    const panelistId = parsePositiveInteger(query.panelistId);

    if (!panelistId) {
      throw new AppError("Invalid panelist ID.", 400);
    }

    ensureOwnership(user, panelistId);

    values.push(panelistId);
    sql += ` AND a.panelist_id = $${values.length}`;
  }

  sql += " ORDER BY a.availability_date, a.start_time";

  const result = await pool.query(sql, values);

  return result.rows;
}

// ==========================================
// 7. GET SINGLE AVAILABILITY
// ==========================================

async function getAvailability(user, id) {
  const record = await findAvailability(id);

  ensureOwnership(user, record.panelistId);

  return record;
}

// ==========================================
// 8. OVERLAP DETECTION
// ==========================================

async function checkConflict(
  panelistId,
  date,
  startTime,
  endTime,
  excludeId = null
) {
  const result = await pool.query(
    `SELECT id
     FROM panelist_availabilities
     WHERE panelist_id = $1
       AND availability_date = $2
       AND start_time < $4
       AND end_time > $3
       AND ($5::integer IS NULL OR id <> $5)
     LIMIT 1`,
    [
      panelistId,
      date,
      startTime,
      endTime,
      excludeId
    ]
  );

  if (result.rowCount > 0) {
    throw new AppError(
      "This availability overlaps with an existing record.",
      409
    );
  }
}

// ==========================================
// 9. CREATE AVAILABILITY
// ==========================================

async function createAvailability(user, body) {
  const ownPanelistId = requirePanelist(user);
  const input = validateInput(body);

  if (input.panelistId !== ownPanelistId) {
    throw new AppError(
      "You can only manage your own availability.",
      403
    );
  }

  await ensurePanelistExists(input.panelistId);

  // Check overlapping availability before INSERT.
  await checkConflict(
    input.panelistId,
    input.date,
    input.startTime,
    input.endTime
  );

  const result = await pool.query(
    `INSERT INTO panelist_availabilities
      (panelist_id, availability_date, start_time, end_time, status)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING
       id,
       panelist_id AS "panelistId",
       TO_CHAR(availability_date, 'YYYY-MM-DD') AS date,
       TO_CHAR(start_time, 'HH24:MI') AS "startTime",
       TO_CHAR(end_time, 'HH24:MI') AS "endTime",
       status`,
    [
      input.panelistId,
      input.date,
      input.startTime,
      input.endTime,
      input.status
    ]
  );

  return result.rows[0];
}

// ==========================================
// 10. UPDATE AVAILABILITY
// ==========================================

async function updateAvailability(user, id, body) {
  const ownPanelistId = requirePanelist(user);
  const existing = await findAvailability(id);

  ensureOwnership(user, existing.panelistId);

  const input = validateInput(body);

  if (input.panelistId !== ownPanelistId) {
    throw new AppError(
      "You can only manage your own availability.",
      403
    );
  }

  await ensurePanelistExists(input.panelistId);

  // Exclude the current record from conflict checking.
  await checkConflict(
    input.panelistId,
    input.date,
    input.startTime,
    input.endTime,
    id
  );

  const result = await pool.query(
    `UPDATE panelist_availabilities
     SET panelist_id = $1,
         availability_date = $2,
         start_time = $3,
         end_time = $4,
         status = $5,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $6
     RETURNING
       id,
       panelist_id AS "panelistId",
       TO_CHAR(availability_date, 'YYYY-MM-DD') AS date,
       TO_CHAR(start_time, 'HH24:MI') AS "startTime",
       TO_CHAR(end_time, 'HH24:MI') AS "endTime",
       status`,
    [
      input.panelistId,
      input.date,
      input.startTime,
      input.endTime,
      input.status,
      id
    ]
  );

  return result.rows[0];
}

// ==========================================
// 11. DELETE AVAILABILITY
// ==========================================

async function deleteAvailability(user, id) {
  requirePanelist(user);
  const existing = await findAvailability(id);

  ensureOwnership(user, existing.panelistId);

  const result = await pool.query(
    `DELETE FROM panelist_availabilities
     WHERE id = $1
     RETURNING id`,
    [id]
  );

  return result.rows[0];
}

// ==========================================
// 12. EXPORT FUNCTIONS
// ==========================================

module.exports = {
  parsePositiveInteger,
  listAvailability,
  getAvailability,
  createAvailability,
  updateAvailability,
  deleteAvailability
};
