const panelistService = require("../services/panelistService");
const { sendSuccess } = require("../utils/apiResponse");

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function listPanelists(req, res) {
  const panelists = panelistService.listPanelists(req.query);
  sendSuccess(res, 200, "Panelists retrieved successfully.", panelists);
}

function getPanelist(req, res, next) {
  const id = parseId(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Panelist ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    sendSuccess(res, 200, "Panelist retrieved successfully.", panelistService.getPanelistById(id));
  } catch (error) {
    next(error);
  }
}

function createPanelist(req, res, next) {
  try {
    const panelist = panelistService.createPanelist(req.body);
    sendSuccess(res, 201, "Panelist created successfully.", panelist);
  } catch (error) {
    next(error);
  }
}

function updatePanelist(req, res, next) {
  const id = parseId(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Panelist ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    const panelist = panelistService.updatePanelist(id, req.body);
    sendSuccess(res, 200, "Panelist updated successfully.", panelist);
  } catch (error) {
    next(error);
  }
}

function deactivatePanelist(req, res, next) {
  const id = parseId(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Panelist ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    const panelist = panelistService.deactivatePanelist(id);
    sendSuccess(res, 200, "Panelist deactivated successfully.", panelist);
  } catch (error) {
    next(error);
  }
}

function getPanelistSchedule(req, res, next) {
  const id = parseId(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Panelist ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    const schedule = panelistService.getPublishedPanelistSchedule(req.user, id);
    sendSuccess(res, 200, "Panelist published schedule retrieved successfully.", schedule);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listPanelists,
  getPanelist,
  createPanelist,
  updatePanelist,
  deactivatePanelist,
  getPanelistSchedule,
};
