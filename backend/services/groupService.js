
const pool = require("../config/db");
const AppError = require("../utils/AppError");
const bcrypt = require("bcryptjs");
const ALLOWED_STATUSES = [
  "active",
  "inactive",
  "pending",
  "approved",
  "completed",
];

function parsePositiveInteger(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function isValidEmail(value) {
  return typeof value === "string" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function validateGroupInput(body) {
  const errors = [];

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError("Invalid student group information.", 400);
  }

  if (typeof body.groupName !== "string" || !body.groupName.trim()) {
    errors.push("groupName is required");
  }

  if (typeof body.projectTitle !== "string" || !body.projectTitle.trim()) {
    errors.push("projectTitle is required");
  }

  if (
    typeof body.representativeName !== "string" ||
    !body.representativeName.trim()
  ) {
    errors.push("representativeName is required");
  }

  if (!isValidEmail(body.representativeEmail)) {
    errors.push("representativeEmail must be a valid email address");
  }

  if (
    body.password !== undefined &&
    (typeof body.password !== "string" || body.password.length < 8)
  ) {
    errors.push("password must be at least 8 characters");
  }

  if (
    body.members !== undefined &&
    (!Array.isArray(body.members) ||
      body.members.some(
        (member) => typeof member !== "string" || !member.trim()
      ))
  ) {
    errors.push("members must be an array of non-empty strings");
  }

  if (body.status !== undefined && !ALLOWED_STATUSES.includes(body.status)) {
    errors.push(
      "status must be active, inactive, pending, approved, or completed"
    );
  }

  if (errors.length > 0) {
    throw new AppError("Invalid student group information.", 400, errors);
  }
}

function mapGroup(row) {
  return {
    id: Number(row.id),
    groupName: row.groupName,
    projectTitle: row.projectTitle,
    representativeName: row.representativeName,
    representativeEmail: row.representativeEmail,
    members: row.members || [],
    status: row.status,
    createdAt: row.createdAt,
  };
}

async function listGroups(query = {}) {
  const conditions = [];
  const values = [];

  if (query.search) {
    values.push(`%${String(query.search).trim()}%`);
    conditions.push(
      `(group_name ILIKE $${values.length}
        OR project_title ILIKE $${values.length}
        OR representative ILIKE $${values.length}
          OR representative_email ILIKE $${values.length}
          OR EXISTS (
            SELECT 1
            FROM group_members gm
            WHERE gm.group_id = student_groups.id
              AND gm.student_name ILIKE $${values.length}
          ))`
    );
  }

  if (query.status) {
    const status = String(query.status).trim().toLowerCase();

    if (!ALLOWED_STATUSES.includes(status)) {
      throw new AppError("Invalid student group status.", 400);
    }

    values.push(status);
    conditions.push(`status = $${values.length}`);
  }

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const result = await pool.query(
    `SELECT
        id,
        group_name AS "groupName",
        project_title AS "projectTitle",
        representative AS "representativeName",
        representative_email AS "representativeEmail",
        COALESCE(
          ARRAY(
            SELECT gm.student_name
            FROM group_members gm
            WHERE gm.group_id = student_groups.id
            ORDER BY gm.id
          ),
          ARRAY[]::text[]
        ) AS members,
        status,
        created_at AS "createdAt"
     FROM student_groups
     ${whereClause}
     ORDER BY group_name ASC`,
    values
  );

  return result.rows.map(mapGroup);
}

async function getGroupById(id) {
  const result = await pool.query(
    `SELECT
        id,
        group_name AS "groupName",
        project_title AS "projectTitle",
        representative AS "representativeName",
        representative_email AS "representativeEmail",
        COALESCE(
          ARRAY(
            SELECT gm.student_name
            FROM group_members gm
            WHERE gm.group_id = student_groups.id
            ORDER BY gm.id
          ),
          ARRAY[]::text[]
        ) AS members,
        status,
        created_at AS "createdAt"
     FROM student_groups
     WHERE id = $1`,
    [id]
  );

  if (result.rowCount === 0) {
    throw new AppError("Student group not found.", 404);
  }

  return mapGroup(result.rows[0]);
}

async function checkDuplicates(body, excludeId = null) {
  const result = await pool.query(
    `SELECT id, group_name, representative_email
     FROM student_groups
     WHERE (
       LOWER(group_name) = LOWER($1)
       OR LOWER(representative_email) = LOWER($2)
     )
     AND ($3::integer IS NULL OR id <> $3)`,
    [
      body.groupName.trim(),
      body.representativeEmail.trim(),
      excludeId,
    ]
  );

  if (result.rows.some(
    (row) => row.group_name.toLowerCase() === body.groupName.trim().toLowerCase()
  )) {
    throw new AppError("Group name already exists.", 409);
  }

  if (result.rows.some(
    (row) => row.representative_email.toLowerCase() ===
      body.representativeEmail.trim().toLowerCase()
  )) {
    throw new AppError("Representative email is already assigned to another group.", 409);
  }
}

async function saveStudentAccount(client, name, email, passwordHash) {
  const result = await client.query(
    `INSERT INTO users (full_name, email, password_hash, role, is_active)
     VALUES ($1, $2, $3, 'student', TRUE)
     ON CONFLICT (email) DO UPDATE SET
       full_name = EXCLUDED.full_name,
       is_active = TRUE
     WHERE users.role = 'student'
     RETURNING id`,
    [name, email, passwordHash]
  );

  if (result.rowCount === 0) {
    throw new AppError(
      "Representative email is already registered to a non-student account.",
      409
    );
  }
}

async function createGroup(body) {
  validateGroupInput(body);
  await checkDuplicates(body);

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `INSERT INTO student_groups
        (group_name, project_title, representative, representative_email, status)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING
         id,
         group_name AS "groupName",
         project_title AS "projectTitle",
         representative AS "representativeName",
         representative_email AS "representativeEmail",
         status,
         created_at AS "createdAt"`,
      [
        body.groupName.trim(),
        body.projectTitle.trim(),
        body.representativeName.trim(),
        body.representativeEmail.trim().toLowerCase(),
        body.status || "pending",
      ]
    );

    const members = (body.members || []).map((member) => member.trim());
    if (members.length > 0) {
      await client.query(
        `INSERT INTO group_members (group_id, student_name)
         SELECT $1, member_name
         FROM UNNEST($2::text[]) AS members(member_name)`,
        [result.rows[0].id, members]
      );
    }

    const representativeEmail = body.representativeEmail.trim().toLowerCase();
    const password = typeof body.password === "string" && body.password.length >= 8
      ? body.password
      : "Student123!";
    const passwordHash = await bcrypt.hash(password, 10);
    await saveStudentAccount(
      client,
      body.representativeName.trim(),
      representativeEmail,
      passwordHash
    );

    await client.query("COMMIT");

    return mapGroup({ ...result.rows[0], members });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function updateGroup(id, body) {
  validateGroupInput(body);

  const existing = await getGroupById(id);
  await checkDuplicates(body, id);

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `UPDATE student_groups
       SET group_name = $1,
           project_title = $2,
           representative = $3,
           representative_email = $4,
           status = $5
       WHERE id = $6
       RETURNING
         id,
         group_name AS "groupName",
         project_title AS "projectTitle",
         representative AS "representativeName",
         representative_email AS "representativeEmail",
         status,
         created_at AS "createdAt"`,
      [
        body.groupName.trim(),
        body.projectTitle.trim(),
        body.representativeName.trim(),
        body.representativeEmail.trim().toLowerCase(),
        body.status || existing.status,
        id,
      ]
    );

    if (result.rowCount === 0) {
      throw new AppError("Student group not found.", 404);
    }

    await client.query(
      "DELETE FROM group_members WHERE group_id = $1",
      [id]
    );

    const members = (body.members || []).map((member) => member.trim());
    if (members.length > 0) {
      await client.query(
        `INSERT INTO group_members (group_id, student_name)
         SELECT $1, member_name
         FROM UNNEST($2::text[]) AS members(member_name)`,
        [id, members]
      );
    }

    const representativeEmail = body.representativeEmail.trim().toLowerCase();
    const password = typeof body.password === "string" && body.password.length >= 8
      ? body.password
      : "Student123!";
    const passwordHash = await bcrypt.hash(password, 10);
    await saveStudentAccount(
      client,
      body.representativeName.trim(),
      representativeEmail,
      passwordHash
    );

    await client.query("COMMIT");

    return mapGroup({ ...result.rows[0], members });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function deleteGroup(id) {
  const result = await pool.query(
    `DELETE FROM student_groups
     WHERE id = $1
     RETURNING id, group_name AS "groupName"`,
    [id]
  );

  if (result.rowCount === 0) {
    throw new AppError("Student group not found.", 404);
  }

  return result.rows[0];
}

async function getPublishedGroupSchedule(user, groupId) {
  if (user.role === "student" && Number(user.studentGroupId) !== groupId) {
    throw new AppError(
      "You can only access your own student group schedule.",
      403
    );
  }

  if (!["coordinator", "student"].includes(user.role)) {
    throw new AppError(
      "You do not have permission to access student group schedules.",
      403
    );
  }

  const group = await getGroupById(groupId);

  const result = await pool.query(
    `SELECT
        ds.id,
        TO_CHAR(ds.defense_date, 'YYYY-MM-DD') AS "defenseDate",
        TO_CHAR(ds.start_time, 'HH24:MI') AS "startTime",
        TO_CHAR(ds.end_time, 'HH24:MI') AS "endTime",
        ds.defense_type AS "defenseType",
        r.id AS "roomId",
        r.room_name AS "roomName",
        r.location AS "roomLocation",
        u.id AS "panelistId",
        u.full_name AS "panelistName",
        u.email AS "panelistEmail",
        p.department AS "panelistDepartment"
     FROM defense_schedules ds
     JOIN rooms r ON r.id = ds.room_id
     LEFT JOIN schedule_panelists sp ON sp.schedule_id = ds.id
     LEFT JOIN panelists p ON p.id = sp.panelist_id
     LEFT JOIN users u ON u.id = p.user_id
     WHERE ds.group_id = $1
       AND ds.status = 'published'
     ORDER BY ds.defense_date, ds.start_time`,
    [groupId]
  );

  const schedules = new Map();

  for (const row of result.rows) {
    if (!schedules.has(row.id)) {
      schedules.set(row.id, {
        id: Number(row.id),
        defenseDate: row.defenseDate,
        startTime: row.startTime,
        endTime: row.endTime,
        defenseType: row.defenseType,
        room: {
          id: Number(row.roomId),
          name: row.roomName,
          location: row.roomLocation,
        },
        studentGroup: {
          id: group.id,
          groupName: group.groupName,
          projectTitle: group.projectTitle,
          representativeName: group.representativeName,
        },
        projectTitle: group.projectTitle,
        panelists: [],
        status: "published",
      });
    }

    if (row.panelistId !== null) {
      schedules.get(row.id).panelists.push({
        id: Number(row.panelistId),
        name: row.panelistName,
        email: row.panelistEmail,
        department: row.panelistDepartment,
      });
    }
  }

  return [...schedules.values()];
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
