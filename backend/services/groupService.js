const pool = require("../config/db");
const AppError = require("../utils/AppError");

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

  if (!Array.isArray(body.memberIds) || body.memberIds.length !== 4) {
    errors.push("Exactly four memberIds are required");
  } else {
    const memberIds = body.memberIds.map(Number);
    if (
      memberIds.some((id) => !Number.isInteger(id) || id <= 0) ||
      new Set(memberIds).size !== 4
    ) {
      errors.push("memberIds must contain four unique positive integers");
    }
  }

  if (body.status !== undefined && !ALLOWED_STATUSES.includes(body.status)) {
    errors.push(
      "status must be active, inactive, pending, approved, or completed"
    );
  }

  if (body.representativeEmail !== undefined &&
      body.representativeEmail !== null &&
      body.representativeEmail !== "" &&
      !isValidEmail(body.representativeEmail)) {
    errors.push("representativeEmail must be a valid email address");
  }

  if (errors.length > 0) {
    throw new AppError("Invalid student group information.", 400, errors);
  }
}

function mapGroup(row) {
  const memberDetails = row.memberDetails || [];
  return {
    id: Number(row.id),
    groupName: row.groupName,
    projectTitle: row.projectTitle,
    representativeName: row.representativeName || "",
    representativeEmail: row.representativeEmail || "",
    memberIds: memberDetails.map((member) => Number(member.id)),
    memberDetails,
    members: memberDetails.map((member) => member.fullName),
    status: row.status,
    createdAt: row.createdAt,
  };
}

function groupSelect(whereClause = "", values = []) {
  return pool.query(
    `SELECT
        sg.id,
        sg.group_name AS "groupName",
        sg.project_title AS "projectTitle",
        sg.representative AS "representativeName",
        sg.representative_email AS "representativeEmail",
        COALESCE(
          JSONB_AGG(
            JSONB_BUILD_OBJECT(
              'id', cl.id,
              'fullName', cl.full_name,
              'email', cl.email,
              'classSection', cl.class_section
            )
            ORDER BY gm.id
          ) FILTER (WHERE cl.id IS NOT NULL),
          '[]'::jsonb
        ) AS "memberDetails",
        sg.status,
        sg.created_at AS "createdAt"
     FROM student_groups sg
     LEFT JOIN group_members gm ON gm.group_id = sg.id
     LEFT JOIN class_list cl ON cl.id = gm.student_id
     ${whereClause}
     GROUP BY sg.id
     ORDER BY sg.group_name ASC`,
    values
  );
}

async function listGroups(query = {}) {
  const conditions = [];
  const values = [];

  if (query.search) {
    values.push(`%${String(query.search).trim()}%`);
    conditions.push(
      `(sg.group_name ILIKE $${values.length}
        OR sg.project_title ILIKE $${values.length}
        OR EXISTS (
          SELECT 1 FROM group_members gm
          JOIN class_list cl ON cl.id = gm.student_id
          WHERE gm.group_id = sg.id
            AND (cl.full_name ILIKE $${values.length}
              OR cl.email ILIKE $${values.length})
        ))`
    );
  }

  if (query.status) {
    const status = String(query.status).trim().toLowerCase();
    if (!ALLOWED_STATUSES.includes(status)) {
      throw new AppError("Invalid student group status.", 400);
    }
    values.push(status);
    conditions.push(`sg.status = $${values.length}`);
  }

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";
  const result = await groupSelect(whereClause, values);
  return result.rows.map(mapGroup);
}

async function getGroupById(id) {
  const groupId = parsePositiveInteger(id);
  if (!groupId) throw new AppError("Invalid student group ID.", 400);

  const result = await groupSelect("WHERE sg.id = $1", [groupId]);
  if (!result.rows.length) {
    throw new AppError("Student group not found.", 404);
  }
  return mapGroup(result.rows[0]);
}

async function checkDuplicates(client, body, excludeId = null) {
  const result = await client.query(
    `SELECT id FROM student_groups
     WHERE LOWER(group_name) = LOWER($1)
       AND ($2::integer IS NULL OR id <> $2)`,
    [body.groupName.trim(), excludeId]
  );

  if (result.rows.length) {
    throw new AppError("Group name already exists.", 409);
  }
}

async function validateMembers(client, memberIds, excludeGroupId = null) {
  const result = await client.query(
    `SELECT id, full_name AS "fullName", email,
            class_section AS "classSection"
     FROM class_list
     WHERE id = ANY($1::integer[])
       AND is_active = TRUE`,
    [memberIds]
  );

  if (result.rows.length !== memberIds.length) {
    throw new AppError(
      "Every group member must be an active student from the class list.",
      400
    );
  }

  const assigned = await client.query(
    `SELECT cl.full_name AS "fullName", sg.group_name AS "groupName"
     FROM group_members gm
     JOIN class_list cl ON cl.id = gm.student_id
     JOIN student_groups sg ON sg.id = gm.group_id
     WHERE gm.student_id = ANY($1::integer[])
       AND sg.status IN ('active', 'pending', 'approved')
       AND ($2::integer IS NULL OR sg.id <> $2)
     LIMIT 1`,
    [memberIds, excludeGroupId]
  );

  if (assigned.rows.length) {
    throw new AppError(
      `${assigned.rows[0].fullName} is already assigned to ${assigned.rows[0].groupName}.`,
      409
    );
  }
}

async function createGroup(body) {
  validateGroupInput(body);
  const memberIds = body.memberIds.map(Number);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('student_groups'))");
    await checkDuplicates(client, body);
    await validateMembers(client, memberIds);

    const result = await client.query(
      `INSERT INTO student_groups
        (group_name, project_title, representative, representative_email, status)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [
        body.groupName.trim(),
        body.projectTitle.trim(),
        body.representativeName?.trim() || null,
        body.representativeEmail?.trim().toLowerCase() || null,
        body.status || "active",
      ]
    );

    await client.query(
      `INSERT INTO group_members (group_id, student_id)
       SELECT $1, student_id
       FROM UNNEST($2::integer[]) WITH ORDINALITY AS members(student_id, position)
       ORDER BY position`,
      [result.rows[0].id, memberIds]
    );

    await client.query("COMMIT");
    return getGroupById(result.rows[0].id);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function updateGroup(id, body) {
  const groupId = parsePositiveInteger(id);
  if (!groupId) throw new AppError("Invalid student group ID.", 400);
  validateGroupInput(body);
  const memberIds = body.memberIds.map(Number);
  const existing = await getGroupById(groupId);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('student_groups'))");
    await checkDuplicates(client, body, groupId);
    await validateMembers(client, memberIds, groupId);

    const result = await client.query(
      `UPDATE student_groups
       SET group_name = $1,
           project_title = $2,
           representative = $3,
           representative_email = $4,
           status = $5,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING id`,
      [
        body.groupName.trim(),
        body.projectTitle.trim(),
        body.representativeName?.trim() || null,
        body.representativeEmail?.trim().toLowerCase() || null,
        body.status || existing.status,
        groupId,
      ]
    );

    if (!result.rows.length) {
      throw new AppError("Student group not found.", 404);
    }

    await client.query("DELETE FROM group_members WHERE group_id = $1", [groupId]);
    await client.query(
      `INSERT INTO group_members (group_id, student_id)
       SELECT $1, student_id
       FROM UNNEST($2::integer[]) WITH ORDINALITY AS members(student_id, position)
       ORDER BY position`,
      [groupId, memberIds]
    );

    await client.query("COMMIT");
    return getGroupById(groupId);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function deleteGroup(id) {
  const groupId = parsePositiveInteger(id);
  if (!groupId) throw new AppError("Invalid student group ID.", 400);

  const result = await pool.query(
    `DELETE FROM student_groups
     WHERE id = $1
     RETURNING id, group_name AS "groupName"`,
    [groupId]
  );

  if (!result.rows.length) {
    throw new AppError("Student group not found.", 404);
  }

  return result.rows[0];
}

async function getPublishedGroupSchedule(user, groupId) {
  if (user.role === "student" && Number(user.studentGroupId) !== groupId) {
    throw new AppError("You can only access your own student group schedule.", 403);
  }

  if (!["coordinator", "student"].includes(user.role)) {
    throw new AppError("You do not have permission to access student group schedules.", 403);
  }

  const group = await getGroupById(groupId);
  const result = await pool.query(
    `SELECT
        ds.id,
        TO_CHAR(ds.defense_date, 'YYYY-MM-DD') AS "defenseDate",
        TO_CHAR(ds.start_time, 'HH24:MI') AS "startTime",
        TO_CHAR(ds.end_time, 'HH24:MI') AS "endTime",
        ds.defense_type AS "defenseType",
        ds.schedule_title AS "scheduleTitle",
        ds.description,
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
     WHERE ds.group_id = $1 AND ds.status = 'published'
     ORDER BY ds.defense_date, ds.start_time`,
    [groupId]
  );

  const scheduleMap = new Map();
  result.rows.forEach((row) => {
    if (!scheduleMap.has(row.id)) {
      scheduleMap.set(row.id, {
        id: Number(row.id),
        defenseDate: row.defenseDate,
        startTime: row.startTime,
        endTime: row.endTime,
        room: { id: Number(row.roomId), name: row.roomName, location: row.roomLocation },
        studentGroup: group,
        projectTitle: group.projectTitle,
        scheduleTitle: row.scheduleTitle || group.projectTitle,
        description: row.description || "",
        panelists: [],
        status: "published",
      });
    }

    if (row.panelistId) {
      scheduleMap.get(row.id).panelists.push({
        id: Number(row.panelistId),
        name: row.panelistName,
        email: row.panelistEmail,
        department: row.panelistDepartment,
      });
    }
  });

  return [...scheduleMap.values()];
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
