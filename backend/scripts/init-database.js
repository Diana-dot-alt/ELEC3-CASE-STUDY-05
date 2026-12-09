require("dotenv").config();

const { initializeDatabase } = require("../config/database");
const pool = require("../config/db");

initializeDatabase()
  .then(() => {
    console.log("Database schema initialized.");
  })
  .catch((error) => {
    console.error("Database initialization failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
