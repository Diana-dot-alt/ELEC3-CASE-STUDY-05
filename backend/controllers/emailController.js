const emailService = require("../services/emailService");
const { sendSuccess } = require("../utils/apiResponse");
const AppError = require("../utils/AppError");

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function getAuthorizationUrl(req, res, next) {
  try {
    sendSuccess(res, 200, "Google authorization URL created.", {
      url: emailService.getAuthorizationUrl(),
    });
  } catch (error) {
    next(error);
  }
}

async function oauthCallback(req, res, next) {
  try {
    if (!req.query.code) {
      throw new AppError("Google authorization code is required.", 400);
    }
    const tokens = await emailService.exchangeAuthorizationCode(req.query.code);
    res.send(
      `<p>Google authorization succeeded.</p><p>Add this refresh token to your server environment as <strong>GOOGLE_REFRESH_TOKEN</strong>.</p><code>${tokens.refresh_token}</code>`
    );
  } catch (error) {
    next(error);
  }
}

async function sendInvitations(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) throw new AppError("Schedule ID must be a positive integer.", 400);
    const result = await emailService.sendInvitations(id);
    sendSuccess(res, 200, "Invitation operation completed.", result);
  } catch (error) {
    next(error);
  }
}

async function getEmailLogs(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) throw new AppError("Schedule ID must be a positive integer.", 400);
    const logs = await emailService.getEmailLogs(id);
    sendSuccess(res, 200, "Schedule email logs retrieved successfully.", logs);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAuthorizationUrl,
  oauthCallback,
  sendInvitations,
  getEmailLogs,
};
