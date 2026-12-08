const roomService = require("../services/roomService");
const { sendSuccess } = require("../utils/apiResponse");

function listRooms(req, res, next) {
  try {
    sendSuccess(
      res,
      200,
      "Rooms retrieved successfully.",
      roomService.listRooms(req.query)
    );
  } catch (error) {
    next(error);
  }
}

function getRoom(req, res, next) {
  const id = roomService.parsePositiveInteger(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Room ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    sendSuccess(res, 200, "Room retrieved successfully.", roomService.getRoomById(id));
  } catch (error) {
    next(error);
  }
}

function createRoom(req, res, next) {
  try {
    const room = roomService.createRoom(req.body);
    sendSuccess(res, 201, "Room created successfully.", room);
  } catch (error) {
    next(error);
  }
}

function updateRoom(req, res, next) {
  const id = roomService.parsePositiveInteger(req.params.id);

  if (!id) {
    next({ statusCode: 400, message: "Room ID must be a positive integer.", errors: [] });
    return;
  }

  try {
    const room = roomService.updateRoom(id, req.body);
    sendSuccess(res, 200, "Room updated successfully.", room);
  } catch (error) {
    next(error);
  }
}

function updateRoomStatus(req, res, next) {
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
    const room = roomService.updateRoomStatus(id, req.body.status);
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
