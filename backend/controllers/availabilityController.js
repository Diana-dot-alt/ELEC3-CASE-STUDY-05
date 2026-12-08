const availabilityService = require("../services/availabilityService");
const { sendSuccess } = require("../utils/apiResponse");

function listAvailability(req, res, next) {
  try {
    const availability = availabilityService.listAvailability(req.user, req.query);
    sendSuccess(res, 200, "Availability records retrieved successfully.", availability);
  } catch (error) {
    next(error);
  }
}

function getAvailability(req, res, next) {
  const id = availabilityService.parsePositiveInteger(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Availability ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    const availability = availabilityService.getAvailability(req.user, id);
    sendSuccess(res, 200, "Availability record retrieved successfully.", availability);
  } catch (error) {
    next(error);
  }
}

function createAvailability(req, res, next) {
  try {
    const availability = availabilityService.createAvailability(req.user, req.body);
    sendSuccess(res, 201, "Availability record created successfully.", availability);
  } catch (error) {
    next(error);
  }
}

function updateAvailability(req, res, next) {
  const id = availabilityService.parsePositiveInteger(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Availability ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    const availability = availabilityService.updateAvailability(req.user, id, req.body);
    sendSuccess(res, 200, "Availability record updated successfully.", availability);
  } catch (error) {
    next(error);
  }
}

function deleteAvailability(req, res, next) {
  const id = availabilityService.parsePositiveInteger(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Availability ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    const availability = availabilityService.deleteAvailability(req.user, id);
    sendSuccess(res, 200, "Availability record deleted successfully.", availability);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listAvailability,
  getAvailability,
  createAvailability,
  updateAvailability,
  deleteAvailability,
};
