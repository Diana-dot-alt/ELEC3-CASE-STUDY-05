const collections = require("../data/collections");
const AppError = require("../utils/AppError");

function getNextId(records) {
  if (records.length === 0) {
    return 1;
  }

  return Math.max(...records.map((record) => record.id)) + 1;
}

function findPanelistById(id) {
  const panelist = collections.panelists.find((record) => record.id === id);

  if (!panelist) {
    throw new AppError("Panelist not found.", 404);
  }

  return panelist;
}

function listPanelists(query) {
  const search = (query.search || "").trim().toLowerCase();
  const status = (query.status || "").trim().toLowerCase();
  const department = (query.department || "").trim().toLowerCase();

  return collections.panelists
    .filter((panelist) => {
      const matchesSearch = !search ||
        panelist.name.toLowerCase().includes(search) ||
        panelist.email.toLowerCase().includes(search) ||
        panelist.department.toLowerCase().includes(search) ||
        (panelist.specialization || "").toLowerCase().includes(search);

      const matchesStatus = !status ||
        panelist.status.toLowerCase() === status;

      const matchesDepartment = !department ||
        panelist.department.toLowerCase().includes(department);

      return matchesSearch && matchesStatus && matchesDepartment;
    })
    .sort((first, second) => first.name.localeCompare(second.name));
}

function validatePanelistInput(body, { required = true, existingId = null } = {}) {
  const errors = [];

  if (required) {
    if (!body.name || typeof body.name !== "string" || body.name.trim() === "") {
      errors.push("name is required");
    }

    if (!body.email || typeof body.email !== "string" || body.email.trim() === "") {
      errors.push("email is required");
    }

    if (!body.department || typeof body.department !== "string" || body.department.trim() === "") {
      errors.push("department is required");
    }
  }

  if (body.name !== undefined && (typeof body.name !== "string" || body.name.trim() === "")) {
    errors.push("name must be a non-empty string");
  }

  if (body.email !== undefined) {
    if (typeof body.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
      errors.push("email must be a valid email address");
    } else {
      const normalizedEmail = body.email.trim().toLowerCase();
      const duplicate = collections.panelists.find(
        (panelist) =>
          panelist.id !== existingId &&
          panelist.email.toLowerCase() === normalizedEmail
      );

      if (duplicate) {
        errors.push("email address is already assigned to another panelist");
      }
    }
  }

  if (body.department !== undefined &&
      (typeof body.department !== "string" || body.department.trim() === "")) {
    errors.push("department must be a non-empty string");
  }

  if (body.specialization !== undefined &&
      (typeof body.specialization !== "string" || body.specialization.trim() === "")) {
    errors.push("specialization must be a non-empty string");
  }

  if (body.status !== undefined && !["active", "inactive"].includes(body.status)) {
    errors.push("status must be either active or inactive");
  }

  if (errors.length > 0) {
    throw new AppError("Invalid panelist information.", 400, errors);
  }
}

function createPanelist(body) {
  validatePanelistInput(body);

  const timestamp = new Date().toISOString();
  const panelist = {
    id: getNextId(collections.panelists),
    name: body.name.trim(),
    email: body.email.trim().toLowerCase(),
    department: body.department.trim(),
    specialization: body.specialization?.trim() || "",
    status: body.status || "active",
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  collections.panelists.push(panelist);
  return panelist;
}

function getPanelistById(id) {
  return findPanelistById(id);
}

function updatePanelist(id, body) {
  const panelist = findPanelistById(id);
  validatePanelistInput(body, { required: true, existingId: id });

  panelist.name = body.name.trim();
  panelist.email = body.email.trim().toLowerCase();
  panelist.department = body.department.trim();
  panelist.specialization = body.specialization?.trim() || "";
  panelist.status = body.status || panelist.status;
  panelist.updatedAt = new Date().toISOString();

  return panelist;
}

function deactivatePanelist(id) {
  const panelist = findPanelistById(id);
  panelist.status = "inactive";
  panelist.updatedAt = new Date().toISOString();
  return panelist;
}

function getPublishedPanelistSchedule(user, panelistId) {
  if (user.role === "panelist" && user.panelistId !== panelistId) {
    throw new AppError("You can only access your own personal schedule.", 403);
  }

  if (!["coordinator", "panelist"].includes(user.role)) {
    throw new AppError("You do not have permission to access personal schedules.", 403);
  }

  findPanelistById(panelistId);

  return collections.schedules
    .filter((schedule) =>
      schedule.status === "published" &&
      schedule.panelistIds.includes(panelistId)
    )
    .sort((first, second) =>
      `${first.defenseDate} ${first.startTime}`.localeCompare(
        `${second.defenseDate} ${second.startTime}`
      )
    )
    .map((schedule) => {
      const room = collections.rooms.find((item) => item.id === schedule.roomId);
      const group = collections.studentGroups.find(
        (item) => item.id === schedule.studentGroupId
      );
      const otherPanelists = collections.panelists
        .filter((panelist) =>
          schedule.panelistIds.includes(panelist.id) &&
          panelist.id !== panelistId
        )
        .map((panelist) => ({
          id: panelist.id,
          name: panelist.name,
          email: panelist.email,
          department: panelist.department,
        }));

      return {
        id: schedule.id,
        defenseDate: schedule.defenseDate,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        room: room
          ? { id: room.id, name: room.name, location: room.location }
          : null,
        studentGroup: group
          ? {
              id: group.id,
              groupName: group.groupName,
              representativeName: group.representativeName,
            }
          : null,
        projectTitle: schedule.projectTitle,
        otherAssignedPanelists: otherPanelists,
        status: schedule.status,
      };
    });
}

module.exports = {
  listPanelists,
  getPanelistById,
  createPanelist,
  updatePanelist,
  deactivatePanelist,
  getPublishedPanelistSchedule,
};
