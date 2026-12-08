const bcrypt = require("bcryptjs");
const collections = require("../data/collections");
const AppError = require("../utils/AppError");
const { generateToken } = require("../utils/jwt");

async function login(email, password) {
  if (typeof email !== "string" || typeof password !== "string") {
    throw new AppError("Email and password are required.", 400);
  }

  const user = collections.users.find(
    (item) => item.email.toLowerCase() === email.trim().toLowerCase()
  );

  if (!user) {
    throw new AppError("Invalid email or password.", 401);
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);

  if (!passwordMatches) {
    throw new AppError("Invalid email or password.", 401);
  }

  const token = generateToken(user);

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      panelistId: user.panelistId,
      studentGroupId: user.studentGroupId,
    },
  };
}

module.exports = {
  login,
};
