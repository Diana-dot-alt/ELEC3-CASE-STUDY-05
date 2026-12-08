const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const {
  loginUser,
  getCurrentUser,
  logoutUser,
  testCoordinatorAccess,
} = require("../controllers/authController");

const router = express.Router();

router.post("/login", loginUser);
router.post("/logout", authenticate, logoutUser);
router.get("/me", authenticate, getCurrentUser);
router.get("/coordinator-test", authenticate, authorizeRoles("coordinator"), testCoordinatorAccess);

module.exports = router;
