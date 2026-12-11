const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const scheduleController = require("../controllers/scheduleController");

const router = express.Router();

router.use(authenticate);
router.use(authorizeRoles("coordinator"));

router.get("/", scheduleController.listSchedules);
router.get("/pending", scheduleController.listPendingSchedules);
router.get("/search", scheduleController.searchSchedules);
router.post("/check-conflicts", scheduleController.checkScheduleConflicts);
router.get("/:id", scheduleController.getSchedule);
router.post("/", scheduleController.createSchedule);
router.put("/:id", scheduleController.updateSchedule);
router.patch("/:id/move", scheduleController.moveSchedule);
router.patch("/:id/cancel", scheduleController.cancelSchedule);
router.patch("/:id/publish", scheduleController.publishSchedule);

module.exports = router;
