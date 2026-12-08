const { sendSuccess } = require("../utils/apiResponse");
const { login } = require("../services/authService");
const AppError = require("../utils/AppError");
const { validateRequiredFields, validateEmail } = require("../utils/validate");

async function loginUser(req, res, next) {
  try {
    const requiredErrors = validateRequiredFields(req.body, ["email", "password"]);
    const emailIsInvalid = req.body?.email && !validateEmail(req.body.email);

    if (requiredErrors.length > 0 || emailIsInvalid) {
      throw new AppError(
        "Invalid login input.",
        400,
        emailIsInvalid
          ? [...requiredErrors, "email must be a valid email address"]
          : requiredErrors
      );
    }

    const result = await login(req.body.email, req.body.password);
    sendSuccess(res, 200, "Login successful.", result);
  } catch (error) {
    next(error);
  }
}

function getCurrentUser(req, res) {
  sendSuccess(res, 200, "Authenticated user retrieved.", req.user);
}

function logoutUser(req, res) {
  sendSuccess(res, 200, "Logout instructions: discard the JWT token on the client.", {
    instruction: "Remove the Bearer token from client storage.",
  });
}

function testCoordinatorAccess(req, res) {
  sendSuccess(res, 200, "Coordinator access granted.", req.user);
}

module.exports = {
  loginUser,
  getCurrentUser,
  logoutUser,
  testCoordinatorAccess,
};
