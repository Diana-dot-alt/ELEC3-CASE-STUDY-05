const scheduleService = require("../services/scheduleService");
const { sendSuccess } = require("../utils/apiResponse");

function listSchedules(req, res, next) {
  try {
    const schedules = scheduleService.listSchedules(req.query);
    sendSuccess(res, 200, "Defense schedules retrieved successfully.", schedules);
  } catch (error) {
    next(error);
  }
}

function getSchedule(req, res, next) {
  const id = scheduleService.parsePositiveInteger(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Schedule ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    sendSuccess(res, 200, "Defense schedule retrieved successfully.",
      scheduleService.getScheduleById(id));
  } catch (error) {
    next(error);
  }
}

function createSchedule(req, res, next) {
  try {
    const schedule = scheduleService.createSchedule(req.body);
    sendSuccess(res, 201, "Defense schedule created successfully.", schedule);
  } catch (error) {
    next(error);
  }
}

function checkScheduleConflicts(req, res, next) {
  try {
    const schedule = scheduleService.checkScheduleConflicts(req.body);
    sendSuccess(res, 200, "No scheduling conflicts detected.", {
      valid: true,
      schedule,
    });
  } catch (error) {
    next(error);
  }
}

function updateSchedule(req, res, next) {
  const id = scheduleService.parsePositiveInteger(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Schedule ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    const schedule = scheduleService.updateSchedule(id, req.body);
    sendSuccess(res, 200, "Defense schedule updated successfully.", schedule);
  } catch (error) {
    next(error);
  }
}

function cancelSchedule(req, res, next) {
  const id = scheduleService.parsePositiveInteger(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Schedule ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    const schedule = scheduleService.cancelSchedule(id);
    sendSuccess(res, 200, "Defense schedule cancelled successfully.", schedule);
  } catch (error) {
    next(error);
  }
}

function listPendingSchedules(req, res, next) {
  try {
    const schedules = scheduleService.listPendingSchedules();
    sendSuccess(res, 200, "Pending draft schedules retrieved successfully.", schedules);
  } catch (error) {
    next(error);
  }
}

function publishSchedule(req, res, next) {
  const id = scheduleService.parsePositiveInteger(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Schedule ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    const schedule = scheduleService.publishSchedule(id);
    sendSuccess(res, 200, "Defense schedule published successfully.", schedule);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listSchedules,
  getSchedule,
  createSchedule,
  checkScheduleConflicts,
  updateSchedule,
  cancelSchedule,
  listPendingSchedules,
  publishSchedule,
};
