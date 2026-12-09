require("dotenv").config();

const app = require("./app");
const { initializeDatabase } = require("./config/database");

const PORT = process.env.PORT || 3000;

async function start() {
  await initializeDatabase();

  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/api/health`);
  });
}

start().catch((error) => {
  console.error("Unable to start the application:", error.message);
  process.exit(1);
});
