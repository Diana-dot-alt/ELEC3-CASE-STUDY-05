
const scheduleService = require("../services/scheduleService");
const { sendSuccess } = require("../utils/apiResponse");
const AppError = require("../utils/AppError");

// ==========================================
// 1. LIST ALL SCHEDULES
// ==========================================

async function listSchedules(req, res, next) {
  try {
    const schedules = await scheduleService.listSchedules(req.query);

    sendSuccess(
      res,
      200,
      "Defense schedules retrieved successfully.",
      schedules
    );
  } catch (error) {
    next(error);
  }

}

async function searchSchedules(req, res, next) {
  try {
    const schedules = await scheduleService.searchSchedules(req.query.q);
    sendSuccess(res, 200, "Defense schedules searched successfully.", schedules);
  } catch (error) {
    next(error);
  }
}

// ==========================================
// 2. GET SINGLE SCHEDULE
// ==========================================

async function getSchedule(req, res, next) {
  try {
    const id = scheduleService.parsePositiveInteger(req.params.id);

    if (!id) {
      throw new AppError(
        "Schedule ID must be a positive integer.",
        400
      );
    }

    const schedule = await scheduleService.getScheduleById(id);

    sendSuccess(
      res,
      200,
      "Defense schedule retrieved successfully.",
      schedule
    );
  } catch (error) {
    next(error);
  }
}

// ==========================================
// 3. CREATE SCHEDULE
// ==========================================

async function createSchedule(req, res, next) {
  try {
  const schedule = await scheduleService.createSchedule(
  req.body,
  req.user.id
);

    sendSuccess(
      res,
      201,
      "Defense schedule created successfully.",
      schedule
    );
  } catch (error) {
    next(error);
  }
}

// ==========================================
// 4. CHECK SCHEDULE CONFLICTS
// ==========================================

async function checkScheduleConflicts(req, res, next) {
  try {
    const schedule = await scheduleService.checkScheduleConflicts(
      req.body
    );

    sendSuccess(
      res,
      200,
      "No scheduling conflicts detected.",
      {
        valid: true,
        schedule
      }
    );
  } catch (error) {
    next(error);
  }
}

// ==========================================
// 5. UPDATE SCHEDULE
// ==========================================

async function updateSchedule(req, res, next) {
  try {
    const id = scheduleService.parsePositiveInteger(req.params.id);

    if (!id) {
      throw new AppError(
        "Schedule ID must be a positive integer.",
        400
      );
    }

    const schedule = await scheduleService.updateSchedule(
      id,
      req.body
    );

    sendSuccess(
      res,
      200,
      "Defense schedule updated successfully.",
      schedule
    );
  } catch (error) {
    next(error);
  }
}

// ==========================================
// 6. CANCEL SCHEDULE
// ==========================================

async function cancelSchedule(req, res, next) {
  try {
    const id = scheduleService.parsePositiveInteger(req.params.id);

    if (!id) {
      throw new AppError(
        "Schedule ID must be a positive integer.",
        400
      );
    }

    const schedule = await scheduleService.cancelSchedule(id);

    sendSuccess(
      res,
      200,
      "Defense schedule cancelled successfully.",
      schedule
    );
  } catch (error) {
    next(error);
  }

}

async function moveSchedule(req, res, next) {
  try {
    const id = scheduleService.parsePositiveInteger(req.params.id);
    if (!id) {
      throw new AppError("Schedule ID must be a positive integer.", 400);
    }

    const schedule = await scheduleService.moveSchedule(id, req.body);
    sendSuccess(res, 200, "Defense schedule moved successfully.", schedule);
  } catch (error) {
    next(error);
  }
}

// ==========================================
// 7. LIST PENDING SCHEDULES
// ==========================================

async function listPendingSchedules(req, res, next) {
  try {
    const schedules = await scheduleService.listPendingSchedules();

    sendSuccess(
      res,
      200,
      "Pending draft schedules retrieved successfully.",
      schedules
    );
  } catch (error) {
    next(error);
  }
}

// ==========================================
// 8. PUBLISH SCHEDULE
// ==========================================

async function publishSchedule(req, res, next) {
  try {
    const id = scheduleService.parsePositiveInteger(req.params.id);

    if (!id) {
      throw new AppError(
        "Schedule ID must be a positive integer.",
        400
      );
    }

    const schedule = await scheduleService.publishSchedule(id);

    sendSuccess(
      res,
      200,
      "Defense schedule published successfully.",
      schedule
    );
  } catch (error) {
    next(error);
  }
}

// ==========================================
// 9. EXPORT CONTROLLER FUNCTIONS
// ==========================================

module.exports = {
  listSchedules,
  searchSchedules,
  getSchedule,
  createSchedule,
  checkScheduleConflicts,
  updateSchedule,
  moveSchedule,
  cancelSchedule,
  listPendingSchedules,
  publishSchedule
};
