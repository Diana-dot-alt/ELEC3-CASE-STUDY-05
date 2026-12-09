
const { verifyToken } = require("../utils/jwt");
const AppError = require("../utils/AppError");

function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next(new AppError("Authentication required. Please log in.", 401));
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      return next(new AppError("Invalid authentication token.", 401));
    }

    const decoded = verifyToken(token);

    req.user = {
      ...decoded,
      role: String(decoded.role || "").trim().toLowerCase(),
    };

    next();
  } catch (error) {
    return next(new AppError("Invalid or expired authentication token.", 401));
  }
}

module.exports = authenticate;
