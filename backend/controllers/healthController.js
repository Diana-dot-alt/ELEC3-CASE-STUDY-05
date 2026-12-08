const { sendSuccess } = require("../utils/apiResponse");
const { getHealthStatus } = require("../services/healthService");

function getHealth(req, res) {
  sendSuccess(res, 200, "Backend server is healthy.", getHealthStatus());
}

module.exports = {
  getHealth,
};
