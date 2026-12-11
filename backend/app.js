require("dotenv").config();

const express = require("express");
const path = require("path");
const cors = require("./config/cors");
const healthRoutes = require("./routes/healthRoutes");
const authRoutes = require("./routes/authRoutes");
const panelistRoutes = require("./routes/panelistRoutes");
const availabilityRoutes = require("./routes/availabilityRoutes");
const groupRoutes = require("./routes/groupRoutes");
const roomRoutes = require("./routes/roomRoutes");
const scheduleRoutes = require("./routes/scheduleRoutes");
const classListRoutes = require("./routes/classListRoutes");
const emailRoutes = require("./routes/emailRoutes");
const notFoundHandler = require("./middleware/notFoundHandler");
const errorHandler = require("./middleware/errorHandler");

const app = express();

app.use(cors);
app.use(express.json());

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/panelists", panelistRoutes);
app.use("/api/availability", availabilityRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api/schedules", scheduleRoutes);
app.use("/api/class-list", classListRoutes);
app.use("/api", emailRoutes);

app.use(express.static(path.join(__dirname, "../frontend")));
app.get("/", (request, response) => {
  response.sendFile(path.join(__dirname, "../frontend/login.html"));
});

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
