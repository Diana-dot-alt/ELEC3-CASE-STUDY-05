const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const availabilityController = require("../controllers/availabilityController");

const router = express.Router();

router.use(authenticate);

router.get("/", availabilityController.listAvailability);
router.get("/:id", availabilityController.getAvailability);
router.post(
  "/",
  authorizeRoles("panelist"),
  availabilityController.createAvailability
);
router.put(
  "/:id",
  authorizeRoles("panelist"),
  availabilityController.updateAvailability
);
router.delete(
  "/:id",
  authorizeRoles("panelist"),
  availabilityController.deleteAvailability
);

module.exports = router;
