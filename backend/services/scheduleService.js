
const pool = require("../config/db");
const AppError = require("../utils/AppError");
const {
  validateScheduleConflicts,
} = require("./conflictService");

function parsePositiveInteger(value, fieldName = "ID") {
  const number = Number(value);

  if (!Number.isInteger(number) || number <= 0) {
    throw new AppError(`Invalid ${fieldName}.`, 400);
  }

  return number;
}

// Updated date validation: avoids timezone conversion issues.
function isValidDate(value) {
  if (typeof value !== "string") return false;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isValidTime(value) {
  return typeof value === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value);
}

function normalizeTime(value) {
  return value.length === 5 ? `${value}:00` : value;
}

async function validateScheduleInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError("Invalid defense schedule information.", 400, [
      "Request body must be a JSON object",
    ]);
  }

  const studentGroupId = parsePositiveInteger(body.studentGroupId, "student group ID");
  const roomId = parsePositiveInteger(body.roomId, "room ID");
  const scheduleTitle =
    body.scheduleTitle !== undefined
      ? String(body.scheduleTitle).trim()
      : "";
  const description =
    body.description !== undefined
      ? String(body.description).trim()
      : "";

  const defenseDate = body.defenseDate;
  const startTime = body.startTime;
  const endTime = body.endTime;

  if (!isValidDate(defenseDate)) {
    throw new AppError("Enter a valid defense date.", 400);
  }

  if (!scheduleTitle) {
    throw new AppError("Enter a schedule title.", 400);
  }

  if (!isValidTime(startTime) || !isValidTime(endTime)) {
    throw new AppError("Enter valid start and end times.", 400);
  }

  const normalizedStart = normalizeTime(startTime);
  const normalizedEnd = normalizeTime(endTime);

  if (normalizedEnd <= normalizedStart) {
    throw new AppError("End time must be later than start time.", 400);
  }

  if (!Array.isArray(body.panelistIds) || body.panelistIds.length === 0) {
    throw new AppError("Select at least one panelist.", 400);
  }

  const panelistIds = body.panelistIds.map((id) =>
    parsePositiveInteger(id, "panelist ID")
  );

  if (new Set(panelistIds).size !== panelistIds.length) {
    throw new AppError("Invalid defense schedule information.", 400, [
      "panelistIds must not contain duplicates",
    ]);
  }

  const groupResult = await pool.query(
    `SELECT id, group_name AS "groupName", project_title AS "projectTitle", status
     FROM student_groups
     WHERE id = $1`,
    [studentGroupId]
  );

  if (groupResult.rowCount === 0) {
    throw new AppError("Selected student group does not exist.", 404);
  }

  const groupStatus = String(groupResult.rows[0].status || "").toLowerCase();
  if (groupStatus && !["active", "approved"].includes(groupStatus)) {
    throw new AppError("The selected student group is not eligible for scheduling.", 400);
  }

  const roomResult = await pool.query(
    `SELECT id, room_name AS name
     FROM rooms
     WHERE id = $1 AND is_active = TRUE`,
    [roomId]
  );

  if (roomResult.rowCount === 0) {
    throw new AppError("Selected room does not exist or is inactive.", 400);
  }

  const panelistResult = await pool.query(
    `SELECT p.id
     FROM panelists p
     JOIN users u ON u.id = p.user_id
     WHERE p.id = ANY($1::integer[])
       AND u.role = 'panelist'
       AND u.is_active = TRUE`,
    [panelistIds]
  );

  if (panelistResult.rowCount !== panelistIds.length) {
    throw new AppError("One or more selected panelists do not exist or are inactive.", 400);
  }

  return {
    studentGroupId,
    projectTitle: groupResult.rows[0].projectTitle,
    scheduleTitle,
    description,
    defenseDate,
    startTime: normalizedStart,
    endTime: normalizedEnd,
    roomId,
    defenseType: body.defenseType || null,
    panelistIds,
  };
}

async function getScheduleRows(whereClause = "", values = []) {
  const result = await pool.query(
    `SELECT
        ds.id,
        ds.group_id AS "studentGroupId",
        sg.group_name AS "groupName",
        sg.project_title AS "projectTitle",
        ds.room_id AS "roomId",
        r.room_name AS "roomName",
        TO_CHAR(ds.defense_date, 'YYYY-MM-DD') AS "defenseDate",
        TO_CHAR(ds.start_time, 'HH24:MI') AS "startTime",
        TO_CHAR(ds.end_time, 'HH24:MI') AS "endTime",
        ds.defense_type AS "defenseType",
        ds.schedule_title AS "scheduleTitle",
        ds.description,
        COALESCE(ds.status, 'draft') AS status,
        COALESCE(
          ARRAY_AGG(DISTINCT sp.panelist_id)
            FILTER (WHERE sp.panelist_id IS NOT NULL),
          ARRAY[]::integer[]
        ) AS "panelistIds"
     FROM defense_schedules ds
     JOIN student_groups sg ON sg.id = ds.group_id
     JOIN rooms r ON r.id = ds.room_id
     LEFT JOIN schedule_panelists sp ON sp.schedule_id = ds.id
     ${whereClause}
     GROUP BY ds.id, sg.group_name, sg.project_title, r.room_name
     ORDER BY ds.defense_date, ds.start_time`,
    values
  );

  return result.rows.map((row) => ({
    ...row,
    id: Number(row.id),
    studentGroupId: Number(row.studentGroupId),
    roomId: Number(row.roomId),
    panelistIds: row.panelistIds.map(Number),
  }));
}

async function listSchedules(query = {}) {
  const conditions = [];
  const values = [];

  function addCondition(sql, value) {
    values.push(value);
    conditions.push(sql.replace("?", `$${values.length}`));
  }

  if (query.date) {
    addCondition("ds.defense_date = ?::date", query.date);
  }

  if (query.roomId) {
    addCondition("ds.room_id = ?::integer", parsePositiveInteger(query.roomId, "room ID"));
  }

  if (query.status) {
    const status = String(query.status).toLowerCase();

    if (!["draft", "published", "cancelled"].includes(status)) {
      throw new AppError(
        "status must be draft, published, or cancelled.",
        400
      );
    }

    addCondition("ds.status = ?", status);
  }

  if (query.panelistId) {
    const panelistId = parsePositiveInteger(query.panelistId, "panelist ID");
    values.push(panelistId);
    conditions.push(
      `EXISTS (
        SELECT 1 FROM schedule_panelists filter_sp
        WHERE filter_sp.schedule_id = ds.id
          AND filter_sp.panelist_id = $${values.length}
      )`
    );
  }

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  return getScheduleRows(whereClause, values);
}

async function searchSchedules(query) {
  const term = String(query || "").trim();
  if (!term) {
    return listSchedules();
  }

  const values = [`%${term}%`];
  return getScheduleRows(
    `WHERE (
       sg.group_name ILIKE $1
       OR sg.project_title ILIKE $1
       OR COALESCE(ds.schedule_title, '') ILIKE $1
       OR TO_CHAR(ds.defense_date, 'YYYY-MM-DD') ILIKE $1
       OR EXISTS (
         SELECT 1
         FROM schedule_panelists sp
         JOIN panelists p ON p.id = sp.panelist_id
         JOIN users u ON u.id = p.user_id
         WHERE sp.schedule_id = ds.id
           AND u.full_name ILIKE $1
       )
     )`,
    values
  );
}

async function getScheduleById(id) {
  const scheduleId = parsePositiveInteger(id, "schedule ID");
  const rows = await getScheduleRows("WHERE ds.id = $1", [scheduleId]);

  if (rows.length === 0) {
    throw new AppError("Defense schedule not found.", 404);
  }

  return rows[0];
}

async function checkScheduleConflicts(body) {
  const proposed = await validateScheduleInput(body);
  await validateScheduleConflicts(proposed);
  return proposed;
}

async function createSchedule(body, userId) {
  const data = await validateScheduleInput(body);

  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext('defense_schedules'))"
    );
    await validateScheduleConflicts(data, null, client);

    const result = await client.query(
      `INSERT INTO defense_schedules
        (group_id, room_id, defense_date, start_time, end_time, defense_type,
         schedule_title, description, status, created_by)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'draft', $9)
       RETURNING id`,
      [
        data.studentGroupId,
        data.roomId,
        data.defenseDate,
        data.startTime,
        data.endTime,
        data.defenseType,
        data.scheduleTitle,
        data.description,
        userId || null,
      ]
    );

    const scheduleId = result.rows[0].id;

    for (const panelistId of data.panelistIds) {
      await client.query(
        `INSERT INTO schedule_panelists (schedule_id, panelist_id)
         VALUES ($1, $2)`,
        [scheduleId, panelistId]
      );
    }

    await client.query("COMMIT");
    return getScheduleById(scheduleId);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function updateSchedule(id, body) {
  const scheduleId = parsePositiveInteger(id, "schedule ID");
  const existing = await getScheduleById(scheduleId);

  if (existing.status !== "draft") {
    throw new AppError("Only draft schedules can be edited.", 400);
  }

  const data = await validateScheduleInput(body);

  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext('defense_schedules'))"
    );
    await validateScheduleConflicts(data, scheduleId, client);

    await client.query(
      `UPDATE defense_schedules
       SET group_id = $1,
           room_id = $2,
           defense_date = $3,
           start_time = $4,
           end_time = $5,
           defense_type = $6,
           schedule_title = $7,
           description = $8
       WHERE id = $9`,
      [
        data.studentGroupId,
        data.roomId,
        data.defenseDate,
        data.startTime,
        data.endTime,
        data.defenseType,
        data.scheduleTitle,
        data.description,
        scheduleId,
      ]
    );

    await client.query(
      "DELETE FROM schedule_panelists WHERE schedule_id = $1",
      [scheduleId]
    );

    for (const panelistId of data.panelistIds) {
      await client.query(
        `INSERT INTO schedule_panelists (schedule_id, panelist_id)
         VALUES ($1, $2)`,
        [scheduleId, panelistId]
      );
    }

    await client.query("COMMIT");
    return getScheduleById(scheduleId);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

}

async function moveSchedule(id, body) {
  const scheduleId = parsePositiveInteger(id, "schedule ID");
  const existing = await getScheduleById(scheduleId);

  if (existing.status === "cancelled") {
    throw new AppError("Cancelled schedules cannot be moved.", 400);
  }

  const proposed = {
    studentGroupId: existing.studentGroupId,
    scheduleTitle: existing.scheduleTitle || existing.projectTitle,
    description: existing.description || "",
    defenseDate: body?.defenseDate,
    startTime: body?.startTime,
    endTime: body?.endTime,
    roomId: existing.roomId,
    defenseType: existing.defenseType,
    panelistIds: existing.panelistIds,
  };

  const data = await validateScheduleInput(proposed);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext('defense_schedules'))"
    );
    await validateScheduleConflicts(data, scheduleId, client);

    await client.query(
    `UPDATE defense_schedules
     SET defense_date = $1,
         start_time = $2,
         end_time = $3,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $4`,
      [data.defenseDate, data.startTime, data.endTime, scheduleId]
    );
    await client.query("COMMIT");
    return getScheduleById(scheduleId);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function cancelSchedule(id) {
  const scheduleId = parsePositiveInteger(id, "schedule ID");
  const existing = await getScheduleById(scheduleId);

  if (existing.status === "cancelled") {
    throw new AppError("Defense schedule is already cancelled.", 400);
  }

  await pool.query(
    `UPDATE defense_schedules
     SET status = 'cancelled'
     WHERE id = $1`,
    [scheduleId]
  );

  return getScheduleById(scheduleId);
}

async function listPendingSchedules() {
  return getScheduleRows(
    "WHERE COALESCE(ds.status, 'draft') = 'draft'"
  );
}

async function publishSchedule(id) {
  const scheduleId = parsePositiveInteger(id, "schedule ID");
  const existing = await getScheduleById(scheduleId);

  if (existing.status !== "draft") {
    throw new AppError("Only draft schedules can be published.", 400);
  }

  const data = {
    studentGroupId: existing.studentGroupId,
    scheduleTitle: existing.scheduleTitle || existing.projectTitle,
    description: existing.description || "",
    defenseDate: existing.defenseDate,
    startTime: existing.startTime,
    endTime: existing.endTime,
    roomId: existing.roomId,
    panelistIds: existing.panelistIds,
  };

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext('defense_schedules'))"
    );
    await validateScheduleConflicts(data, scheduleId, client);
    await client.query(
      `UPDATE defense_schedules
       SET status = 'published'
       WHERE id = $1`,
      [scheduleId]
    );
    await client.query("COMMIT");
    return getScheduleById(scheduleId);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  parsePositiveInteger,
  listSchedules,
  searchSchedules,
  getScheduleById,
  createSchedule,
  checkScheduleConflicts,
  updateSchedule,
  moveSchedule,
  cancelSchedule,
  listPendingSchedules,
  publishSchedule,
};
