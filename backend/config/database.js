const fs = require("fs");
const path = require("path");
const pool = require("./db");

async function initializeDatabase() {
  const schema = fs.readFileSync(
    path.join(__dirname, "../database.sql"),
    "utf8"
  );

  await pool.query(schema);
}

module.exports = { initializeDatabase };
