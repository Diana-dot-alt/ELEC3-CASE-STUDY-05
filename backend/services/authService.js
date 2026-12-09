
const bcrypt = require("bcryptjs");
const pool = require("../config/db");
const AppError = require("../utils/AppError");
const { generateToken } = require("../utils/jwt");

async function login(email, password) {
  if (typeof email !== "string" || typeof password !== "string") {
    throw new AppError("Email and password are required.", 400);
  }

  const normalizedEmail = email.trim().toLowerCase();

  const result = await pool.query(
    `
    SELECT
      u.id,
      u.full_name,
      u.email,
      u.password_hash,
      u.role,
      u.is_active,
      p.id AS panelist_id,
      (
        SELECT sg.id
        FROM student_groups sg
        WHERE LOWER(sg.representative_email) = LOWER(u.email)
        LIMIT 1
      ) AS student_group_id
    FROM users u
    LEFT JOIN panelists p ON p.user_id = u.id
    WHERE LOWER(u.email) = $1
    LIMIT 1
    `,
    [normalizedEmail]
  );

  const user = result.rows[0];

  if (!user || !user.is_active) {
    throw new AppError("Invalid email or password.", 401);
  }

  const passwordMatches = await bcrypt.compare(
    password,
    user.password_hash
  );

  if (!passwordMatches) {
    throw new AppError("Invalid email or password.", 401);
  }

  const userData = {
    id: user.id,
    name: user.full_name,
    email: user.email,
    role: user.role,
    panelistId: user.panelist_id || null,
    studentGroupId: user.student_group_id || null,
  };

  const token = generateToken(userData);

  return {
    token,
    user: userData,
  };
}

module.exports = {
  login,
};
