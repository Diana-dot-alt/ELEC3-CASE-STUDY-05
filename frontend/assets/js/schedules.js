const schedules = [
  { id: 1, group: "GreenTech", project: "Smart Urban Farming", date: "2026-12-10", start: "09:00", end: "10:00", room: "Room 301", panelists: ["Dr. Maria Santos", "Engr. John Reyes"], status: "Draft" },
  { id: 2, group: "CodeCrafters", project: "Student Attendance Tracker", date: "2026-12-11", start: "13:00", end: "14:00", room: "Room 302", panelists: ["Prof. Ana Mendoza", "Dr. Carlo Dela Cruz"], status: "Published" },
  { id: 3, group: "HealthWise", project: "Community Health Monitor", date: "2026-12-12", start: "10:00", end: "11:30", room: "Room 303", panelists: ["Dr. Maria Santos"], status: "Cancelled" }
];

const groups = ["GreenTech", "CodeCrafters", "HealthWise", "SafeCampus"];
const rooms = ["Room 301", "Room 302", "Room 303", "Engineering Lab"];
const panelists = ["Dr. Maria Santos", "Engr. John Reyes", "Prof. Ana Mendoza", "Dr. Carlo Dela Cruz"];
const projects = {
  GreenTech: "Smart Urban Farming",
  CodeCrafters: "Student Attendance Tracker",
  HealthWise: "Community Health Monitor",
  SafeCampus: "Campus Emergency Response"
};

const tableBody = document.getElementById("scheduleTableBody");
const searchInput = document.getElementById("scheduleSearch");
const statusFilter = document.getElementById("scheduleStatusFilter");
const modal = document.getElementById("scheduleModal");
const form = document.getElementById("scheduleForm");
const modalTitle = document.getElementById("scheduleModalTitle");
const formNotice = document.getElementById("scheduleFormNotice");
const groupInput = document.getElementById("scheduleGroup");
const dateInput = document.getElementById("scheduleDate");
const startInput = document.getElementById("scheduleStart");
const endInput = document.getElementById("scheduleEnd");
const roomInput = document.getElementById("scheduleRoom");
const panelistInputs = document.getElementById("schedulePanelists");
let editingId = null;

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
  panelistInputs.append(label);
});

function formatDate(value) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(new Date(`${value}T00:00:00`));
}

function formatTime(value) {
  const [hourValue, minute] = value.split(":").map(Number);
  return `${hourValue % 12 || 12}:${String(minute).padStart(2, "0")} ${hourValue >= 12 ? "PM" : "AM"}`;
}

function getStatusClass(status) {
  return `status-${status.toLowerCase()}`;
}

function renderSchedules() {
  const searchTerm = searchInput.value.trim().toLowerCase();
  const statusTerm = statusFilter.value;
  const records = schedules
    .filter((schedule) => {
      const matchesSearch = [
        schedule.group,
        schedule.project,
        schedule.date,
        schedule.room,
        schedule.status,
        ...schedule.panelists
      ].join(" ").toLowerCase().includes(searchTerm);
      const matchesStatus =
        statusTerm === "All" || schedule.status === statusTerm;
      return matchesSearch && matchesStatus;
    })
    .sort((first, second) =>
      `${first.date}${first.start}`.localeCompare(`${second.date}${second.start}`)
    );

  document.getElementById("scheduleCount").textContent =
    `${records.length} defense schedule${records.length === 1 ? "" : "s"}`;

  if (records.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="7" class="px-5 py-10 text-center text-sm text-slate-500">
          No defense schedules match the selected search.
        </td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = records.map((schedule) => `
    <tr class="border-t border-slate-100 text-sm text-slate-700">
      <td class="px-5 py-4 whitespace-nowrap">
        <p class="font-bold text-slate-900">${formatDate(schedule.date)}</p>
        <p class="mt-1 text-xs text-slate-500">${formatTime(schedule.start)} - ${formatTime(schedule.end)}</p>
      </td>
      <td class="px-5 py-4">
        <p class="font-bold text-slate-900">${schedule.group}</p>
        <p class="mt-1 text-xs text-slate-500">${schedule.project}</p>
      </td>
      <td class="px-5 py-4 whitespace-nowrap">${schedule.room}</td>
      <td class="px-5 py-4">${schedule.panelists.join(", ")}</td>
      <td class="px-5 py-4 whitespace-nowrap">
        <span class="status-badge ${getStatusClass(schedule.status)}">${schedule.status}</span>
      </td>
      <td class="px-5 py-4">
        <div class="flex gap-2">
          ${schedule.status === "Draft" ? `
            <button type="button" class="edit-schedule rounded-md border border-slate-200 px-3 py-1.5 text-xs font-bold text-navy-700" data-id="${schedule.id}">Edit</button>
            <button type="button" class="cancel-schedule rounded-md border border-slate-200 px-3 py-1.5 text-xs font-bold text-red-600" data-id="${schedule.id}">Cancel</button>
          ` : '<span class="text-xs text-slate-400">No actions</span>'}
        </div>
      </td>
    </tr>
  `).join("");
}

function setFieldError(input, message) {
  input.classList.toggle("is-invalid", Boolean(message));
  input.setAttribute("aria-invalid", Boolean(message).toString());
  const error = document.getElementById(`${input.id}Error`);
  if (error) {
    error.textContent = message;
  }
}

function validateForm() {
  let isValid = true;
  [groupInput, dateInput, startInput, endInput, roomInput].forEach((input) =>
    setFieldError(input, "")
  );
  setFieldError(panelistInputs, "");

  if (!groupInput.value) {
    setFieldError(groupInput, "Select a student group.");
    isValid = false;
  }
  if (!dateInput.value) {
    setFieldError(dateInput, "Select a defense date.");
    isValid = false;
  }
  if (!startInput.value) {
    setFieldError(startInput, "Enter a start time.");
    isValid = false;
  }
  if (!endInput.value) {
    setFieldError(endInput, "Enter an end time.");
    isValid = false;
  } else if (startInput.value && endInput.value <= startInput.value) {
    setFieldError(endInput, "End time must be later than start time.");
    isValid = false;
  }
  if (!roomInput.value) {
    setFieldError(roomInput, "Select a defense room.");
    isValid = false;
  }
  if (!panelistInputs.querySelector("input:checked")) {
    document.getElementById("schedulePanelistsError").textContent =
      "Select at least one panelist.";
    isValid = false;
  }

  return isValid;
}

function openModal(schedule = null) {
  form.reset();
  [groupInput, dateInput, startInput, endInput, roomInput].forEach((input) =>
    setFieldError(input, "")
  );
  document.getElementById("schedulePanelistsError").textContent = "";
  formNotice.classList.add("hidden");

  if (schedule) {
    editingId = schedule.id;
    modalTitle.textContent = "Edit Defense Schedule";
    groupInput.value = schedule.group;
    dateInput.value = schedule.date;
    startInput.value = schedule.start;
    endInput.value = schedule.end;
    roomInput.value = schedule.room;
    panelistInputs.querySelectorAll("input").forEach((checkbox) => {
      checkbox.checked = schedule.panelists.includes(checkbox.value);
    });
  } else {
    editingId = null;
    modalTitle.textContent = "Create Defense Schedule";
  }

  modal.classList.remove("is-hidden");
  groupInput.focus();
}

function closeModal() {
  modal.classList.add("is-hidden");
  editingId = null;
}

document.getElementById("addScheduleButton").addEventListener("click", () => openModal());
document.getElementById("closeScheduleModal").addEventListener("click", closeModal);
document.getElementById("cancelScheduleModal").addEventListener("click", closeModal);
modal.addEventListener("click", (event) => {
  if (event.target === modal) closeModal();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!validateForm()) {
    formNotice.className =
      "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";
    formNotice.textContent = "Please correct the highlighted fields.";
    formNotice.classList.remove("hidden");
    return;
  }

  const selectedPanelists = [...panelistInputs.querySelectorAll("input:checked")]
    .map((checkbox) => checkbox.value);
  const selectedGroup = groupInput.value;
  const project = projects[selectedGroup] || "Project title pending";
  const data = {
    group: selectedGroup,
    project,
    date: dateInput.value,
    start: startInput.value,
    end: endInput.value,
    room: roomInput.value,
    panelists: selectedPanelists,
    status: "Draft"
  };

  const wasEditing = Boolean(editingId);
  if (wasEditing) {
    const index = schedules.findIndex((schedule) => schedule.id === editingId);
    schedules[index] = { ...schedules[index], ...data };
  } else {
    schedules.unshift({
      id: Math.max(...schedules.map((schedule) => schedule.id)) + 1,
      ...data
    });
  }

  closeModal();
  renderSchedules();
  showNotice(wasEditing ? "Schedule updated successfully." : "Draft schedule created successfully.");
});

function showNotice(message) {
  const notice = document.getElementById("schedulePageNotice");
  notice.className =
    "mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700";
  notice.textContent = message;
  notice.classList.remove("hidden");
}

tableBody.addEventListener("click", (event) => {
  const editButton = event.target.closest(".edit-schedule");
  const cancelButton = event.target.closest(".cancel-schedule");

  if (editButton) {
    const schedule = schedules.find(
      (item) => item.id === Number(editButton.dataset.id)
    );
    openModal(schedule);
  }

  if (cancelButton) {
    const schedule = schedules.find(
      (item) => item.id === Number(cancelButton.dataset.id)
    );
    if (window.confirm(`Cancel the defense schedule for ${schedule.group}?`)) {
      schedule.status = "Cancelled";
      renderSchedules();
      showNotice("Draft schedule cancelled.");
    }
  }
});

[groupInput, dateInput, startInput, endInput, roomInput].forEach((input) => {
  input.addEventListener("input", () => setFieldError(input, ""));
});
panelistInputs.addEventListener("change", () => {
  document.getElementById("schedulePanelistsError").textContent = "";
});
searchInput.addEventListener("input", renderSchedules);
statusFilter.addEventListener("change", renderSchedules);

const menuButton = document.getElementById("menuButton");
const sidebar = document.getElementById("dashboardSidebar");
const overlay = document.getElementById("dashboardOverlay");
if (menuButton && sidebar && overlay) {
  menuButton.addEventListener("click", () => {
    sidebar.classList.add("is-open");
    overlay.classList.add("is-visible");
  });
  overlay.addEventListener("click", () => {
    sidebar.classList.remove("is-open");
    overlay.classList.remove("is-visible");
  });
}

renderSchedules();
