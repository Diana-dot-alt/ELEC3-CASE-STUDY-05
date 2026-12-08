const bcrypt = require("bcryptjs");

const collections = {
  users: [
    {
      id: 1,
      name: "Defense Coordinator",
      email: "coordinator@capstone.local",
      passwordHash: bcrypt.hashSync("Coordinator123!", 10),
      role: "coordinator",
    },
    {
      id: 2,
      name: "Panelist Demo",
      email: "panelist@capstone.local",
      passwordHash: bcrypt.hashSync("Panelist123!", 10),
      role: "panelist",
      panelistId: 1,
    },
    {
      id: 3,
      name: "Student Group Demo",
      email: "student@capstone.local",
      passwordHash: bcrypt.hashSync("Student123!", 10),
      role: "student",
      studentGroupId: 1,
    },
  ],
  panelists: [
    {
      id: 1,
      name: "Panelist Demo",
      email: "panelist@capstone.local",
      department: "Computer Science",
      specialization: "Software Engineering",
      status: "active",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  availabilities: [],
  studentGroups: [
    {
      id: 1,
      groupName: "Team Alpha",
      projectTitle: "Smart Campus Defense Scheduler",
      representativeName: "Alex Santos",
      representativeEmail: "alex.santos@student.local",
      members: ["Alex Santos", "Maria Reyes", "John Cruz"],
      status: "active",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  rooms: [
    {
      id: 1,
      name: "Conference Room A",
      capacity: 20,
      location: "Engineering Building",
      status: "active",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  schedules: [],
};

module.exports = collections;
