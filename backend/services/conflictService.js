
const pool = require("../config/db");
const AppError = require("../utils/AppError");

function hasTimeOverlap(firstStart, firstEnd, secondStart, secondEnd) {
  return firstStart < secondEnd && firstEnd > secondStart;
}

async function detectScheduleConflicts(
  proposed,
  excludeScheduleId = null,
  database = pool
) {
  const conflicts = [];
  const {
    defenseDate,
    startTime,
    endTime,
    panelistIds = [],
    roomId,
    studentGroupId,
  } = proposed;

  // Check each panelist's availability.
  for (const panelistId of panelistIds) {
    const availability = await database.query(
      `SELECT id
       FROM panelist_availabilities
       WHERE panelist_id = $1
         AND availability_date = $2
         AND start_time <= $3
         AND end_time >= $4
         AND status = 'available'
       LIMIT 1`,
      [panelistId, defenseDate, startTime, endTime]
    );

    if (availability.rowCount === 0) {
      const nameResult = await database.query(
        `SELECT u.full_name
         FROM panelists p
         JOIN users u ON u.id = p.user_id
         WHERE p.id = $1`,
        [panelistId]
      );

      const name = nameResult.rows[0]?.full_name || `Panelist ${panelistId}`;
      conflicts.push(`${name} is not available for the entire defense session.`);
    }

    const unavailable = await database.query(
      `SELECT id
       FROM panelist_availabilities
       WHERE panelist_id = $1
         AND availability_date = $2
         AND start_time < $4
         AND end_time > $3
         AND status = 'unavailable'
       LIMIT 1`,
      [panelistId, defenseDate, startTime, endTime]
    );

    if (unavailable.rowCount > 0) {
      const nameResult = await database.query(
        `SELECT u.full_name
         FROM panelists p
         JOIN users u ON u.id = p.user_id
         WHERE p.id = $1`,
        [panelistId]
      );
      const name = nameResult.rows[0]?.full_name || `Panelist ${panelistId}`;
      conflicts.push(`${name} has marked this time as unavailable.`);
    }
  }

  // Find existing schedules that overlap in date and time.
  const existingResult = await database.query(
    `SELECT
        ds.id,
        ds.group_id AS "studentGroupId",
        ds.room_id AS "roomId",
        ds.start_time AS "startTime",
        ds.end_time AS "endTime"
     FROM defense_schedules ds
     WHERE ds.defense_date = $1
       AND COALESCE(ds.status, 'draft') <> 'cancelled'
       AND ds.start_time < $3
       AND ds.end_time > $2
       AND ($4::integer IS NULL OR ds.id <> $4)`,
    [defenseDate, startTime, endTime, excludeScheduleId]
  );

  const existingSchedules = existingResult.rows;

  // Check room conflict.
  const roomConflict = existingSchedules.find(
    (schedule) => Number(schedule.roomId) === Number(roomId)
  );

  if (roomConflict) {
    conflicts.push("The selected room is already reserved during this time.");
  }

  // Check duplicate group schedule.
  const groupConflict = existingSchedules.find(
    (schedule) => Number(schedule.studentGroupId) === Number(studentGroupId)
  );

  if (groupConflict) {
    conflicts.push("This student group already has a schedule during this time.");
  }

  // Check panelist conflicts.
  for (const schedule of existingSchedules) {
    const assignedResult = await database.query(
      `SELECT panelist_id
       FROM schedule_panelists
       WHERE schedule_id = $1`,
      [schedule.id]
    );

    const assignedIds = assignedResult.rows.map((row) => Number(row.panelist_id));

    for (const panelistId of panelistIds) {
      if (assignedIds.includes(Number(panelistId))) {
        const nameResult = await database.query(
          `SELECT u.full_name
           FROM panelists p
           JOIN users u ON u.id = p.user_id
           WHERE p.id = $1`,
          [panelistId]
        );

        const name = nameResult.rows[0]?.full_name || `Panelist ${panelistId}`;
        conflicts.push(`${name} already has another defense schedule during this time.`);
      }
    }
  }

  return [...new Set(conflicts)];
}

async function validateScheduleConflicts(
  proposed,
  excludeScheduleId = null,
  database = pool
) {
  if (proposed.endTime <= proposed.startTime) {
    throw new AppError("End time must be later than start time.", 400);
  }

  const conflicts = await detectScheduleConflicts(
    proposed,
    excludeScheduleId,
    database
  );

  if (conflicts.length > 0) {
    throw new AppError("Scheduling conflict detected.", 409, conflicts);
  }

  return true;
}

module.exports = {
  hasTimeOverlap,
  detectScheduleConflicts,
  validateScheduleConflicts,
};
