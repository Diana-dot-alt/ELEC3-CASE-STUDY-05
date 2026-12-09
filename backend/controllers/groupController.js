
const groupService = require("../services/groupService");
const { sendSuccess } = require("../utils/apiResponse");
const AppError = require("../utils/AppError");

async function listGroups(req, res, next) {
  try {
    const groups = await groupService.listGroups(req.query);
    sendSuccess(res, 200, "Student groups retrieved successfully.", groups);
  } catch (error) {
    next(error);
  }
}

async function getGroup(req, res, next) {
  try {
    const id = groupService.parsePositiveInteger(req.params.id);

    if (!id) {
      throw new AppError("Student group ID must be a positive integer.", 400);
    }

    const group = await groupService.getGroupById(id);
    sendSuccess(res, 200, "Student group retrieved successfully.", group);
  } catch (error) {
    next(error);
  }
}

async function createGroup(req, res, next) {
  try {
    const group = await groupService.createGroup(req.body);
    sendSuccess(res, 201, "Student group created successfully.", group);
  } catch (error) {
    next(error);
  }
}

async function updateGroup(req, res, next) {
  try {
    const id = groupService.parsePositiveInteger(req.params.id);

    if (!id) {
      throw new AppError("Student group ID must be a positive integer.", 400);
    }

    const group = await groupService.updateGroup(id, req.body);
    sendSuccess(res, 200, "Student group updated successfully.", group);
  } catch (error) {
    next(error);
  }
}

async function deleteGroup(req, res, next) {
  try {
    const id = groupService.parsePositiveInteger(req.params.id);

    if (!id) {
      throw new AppError("Student group ID must be a positive integer.", 400);
    }

    const group = await groupService.deleteGroup(id);
    sendSuccess(res, 200, "Student group deleted successfully.", group);
  } catch (error) {
    next(error);
  }
}

async function getGroupSchedule(req, res, next) {
  try {
    const id = groupService.parsePositiveInteger(req.params.id);

    if (!id) {
      throw new AppError("Student group ID must be a positive integer.", 400);
    }

    const schedule = await groupService.getPublishedGroupSchedule(req.user, id);

    sendSuccess(
      res,
      200,
      "Student group published schedule retrieved successfully.",
      schedule
    );
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listGroups,
  getGroup,
  createGroup,
  updateGroup,
  deleteGroup,
  getGroupSchedule,
};
