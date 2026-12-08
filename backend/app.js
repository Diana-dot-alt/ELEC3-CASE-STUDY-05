require("dotenv").config();

const express = require("express");
const cors = require("./config/cors");
const healthRoutes = require("./routes/healthRoutes");
const authRoutes = require("./routes/authRoutes");
const panelistRoutes = require("./routes/panelistRoutes");
const availabilityRoutes = require("./routes/availabilityRoutes");
const groupRoutes = require("./routes/groupRoutes");
const roomRoutes = require("./routes/roomRoutes");
const scheduleRoutes = require("./routes/scheduleRoutes");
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

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
