const mockAvailability = [
  { panelist: "Dr. Maria Santos", date: "2026-12-15", start: "08:00", end: "12:00", status: "Available" },
  { panelist: "Engr. John Reyes", date: "2026-12-15", start: "09:00", end: "17:00", status: "Available" },
  { panelist: "Prof. Ana Mendoza", date: "2026-12-15", start: "10:00", end: "12:00", status: "Unavailable" }
];

const mockSchedules = [
  { id: 1, group: "GreenTech", date: "2026-12-15", start: "09:00", end: "10:00", room: "Room 301", panelists: ["Dr. Maria Santos", "Engr. John Reyes"], status: "Draft" },
  { id: 2, group: "CodeCrafters", date: "2026-12-15", start: "11:30", end: "12:30", room: "Room 302", panelists: ["Prof. Ana Mendoza"], status: "Draft" },
  { id: 3, group: "HealthWise", date: "2026-12-15", start: "13:00", end: "14:00", room: "Room 301", panelists: ["Dr. Carlo Dela Cruz"], status: "Published" }
];

const panelists = ["Dr. Maria Santos", "Engr. John Reyes", "Prof. Ana Mendoza", "Dr. Carlo Dela Cruz"];
const rooms = ["Room 301", "Room 302", "Engineering Lab"];
const groups = ["GreenTech", "CodeCrafters", "HealthWise", "SafeCampus"];

const panelistInput = document.getElementById("conflictPanelists");
const groupInput = document.getElementById("conflictGroup");
const roomInput = document.getElementById("conflictRoom");
const dateInput = document.getElementById("conflictDate");
const startInput = document.getElementById("conflictStart");
const endInput = document.getElementById("conflictEnd");
const form = document.getElementById("conflictForm");
const result = document.getElementById("conflictResult");
const resultTitle = document.getElementById("conflictResultTitle");
const resultList = document.getElementById("conflictResultList");

groups.forEach((group) => groupInput.append(new Option(group, group)));
rooms.forEach((room) => roomInput.append(new Option(room, room)));

panelists.forEach((panelist) => {
  const label = document.createElement("label");
  label.className = "flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm";
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.value = panelist;
  checkbox.className = "h-4 w-4 accent-navy-700";
  label.append(checkbox, document.createTextNode(panelist));
  panelistInput.append(label);
});

function hasTimeConflict(existingStart, existingEnd, proposedStart, proposedEnd) {
  return existingStart < proposedEnd && existingEnd > proposedStart;
}

function formatTime(value) {
  const [hourValue, minute] = value.split(":").map(Number);
  return `${hourValue % 12 || 12}:${String(minute).padStart(2, "0")} ${hourValue >= 12 ? "PM" : "AM"}`;
}

function setFieldError(input, message) {
  input.classList.toggle("is-invalid", Boolean(message));
  input.setAttribute("aria-invalid", Boolean(message).toString());
  const error = document.getElementById(`${input.id}Error`);
  if (error) {
    error.textContent = message;
  }
}

function checkForConflicts(proposed) {
  const conflicts = [];

  if (!proposed.start || !proposed.end) {
    conflicts.push("Start time and end time are required.");
  } else if (proposed.end <= proposed.start) {
    conflicts.push("End time must be later than start time.");
  }

  const selectedPanelists = [...panelistInput.querySelectorAll("input:checked")]
    .map((checkbox) => checkbox.value);

  if (selectedPanelists.length === 0) {
    conflicts.push("Select at least one panelist.");
  }

  selectedPanelists.forEach((panelist) => {
    const availability = mockAvailability.filter((record) =>
      record.panelist === panelist &&
      record.date === proposed.date &&
      record.status === "Available"
    );

    const canCoverSession =
      availability.some((record) =>
        record.start <= proposed.start &&
        record.end >= proposed.end
      );

    if (availability.length > 0 && !canCoverSession) {
      conflicts.push(`${panelist} is not available for the complete defense period.`);
    }

    if (availability.length === 0) {
      conflicts.push(`${panelist} has no submitted availability for this date.`);
    }

    mockSchedules
      .filter((schedule) =>
        schedule.status !== "Cancelled" &&
        schedule.date === proposed.date &&
        schedule.panelists.includes(panelist)
      )
      .forEach((schedule) => {
        if (
          hasTimeConflict(
            schedule.start,
            schedule.end,
            proposed.start,
            proposed.end
          )
        ) {
          conflicts.push(
            `${panelist} overlaps with ${schedule.group} from ${formatTime(schedule.start)} to ${formatTime(schedule.end)}.`
          );
        }
      });
  });

  mockSchedules
    .filter((schedule) =>
      schedule.status !== "Cancelled" &&
      schedule.date === proposed.date &&
      schedule.room === proposed.room
    )
    .forEach((schedule) => {
      if (
        hasTimeConflict(
          schedule.start,
          schedule.end,
          proposed.start,
          proposed.end
        )
      ) {
        conflicts.push(
          `${proposed.room} overlaps with ${schedule.group} from ${formatTime(schedule.start)} to ${formatTime(schedule.end)}.`
        );
      }
    });

  mockSchedules
    .filter((schedule) =>
      schedule.status !== "Cancelled" &&
      schedule.date === proposed.date &&
      schedule.group === proposed.group
    )
    .forEach((schedule) => {
      if (
        hasTimeConflict(
          schedule.start,
          schedule.end,
          proposed.start,
          proposed.end
        )
      ) {
        conflicts.push(
          `${proposed.group} is already assigned during an overlapping time period.`
        );
      }
    });

  return conflicts;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  [groupInput, dateInput, startInput, endInput, roomInput].forEach((input) =>
    setFieldError(input, "")
  );

  let hasRequiredFieldError = false;
  if (!groupInput.value) {
    setFieldError(groupInput, "Select a student group.");
    hasRequiredFieldError = true;
  }
  if (!dateInput.value) {
    setFieldError(dateInput, "Select a defense date.");
    hasRequiredFieldError = true;
  }
  if (!startInput.value) {
    setFieldError(startInput, "Enter a start time.");
    hasRequiredFieldError = true;
  }
  if (!endInput.value) {
    setFieldError(endInput, "Enter an end time.");
    hasRequiredFieldError = true;
  }
  if (!roomInput.value) {
    setFieldError(roomInput, "Select a defense room.");
    hasRequiredFieldError = true;
  }

  const proposed = {
    group: groupInput.value,
    date: dateInput.value,
    start: startInput.value,
    end: endInput.value,
    room: roomInput.value
  };
  const conflicts = checkForConflicts(proposed);

  result.classList.remove("hidden");
  if (conflicts.length > 0 || hasRequiredFieldError) {
    result.className = "conflict-warning p-5";
    resultTitle.textContent = "Schedule cannot be saved";
    const allMessages = [...new Set([
      ...conflicts,
      ...(hasRequiredFieldError ? ["Complete all required fields."] : [])
    ])];
    resultList.innerHTML = allMessages
      .map((message) => `<li>${message}</li>`)
      .join("");
  } else {
    result.className = "conflict-safe p-5";
    resultTitle.textContent = "No conflicts detected";
    resultList.innerHTML =
      "<li>Panelist availability, panelist schedules, room schedule, and student-group schedule are clear.</li>";
  }
});

[groupInput, dateInput, startInput, endInput, roomInput].forEach((input) => {
  input.addEventListener("input", () => setFieldError(input, ""));
});
