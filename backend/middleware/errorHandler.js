const { sendError } = require("../utils/apiResponse");

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    next(error);
    return;
  }

  const statusCode = error.statusCode || error.status || 500;
  const message = statusCode === 500
    ? "An internal server error occurred."
    : error.message;

  if (statusCode === 500) {
    console.error(error);
  }

  sendError(res, statusCode, message, error.errors || []);
}

module.exports = errorHandler;
