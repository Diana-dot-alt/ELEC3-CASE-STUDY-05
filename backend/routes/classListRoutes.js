const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const classListController = require("../controllers/classListController");

const router = express.Router();

router.use(authenticate);
router.use(authorizeRoles("coordinator"));
router.get("/", classListController.listStudents);
router.get("/:id", classListController.getStudent);
router.post("/", classListController.createStudent);
router.put("/:id", classListController.updateStudent);
router.delete("/:id", classListController.deleteStudent);

module.exports = router;
