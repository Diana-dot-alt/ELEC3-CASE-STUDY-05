function validateRequiredFields(body, requiredFields) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return requiredFields.map((field) => `${field} is required`);
  }

  return requiredFields
    .filter((field) => body[field] === undefined || body[field] === null ||
      (typeof body[field] === "string" && body[field].trim() === "") ||
      (Array.isArray(body[field]) && body[field].length === 0))
    .map((field) => `${field} is required`);
}

function validateEmail(email) {
  if (typeof email !== "string") {
    return false;
  }

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function validatePositiveNumber(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

module.exports = {
  validateRequiredFields,
  validateEmail,
  validatePositiveNumber,
};
