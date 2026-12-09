const roomService = require("../services/roomService");
const { sendSuccess } = require("../utils/apiResponse");

async function listRooms(req, res, next) {
  try {
    sendSuccess(
      res,
      200,
      "Rooms retrieved successfully.",
      await roomService.listRooms(req.query)
    );
  } catch (error) {
    next(error);
  }
}

async function getRoom(req, res, next) {
  const id = roomService.parsePositiveInteger(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Room ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    sendSuccess(res, 200, "Room retrieved successfully.", await roomService.getRoomById(id));
  } catch (error) {
    next(error);
  }
}

async function createRoom(req, res, next) {
  try {
    const room = await roomService.createRoom(req.body);
    sendSuccess(res, 201, "Room created successfully.", room);
  } catch (error) {
    next(error);
  }
}

async function updateRoom(req, res, next) {
  const id = roomService.parsePositiveInteger(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Room ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    const room = await roomService.updateRoom(id, req.body);
    sendSuccess(res, 200, "Room updated successfully.", room);
  } catch (error) {
    next(error);
  }
}

async function updateRoomStatus(req, res, next) {
  const id = roomService.parsePositiveInteger(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Room ID must be a positive integer.", errors: [] });
    return;
  }

  if (!req.body || typeof req.body.status !== "string") {
    next({
      statusCode: 400,
      message: "Invalid room status.",
      errors: ["status is required"],
    });
    return;
  }

  try {
    const room = await roomService.updateRoomStatus(id, req.body.status);
    sendSuccess(res, 200, "Room status updated successfully.", room);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listRooms,
  getRoom,
  createRoom,
  updateRoom,
  updateRoomStatus,
};
