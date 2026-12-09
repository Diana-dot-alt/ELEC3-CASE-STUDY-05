
const { sendSuccess } = require("../utils/apiResponse");
const AppError = require("../utils/AppError");
const availabilityService = require("../services/availabilityService");

async function listAvailability(req, res, next) {
  try {
    const records = await availabilityService.listAvailability(
      req.user,
      req.query
    );

    sendSuccess(
      res,
      200,
      "Availability records retrieved successfully.",
      records
    );
  } catch (error) {
    next(error);
  }
}

async function getAvailability(req, res, next) {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError("Invalid availability ID.", 400);
    }

    const record = await availabilityService.getAvailability(
      req.user,
      id
    );

    sendSuccess(
      res,
      200,
      "Availability record retrieved successfully.",
      record
    );
  } catch (error) {
    next(error);
  }
}

async function createAvailability(req, res, next) {
  try {
    const record = await availabilityService.createAvailability(
      req.user,
      req.body
    );

    sendSuccess(
      res,
      201,
      "Availability submitted successfully.",
      record
    );
  } catch (error) {
    next(error);
  }
}

async function updateAvailability(req, res, next) {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError("Invalid availability ID.", 400);
    }

    const record = await availabilityService.updateAvailability(
      req.user,
      id,
      req.body
    );

    sendSuccess(
      res,
      200,
      "Availability updated successfully.",
      record
    );
  } catch (error) {
    next(error);
  }
}

async function deleteAvailability(req, res, next) {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError("Invalid availability ID.", 400);
    }

    await availabilityService.deleteAvailability(req.user, id);

    sendSuccess(
      res,
      200,
      "Availability deleted successfully.",
      { id }
    );
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listAvailability,
  getAvailability,
  createAvailability,
  updateAvailability,
  deleteAvailability
};
