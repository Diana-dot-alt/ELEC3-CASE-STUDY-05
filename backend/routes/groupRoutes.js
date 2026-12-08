const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const groupController = require("../controllers/groupController");

const router = express.Router();

router.use(authenticate);

router.get("/:id/schedule", groupController.getGroupSchedule);
router.use(authorizeRoles("coordinator"));
router.get("/", groupController.listGroups);
router.get("/:id", groupController.getGroup);
router.post("/", groupController.createGroup);
router.put("/:id", groupController.updateGroup);
router.delete("/:id", groupController.deleteGroup);

module.exports = router;
