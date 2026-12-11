
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const panelistService = require("../services/panelistService");
const { sendSuccess } = require("../utils/apiResponse");
const AppError = require("../utils/AppError");

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function listPanelists(req, res, next) {
  try {
    const panelists = await panelistService.listPanelists(req.query);
    sendSuccess(res, 200, "Panelists retrieved successfully.", panelists);
  } catch (error) {
    next(error);
  }
}

async function getPanelist(req, res, next) {
  try {
    const id = parseId(req.params.id);

    if (!id) {
      throw new AppError("Panelist ID must be a positive integer.", 400);
    }

    const panelist = await panelistService.getPanelistById(id);
    sendSuccess(res, 200, "Panelist retrieved successfully.", panelist);
  } catch (error) {
    next(error);
  }
}

async function createPanelist(req, res, next) {
  try {
    const { password, ...panelistData } = req.body;

    if (password !== undefined && (typeof password !== "string" || password.length < 8)) {
      throw new AppError("Password must be at least 8 characters.", 400);
    }

    const passwordHash = await bcrypt.hash(
      typeof password === "string"
        ? password
        : crypto.randomBytes(32).toString("hex"),
      10
    );

    const panelist = await panelistService.createPanelist({
      ...panelistData,
      passwordHash
    });

    sendSuccess(res, 201, "Panelist created successfully.", panelist);
  } catch (error) {
    next(error);
  }
}

async function updatePanelist(req, res, next) {
  try {
    const id = parseId(req.params.id);

    if (!id) {
      throw new AppError("Panelist ID must be a positive integer.", 400);
    }

    const panelist = await panelistService.updatePanelist(id, req.body);
    sendSuccess(res, 200, "Panelist updated successfully.", panelist);
  } catch (error) {
    next(error);
  }
}

async function deactivatePanelist(req, res, next) {
  try {
    const id = parseId(req.params.id);

    if (!id) {
      throw new AppError("Panelist ID must be a positive integer.", 400);
    }

    const panelist = await panelistService.deactivatePanelist(id);
    sendSuccess(res, 200, "Panelist deactivated successfully.", panelist);
  } catch (error) {
    next(error);
  }
}

async function deletePanelist(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      throw new AppError("Panelist ID must be a positive integer.", 400);
    }

    const panelist = await panelistService.deletePanelist(id);
    sendSuccess(res, 200, "Panelist deleted successfully.", panelist);
  } catch (error) {
    next(error);
  }
}

async function getPanelistSchedule(req, res, next) {
  try {
    const id = parseId(req.params.id);

    if (!id) {
      throw new AppError("Panelist ID must be a positive integer.", 400);
    }

    const schedule =
      await panelistService.getPublishedPanelistSchedule(req.user, id);

    sendSuccess(
      res,
      200,
      "Panelist published schedule retrieved successfully.",
      schedule
    );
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
  deletePanelist,
  getPanelistSchedule
};
