const express = require("express");
const authenticate = require("../middleware/authenticate");
const availabilityController = require("../controllers/availabilityController");

const router = express.Router();

router.use(authenticate);

router.get("/", availabilityController.listAvailability);
router.get("/:id", availabilityController.getAvailability);
router.post("/", availabilityController.createAvailability);
router.put("/:id", availabilityController.updateAvailability);
router.delete("/:id", availabilityController.deleteAvailability);

module.exports = router;
