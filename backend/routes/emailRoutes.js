const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const emailController = require("../controllers/emailController");

const router = express.Router();

router.get("/oauth/callback", emailController.oauthCallback);
router.use(authenticate);
router.use(authorizeRoles("coordinator"));
router.get("/oauth/authorize", emailController.getAuthorizationUrl);
router.post("/schedules/:id/send-invitations", emailController.sendInvitations);
router.get("/schedules/:id/email-logs", emailController.getEmailLogs);

module.exports = router;
