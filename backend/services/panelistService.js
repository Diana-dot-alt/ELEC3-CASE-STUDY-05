
const pool = require("../config/db");
const AppError = require("../utils/AppError");

function validatePanelistInput(body, { required = true } = {}) {
  const errors = [];

  if (required) {
    for (const field of ["name", "email"]) {
      if (typeof body[field] !== "string" || !body[field].trim()) {
        errors.push(`${field} is required`);
      }
    }
  }

  if (body.name !== undefined &&
      (typeof body.name !== "string" || !body.name.trim())) {
    errors.push("name must be a non-empty string");
  }

  if (body.email !== undefined &&
      (typeof body.email !== "string" ||
       !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()))) {
    errors.push("email must be a valid email address");
  }

  if (body.department !== undefined &&
      (typeof body.department !== "string")) {
    errors.push("department must be a string");
  }

  if (body.specialization !== undefined &&
      typeof body.specialization !== "string") {
    errors.push("specialization must be a string");
  }

  if (body.status !== undefined &&
      !["active", "inactive"].includes(body.status)) {
    errors.push("status must be either active or inactive");
  }

  if (errors.length) {
    throw new AppError("Invalid panelist information.", 400, errors);
  }
}

const panelistSelect = `
  SELECT
    p.id,
    u.id AS user_id,
    u.full_name AS name,
    u.email,
    p.department,
    COALESCE(p.specialization, '') AS specialization,
    CASE
      WHEN u.is_active = TRUE THEN 'active'
      ELSE 'inactive'
    END AS status,
    p.created_at
  FROM panelists p
  JOIN users u ON u.id = p.user_id
`;

async function listPanelists(query = {}) {
  const conditions = [];
  const values = [];

  if (typeof query.search === "string" && query.search.trim()) {
    values.push(`%${query.search.trim()}%`);
    conditions.push(`
      (
        u.full_name ILIKE $${values.length}
        OR u.email ILIKE $${values.length}
        OR p.department ILIKE $${values.length}
        OR p.specialization ILIKE $${values.length}
      )
    `);
  }

  const status = String(query.status || "").trim().toLowerCase();

  if (status === "active" || status === "inactive") {
    values.push(status === "active");
    conditions.push(`u.is_active = $${values.length}`);
  }

  if (typeof query.department === "string" && query.department.trim()) {
    values.push(`%${query.department.trim()}%`);
    conditions.push(`p.department ILIKE $${values.length}`);
  }

  const where = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const result = await pool.query(
    `${panelistSelect} ${where} ORDER BY u.full_name ASC`,
    values
  );

  return result.rows;
}

async function getPanelistById(id) {
  const result = await pool.query(
    `${panelistSelect} WHERE p.id = $1`,
    [id]
  );

  if (!result.rows.length) {
    throw new AppError("Panelist not found.", 404);
  }

  return result.rows[0];
}

async function createPanelist(body) {
  validatePanelistInput(body);

  if (typeof body.passwordHash !== "string" || !body.passwordHash) {
    throw new AppError("A valid password hash is required.", 400);
  }

  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    const email = body.email.trim().toLowerCase();

    const existing = await client.query(
      "SELECT id FROM users WHERE LOWER(email) = $1",
      [email]
    );

    if (existing.rows.length) {
      throw new AppError("Email address is already registered.", 409);
    }

    const userResult = await client.query(
      `INSERT INTO users
        (full_name, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, 'panelist', $4)
       RETURNING id`,
      [
        body.name.trim(),
        email,
        body.passwordHash,
        body.status !== "inactive"
      ]
    );

    const panelistResult = await client.query(
      `INSERT INTO panelists
        (user_id, department, specialization)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [
        userResult.rows[0].id,
        body.department.trim(),
        body.specialization?.trim() || null
      ]
    );

    await client.query("COMMIT");
    transactionStarted = false;

    return await getPanelistById(panelistResult.rows[0].id);
  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }
    throw error;
  } finally {
    client.release();
  }
}

async function updatePanelist(id, body) {
  validatePanelistInput(body, { required: false });

  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    const currentResult = await client.query(
      `SELECT p.id, p.user_id
       FROM panelists p
       WHERE p.id = $1`,
      [id]
    );

    if (!currentResult.rows.length) {
      throw new AppError("Panelist not found.", 404);
    }

    const current = currentResult.rows[0];
    const email = body.email.trim().toLowerCase();

    const duplicate = await client.query(
      `SELECT id FROM users
       WHERE LOWER(email) = $1 AND id <> $2`,
      [email, current.user_id]
    );

    if (duplicate.rows.length) {
      throw new AppError("Email address is already registered.", 409);
    }

    await client.query(
      `UPDATE users
       SET full_name = $1,
           email = $2,
           is_active = $3,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4`,
      [
        body.name.trim(),
        email,
        body.status === undefined
          ? true
          : body.status === "active",
        current.user_id
      ]
    );

    await client.query(
      `UPDATE panelists
       SET department = $1,
           specialization = $2
       WHERE id = $3`,
      [
        body.department?.trim() || null,
        body.specialization?.trim() || null,
        id
      ]
    );

    await client.query("COMMIT");
    transactionStarted = false;

    return await getPanelistById(id);
  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }
    throw error;
  } finally {
    client.release();
  }
}

async function deactivatePanelist(id) {
  const current = await getPanelistById(id);

  await pool.query(
    `UPDATE users
     SET is_active = FALSE,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $1`,
    [current.user_id]
  );

  return getPanelistById(id);
}

async function deletePanelist(id) {
  const current = await getPanelistById(id);
  const scheduleResult = await pool.query(
    `SELECT 1 FROM schedule_panelists WHERE panelist_id = $1 LIMIT 1`,
    [id]
  );

  if (scheduleResult.rows.length) {
    throw new AppError(
      "This panelist has defense schedules and cannot be permanently deleted. Deactivate them instead.",
      409
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM panelists WHERE id = $1", [id]);
    await client.query("DELETE FROM users WHERE id = $1", [current.user_id]);
    await client.query("COMMIT");
    return current;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function getPublishedPanelistSchedule(user, panelistId) {
  if (!["coordinator", "panelist"].includes(user.role)) {
    throw new AppError(
      "You do not have permission to access personal schedules.",
      403
    );
  }

  if (
    user.role === "panelist" &&
    Number(user.panelistId) !== Number(panelistId)
  ) {
    throw new AppError(
      "You can only access your own personal schedule.",
      403
    );
  }

  await getPanelistById(panelistId);

  const result = await pool.query(
    `SELECT
       ds.id,
       TO_CHAR(ds.defense_date, 'YYYY-MM-DD') AS defense_date,
       TO_CHAR(ds.start_time, 'HH24:MI') AS start_time,
       TO_CHAR(ds.end_time, 'HH24:MI') AS end_time,
       ds.status,
       r.id AS room_id,
       r.room_name,
       r.location AS room_location,
       sg.id AS group_id,
       sg.group_name,
       sg.representative AS representative_name,
       sg.project_title,
       COALESCE(
         ARRAY(
           SELECT DISTINCT COALESCE(cl.full_name, gm.student_name)
           FROM group_members gm
           LEFT JOIN class_list cl ON cl.id = gm.student_id
           WHERE gm.group_id = sg.id
           ORDER BY COALESCE(cl.full_name, gm.student_name)
         ),
         ARRAY[]::text[]
       ) AS student_members
     FROM defense_schedules ds
     JOIN schedule_panelists sp ON sp.schedule_id = ds.id
     LEFT JOIN rooms r ON r.id = ds.room_id
     LEFT JOIN student_groups sg ON sg.id = ds.group_id
     WHERE sp.panelist_id = $1
       AND ds.status = 'published'
     ORDER BY ds.defense_date, ds.start_time`,
    [panelistId]
  );

  return result.rows.map(row => ({
    id: row.id,
    defenseDate: row.defense_date,
    startTime: row.start_time,
    endTime: row.end_time,
    room: row.room_id
      ? {
          id: row.room_id,
          name: row.room_name,
          location: row.room_location
        }
      : null,
    studentGroup: row.group_id
      ? {
          id: row.group_id,
          groupName: row.group_name,
          representativeName: row.representative_name,
          members: row.student_members || []
        }
      : null,
    projectTitle: row.project_title,
    status: row.status
  }));
}

module.exports = {
  listPanelists,
  getPanelistById,
  createPanelist,
  updatePanelist,
  deactivatePanelist,
  deletePanelist,
  getPublishedPanelistSchedule
};
