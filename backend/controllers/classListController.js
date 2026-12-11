const classListService = require("../services/classListService");
const { sendSuccess } = require("../utils/apiResponse");
const AppError = require("../utils/AppError");

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function listStudents(req, res, next) {
  try {
    const students = await classListService.listStudents(req.query);
    sendSuccess(res, 200, "Class list retrieved successfully.", students);
  } catch (error) {
    next(error);
  }
}

async function getStudent(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) throw new AppError("Student ID must be a positive integer.", 400);
    const student = await classListService.getStudentById(id);
    sendSuccess(res, 200, "Student retrieved successfully.", student);
  } catch (error) {
    next(error);
  }
}

async function createStudent(req, res, next) {
  try {
    const student = await classListService.createStudent(req.body);
    sendSuccess(res, 201, "Student added to class list successfully.", student);
  } catch (error) {
    next(error);
  }
}

async function updateStudent(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) throw new AppError("Student ID must be a positive integer.", 400);
    const student = await classListService.updateStudent(id, req.body);
    sendSuccess(res, 200, "Student updated successfully.", student);
  } catch (error) {
    next(error);
  }
}

async function deleteStudent(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) throw new AppError("Student ID must be a positive integer.", 400);
    const student = await classListService.deleteStudent(id);
    sendSuccess(res, 200, "Student deleted successfully.", student);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listStudents,
  getStudent,
  createStudent,
  updateStudent,
  deleteStudent,
};
