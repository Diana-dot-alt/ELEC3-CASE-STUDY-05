const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const panelistController = require("../controllers/panelistController");

const router = express.Router();

router.use(authenticate);

router.get("/:id/schedule", panelistController.getPanelistSchedule);
router.use(authorizeRoles("coordinator"));
router.get("/", panelistController.listPanelists);
router.get("/:id", panelistController.getPanelist);
router.post("/", panelistController.createPanelist);
router.put("/:id", panelistController.updatePanelist);
router.patch("/:id/deactivate", panelistController.deactivatePanelist);
router.delete("/:id", panelistController.deletePanelist);

module.exports = router;
