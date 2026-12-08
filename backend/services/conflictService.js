const collections = require("../data/collections");
const AppError = require("../utils/AppError");

function hasTimeOverlap(firstStart, firstEnd, secondStart, secondEnd) {
  return firstStart < secondEnd && firstEnd > secondStart;
}

function getPanelistName(panelistId) {
  const panelist = collections.panelists.find((item) => item.id === panelistId);
  return panelist ? panelist.name : `Panelist ${panelistId}`;
}

function getRoomName(roomId) {
  const room = collections.rooms.find((item) => item.id === roomId);
  return room ? room.name : `Room ${roomId}`;
}

function getGroupName(groupId) {
  const group = collections.studentGroups.find((item) => item.id === groupId);
  return group ? group.groupName : `Student group ${groupId}`;
}

function detectScheduleConflicts(proposed, excludeScheduleId = null) {
  const conflicts = [];
  const { defenseDate, startTime, endTime, panelistIds, roomId, studentGroupId } =
    proposed;

  panelistIds.forEach((panelistId) => {
    const panelistAvailable = collections.availabilities.some((availability) =>
      availability.panelistId === panelistId &&
      availability.date === defenseDate &&
      availability.startTime <= startTime &&
      availability.endTime >= endTime
    );

    if (!panelistAvailable) {
      conflicts.push(
        `${getPanelistName(panelistId)} is not available for the entire defense session.`
      );
    }
  });

  const existingSchedules = collections.schedules.filter((schedule) =>
    schedule.id !== excludeScheduleId &&
    schedule.status !== "cancelled" &&
    schedule.defenseDate === defenseDate &&
    hasTimeOverlap(startTime, endTime, schedule.startTime, schedule.endTime)
  );

  panelistIds.forEach((panelistId) => {
    const conflictingSchedule = existingSchedules.find((schedule) =>
      schedule.panelistIds.includes(panelistId)
    );

    if (conflictingSchedule) {
      conflicts.push(
        `${getPanelistName(panelistId)} already has another defense at ` +
        `${conflictingSchedule.startTime}-${conflictingSchedule.endTime}.`
      );
    }
  });

  const roomConflict = existingSchedules.find((schedule) =>
    schedule.roomId === roomId
  );

  if (roomConflict) {
    conflicts.push(
      `${getRoomName(roomId)} is already booked for another defense at ` +
      `${roomConflict.startTime}-${roomConflict.endTime}.`
    );
  }

  const groupConflict = existingSchedules.find((schedule) =>
    schedule.studentGroupId === studentGroupId
  );

  if (groupConflict) {
    conflicts.push(
      `${getGroupName(studentGroupId)} already has a defense at ` +
      `${groupConflict.startTime}-${groupConflict.endTime}.`
    );
  }

  return conflicts;
}

function validateScheduleConflicts(proposed, excludeScheduleId = null) {
  if (proposed.endTime <= proposed.startTime) {
    throw new AppError(
      "Invalid defense schedule time.",
      400,
      ["endTime must be later than startTime"]
    );
  }

  const conflicts = detectScheduleConflicts(proposed, excludeScheduleId);

  if (conflicts.length > 0) {
    throw new AppError("Scheduling conflict detected.", 409, conflicts);
  }

  return true;
}

module.exports = {
  hasTimeOverlap,
  detectScheduleConflicts,
  validateScheduleConflicts,
};
