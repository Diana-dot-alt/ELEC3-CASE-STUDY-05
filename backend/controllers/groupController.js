const groupService = require("../services/groupService");
const { sendSuccess } = require("../utils/apiResponse");

function listGroups(req, res, next) {
  try {
    const groups = groupService.listGroups(req.query);
    sendSuccess(res, 200, "Student groups retrieved successfully.", groups);
  } catch (error) {
    next(error);
  }
}

function getGroup(req, res, next) {
  const id = groupService.parsePositiveInteger(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Student group ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    const group = groupService.getGroupById(id);
    sendSuccess(res, 200, "Student group retrieved successfully.", group);
  } catch (error) {
    next(error);
  }
}

function createGroup(req, res, next) {
  try {
    const group = groupService.createGroup(req.body);
    sendSuccess(res, 201, "Student group created successfully.", group);
  } catch (error) {
    next(error);
  }
}

function updateGroup(req, res, next) {
  const id = groupService.parsePositiveInteger(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Student group ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    const group = groupService.updateGroup(id, req.body);
    sendSuccess(res, 200, "Student group updated successfully.", group);
  } catch (error) {
    next(error);
  }
}

function deleteGroup(req, res, next) {
  const id = groupService.parsePositiveInteger(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Student group ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    const group = groupService.deleteGroup(id);
    sendSuccess(res, 200, "Student group deleted successfully.", group);
  } catch (error) {
    next(error);
  }
}

function getGroupSchedule(req, res, next) {
  const id = groupService.parsePositiveInteger(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Student group ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    const schedule = groupService.getPublishedGroupSchedule(req.user, id);
    sendSuccess(res, 200, "Student group published schedule retrieved successfully.", schedule);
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
