
const jwt = require("jsonwebtoken");

function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured.");
  }

  return process.env.JWT_SECRET;
}

function generateToken(user) {
  const payload = {
    id: user.id,
    email: user.email,
    role: String(user.role || "").trim().toLowerCase(),
  };

  if (user.panelistId) {
    payload.panelistId = user.panelistId;
  }

  if (user.studentGroupId) {
    payload.studentGroupId = user.studentGroupId;
  }

  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || "8h",
  });
}

function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

module.exports = {
  generateToken,
  verifyToken,
};
