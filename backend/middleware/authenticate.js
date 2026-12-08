const AppError = require("../utils/AppError");
const { verifyToken } = require("../utils/jwt");

function authenticate(req, res, next) {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith("Bearer ")) {
    next(new AppError("Authentication required. Provide a Bearer token.", 401));
    return;
  }

  const token = authorization.slice("Bearer ".length).trim();

  if (!token) {
    next(new AppError("Authentication required. Provide a Bearer token.", 401));
    return;
  }

  try {
    req.user = verifyToken(token);
    next();
  } catch (error) {
    const message = error.name === "TokenExpiredError"
      ? "Your session has expired. Please log in again."
      : "Invalid or malformed authentication token.";
    next(new AppError(message, 401));
  }
}

module.exports = authenticate;
