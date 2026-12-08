const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const roomController = require("../controllers/roomController");

const router = express.Router();

router.use(authenticate);
router.use(authorizeRoles("coordinator"));

router.get("/", roomController.listRooms);
router.get("/:id", roomController.getRoom);
router.post("/", roomController.createRoom);
router.put("/:id", roomController.updateRoom);
router.patch("/:id/status", roomController.updateRoomStatus);

module.exports = router;
