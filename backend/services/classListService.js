const pool = require("../config/db");
const AppError = require("../utils/AppError");

function parsePositiveInteger(value, fieldName = "ID") {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(`Invalid ${fieldName}.`, 400);
  }
  return id;
}

function validateStudentInput(body) {
  const errors = [];

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError("Invalid class list information.", 400);
  }

  if (typeof body.fullName !== "string" || !body.fullName.trim()) {
    errors.push("fullName is required");
  }

  if (
    typeof body.email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())
  ) {
    errors.push("email must be a valid email address");
  }

  if (
    body.classSection !== undefined &&
    body.classSection !== null &&
    typeof body.classSection !== "string"
  ) {
    errors.push("classSection must be a string");
  }

  if (errors.length) {
    throw new AppError("Invalid class list information.", 400, errors);
  }
}

function mapStudent(row) {
  return {
    id: Number(row.id),
    fullName: row.fullName,
    email: row.email,
    classSection: row.classSection || "",
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function listStudents(query = {}) {
  const conditions = [];
   const values = [];

  const search = String(query.search || query.q || "").trim();
  if (search) {
    values.push(`%${search}%`);
    conditions.push(
      `(full_name ILIKE $${values.length} OR email ILIKE $${values.length} OR COALESCE(class_section, '') ILIKE $${values.length})`
    );
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const result = await pool.query(
    `SELECT id, full_name AS "fullName", email,
            class_section AS "classSection", is_active AS "isActive",
            created_at AS "createdAt", updated_at AS "updatedAt"
     FROM class_list
     ${where}
     ORDER BY full_name ASC`,
    values
  );

  return result.rows.map(mapStudent);
}

async function getStudentById(id) {
  const studentId = parsePositiveInteger(id, "student ID");
  const result = await pool.query(
    `SELECT id, full_name AS "fullName", email,
            class_section AS "classSection", is_active AS "isActive",
            created_at AS "createdAt", updated_at AS "updatedAt"
     FROM class_list
     WHERE id = $1`,
    [studentId]
  );

  if (!result.rows.length) {
    throw new AppError("Student not found.", 404);
  }

  return mapStudent(result.rows[0]);
}

async function ensureUniqueEmail(email, excludeId = null) {
  const result = await pool.query(
    `SELECT id FROM class_list
     WHERE LOWER(email) = LOWER($1)
       AND ($2::integer IS NULL OR id <> $2)`,
    [email, excludeId]
  );

  if (result.rows.length) {
    throw new AppError("A student with this email already exists.", 409);
  }
}

async function createStudent(body) {
  validateStudentInput(body);
  const email = body.email.trim().toLowerCase();
  await ensureUniqueEmail(email);

  const result = await pool.query(
    `INSERT INTO class_list (full_name, email, class_section)
     VALUES ($1, $2, $3)
     RETURNING id, full_name AS "fullName", email,
               class_section AS "classSection", is_active AS "isActive",
               created_at AS "createdAt", updated_at AS "updatedAt"`,
    [body.fullName.trim(), email, body.classSection?.trim() || null]
  );

  return mapStudent(result.rows[0]);
}

async function updateStudent(id, body) {
  const studentId = parsePositiveInteger(id, "student ID");
  validateStudentInput(body);
  const email = body.email.trim().toLowerCase();
  await ensureUniqueEmail(email, studentId);

  const result = await pool.query(
    `UPDATE class_list
     SET full_name = $1,
         email = $2,
         class_section = $3,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $4
     RETURNING id, full_name AS "fullName", email,
               class_section AS "classSection", is_active AS "isActive",
               created_at AS "createdAt", updated_at AS "updatedAt"`,
    [body.fullName.trim(), email, body.classSection?.trim() || null, studentId]
  );

  if (!result.rows.length) {
    throw new AppError("Student not found.", 404);
  }

  return mapStudent(result.rows[0]);
}

async function deleteStudent(id) {
  const studentId = parsePositiveInteger(id, "student ID");
  try {
    const result = await pool.query(
      `DELETE FROM class_list
       WHERE id = $1
       RETURNING id, full_name AS "fullName"`,
      [studentId]
    );

    if (!result.rows.length) {
      throw new AppError("Student not found.", 404);
    }

    return result.rows[0];
  } catch (error) {
    if (error.code === "23503") {
      throw new AppError(
        "This student belongs to a group and cannot be deleted.",
        409
      );
    }
    throw error;
  }
}

module.exports = {
  listStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
};
