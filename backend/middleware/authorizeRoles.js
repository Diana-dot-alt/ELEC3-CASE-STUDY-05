
const AppError = require("../utils/AppError");

function authorizeRoles(...allowedRoles) {
  return function roleMiddleware(req, res, next) {
    if (!req.user) {
      return next(new AppError("Authentication required.", 401));
    }

    const userRole = String(req.user.role || "")
      .trim()
      .toLowerCase();

    const normalizedAllowedRoles = allowedRoles.map((role) =>
      String(role).trim().toLowerCase()
    );

    if (!normalizedAllowedRoles.includes(userRole)) {
      return next(
        new AppError(
          "You do not have permission to access this resource.",
          403
        )
      );
    }

    next();
  };
}

module.exports = authorizeRoles;
