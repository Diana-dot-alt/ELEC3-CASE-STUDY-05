
const tableBody = document.getElementById("scheduleTableBody");
const searchInput = document.getElementById("scheduleSearch");
const statusFilter = document.getElementById("scheduleStatusFilter");

const modal = document.getElementById("scheduleModal");
const form = document.getElementById("scheduleForm");
const formNotice = document.getElementById("scheduleFormNotice");

const groupInput = document.getElementById("scheduleGroup");
const titleInput = document.getElementById("scheduleTitle");
const dateInput = document.getElementById("scheduleDate");
const startInput = document.getElementById("scheduleStart");
const endInput = document.getElementById("scheduleEnd");
const roomInput = document.getElementById("scheduleRoom");
const panelistInputs = document.getElementById("schedulePanelists");
const descriptionInput = document.getElementById("scheduleDescription");

let schedules = [];
let groups = [];
let rooms = [];
let panelists = [];
let editingId = null;

// =====================================
// HELPER FUNCTIONS
// =====================================

function getValue(object, ...keys) {
  for (const key of keys) {
    if (object?.[key] !== undefined && object?.[key] !== null) {
      return object[key];
    }
  }
  return undefined;
}

function getGroupId(schedule) {
  return Number(getValue(schedule, "studentGroupId", "groupId", "group_id"));
}

function getRoomId(schedule) {
  return Number(getValue(schedule, "roomId", "room_id"));
}

function getPanelistIds(schedule) {
  const ids = getValue(schedule, "panelistIds", "panelist_ids");
  return Array.isArray(ids) ? ids.map(Number) : [];
}

function normalizeDate(value) {
  if (!value) return "";

  return String(value).slice(0, 10);
}

function normalizeTime(value) {
  if (!value) return "";

  return String(value).slice(0, 5);
}

function formatDate(value) {
  const normalized = normalizeDate(value);

  if (!normalized) return "";

  const [year, month, day] = normalized.split("-").map(Number);

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(new Date(year, month - 1, day));
}

function formatTime(value) {
  const normalized = normalizeTime(value);

  if (!normalized) return "";

  const [hour, minute] = normalized.split(":").map(Number);

  if (Number.isNaN(hour) || Number.isNaN(minute)) {
    return normalized;
  }

  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

function getRoomName(room) {
  return getValue(room, "roomName", "name", "room_name") || "Unknown";
}

function getPanelistName(panelist) {
  return getValue(
    panelist,
    "fullName",
    "name",
    "full_name"
  ) || "Unknown";
}

function isActiveRoom(room) {
  const active = getValue(room, "isActive", "is_active");

  return active === true ||
    active === "true" ||
    getValue(room, "status") === "active";
}

function isActivePanelist(panelist) {
  const active = getValue(panelist, "isActive", "is_active");

  return active === true ||
    active === "true" ||
    getValue(panelist, "status") === "active";
}

function showNotice(message, isSuccess = false) {
  formNotice.className = isSuccess
    ? "mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
    : "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";

  formNotice.textContent = message;
  formNotice.classList.remove("hidden");
}

// =====================================
// LOAD OPTIONS
// =====================================

async function loadOptions() {
  try {
    const results = await Promise.all([
      window.CapstoneApi.request("/groups"),
      window.CapstoneApi.request("/rooms"),
      window.CapstoneApi.request("/panelists"),
      window.CapstoneApi.request("/schedules")
    ]);

    groups = results[0];
    rooms = results[1];
    panelists = results[2];
    schedules = results[3];

    // STUDENT GROUPS
    groupInput.replaceChildren(
      new Option("Select group", "")
    );

    groups.forEach((group) => {
      groupInput.append(
        new Option(group.groupName, group.id)
      );
    });

    // ROOMS
    roomInput.replaceChildren(
      new Option("Select room", "")
    );

    rooms
      .filter(isActiveRoom)
      .forEach((room) => {
        roomInput.append(
          new Option(getRoomName(room), room.id)
        );
      });

    // PANELISTS
    panelistInputs.replaceChildren();

    panelists
      .filter(isActivePanelist)
      .forEach((panelist) => {
        const label = document.createElement("label");

        label.className =
          "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm";

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.value = panelist.id;
        checkbox.className = "h-4 w-4 accent-navy-700";

        label.append(
          checkbox,
          document.createTextNode(getPanelistName(panelist))
        );

        panelistInputs.append(label);
      });

    renderSchedules();

  } catch (error) {
    console.error("Load options error:", error);
    showNotice(error.message);
  }
}

// =====================================
// RENDER SCHEDULE TABLE
// =====================================

function renderSchedules() {
  const term = searchInput.value.trim().toLowerCase();
  const status = statusFilter.value;

  const records = schedules
    .filter((schedule) => {
      const group = groups.find(
        (item) => Number(item.id) === getGroupId(schedule)
      );

      const room = rooms.find(
        (item) => Number(item.id) === getRoomId(schedule)
      );

      const selectedIds = getPanelistIds(schedule);

      const names = panelists
        .filter((item) => selectedIds.includes(Number(item.id)))
        .map(getPanelistName);

      const scheduleStatus = String(schedule.status || "").toLowerCase();

      const matches = [
        group?.groupName,
        schedule.projectTitle,
        schedule.defenseDate,
        room ? getRoomName(room) : "",
        scheduleStatus,
        ...names
      ].join(" ").toLowerCase().includes(term);

      return matches &&
        (status === "All" || scheduleStatus === status.toLowerCase());
    })
    .sort((a, b) => {
      const dateA = normalizeDate(a.defenseDate);
      const dateB = normalizeDate(b.defenseDate);

      return `${dateA}${normalizeTime(a.startTime)}`.localeCompare(
        `${dateB}${normalizeTime(b.startTime)}`
      );
    });

  document.getElementById("scheduleCount").textContent =
    `${records.length} defense schedule${records.length === 1 ? "" : "s"}`;

  tableBody.innerHTML = records.length
    ? records.map((schedule) => {
        const group = groups.find(
          (item) => Number(item.id) === getGroupId(schedule)
        );

        const room = rooms.find(
          (item) => Number(item.id) === getRoomId(schedule)
        );

        const selectedIds = getPanelistIds(schedule);

        const names = panelists
          .filter((item) => selectedIds.includes(Number(item.id)))
          .map(getPanelistName);

        return `
          <tr class="border-t text-sm">
            <td class="px-5 py-4">
              <p class="font-bold">
                ${formatDate(schedule.defenseDate)}
              </p>
              <p class="text-xs text-slate-500">
                ${formatTime(schedule.startTime)} -
                ${formatTime(schedule.endTime)}
              </p>
            </td>

            <td class="px-5 py-4">
              <p class="font-bold">
                ${group?.groupName || "Unknown"}
              </p>
              <p class="text-xs text-slate-500">
                ${schedule.projectTitle || ""}
              </p>
            </td>

            <td class="px-5 py-4">
              ${room ? getRoomName(room) : "Unknown"}
            </td>

            <td class="px-5 py-4">
              ${names.join(", ")}
            </td>

            <td class="px-5 py-4">
              <span class="status-badge status-${schedule.status}">
                ${schedule.status}
              </span>
            </td>

            <td class="px-5 py-4">
              ${
                schedule.status === "draft"
                  ? `
                    <button
                      type="button"
                      class="edit-schedule rounded-md border px-3 py-1.5 text-xs font-bold"
                      data-id="${schedule.id}">
                      Edit
                    </button>

                  `
                  : ""
              }
              ${
                schedule.status !== "cancelled"
                  ? `<button
                    type="button"
                    class="cancel-schedule rounded-md border px-3 py-1.5 text-xs font-bold text-red-600"
                    data-id="${schedule.id}">
                    Cancel
                  </button>`
                  : '<span class="text-xs text-slate-400">Cancelled</span>'
              }
            </td>
          </tr>
        `;
      }).join("")
    : `
      <tr>
        <td colspan="7" class="px-5 py-10 text-center text-slate-500">
          No defense schedules match.
        </td>
      </tr>
    `;
}

// =====================================
// OPEN CREATE / EDIT MODAL
// =====================================

function openModal(schedule = null) {
  form.reset();
  formNotice.classList.add("hidden");

  editingId = schedule ? schedule.id : null;

  document.getElementById("scheduleModalTitle").textContent =
    schedule ? "Edit Defense Schedule" : "Create Defense Schedule";

  if (schedule) {
    const date = getValue(schedule, "defenseDate", "defense_date");
    const start = getValue(schedule, "startTime", "start_time");
    const end = getValue(schedule, "endTime", "end_time");
    const groupId = getGroupId(schedule);
    const roomId = getRoomId(schedule);
    const selectedIds = getPanelistIds(schedule);
    titleInput.value = getValue(schedule, "scheduleTitle") || schedule.projectTitle || "";
    descriptionInput.value = getValue(schedule, "description") || "";

    groupInput.value = String(groupId);

    dateInput.value = normalizeDate(date);
    startInput.value = normalizeTime(start);
    endInput.value = normalizeTime(end);

    roomInput.value = String(roomId);

    panelistInputs
      .querySelectorAll("input[type='checkbox']")
      .forEach((checkbox) => {
        checkbox.checked = selectedIds.includes(
          Number(checkbox.value)
        );
      });
  }

  modal.classList.remove("is-hidden");
}

// =====================================
// CREATE / UPDATE SCHEDULE
// =====================================

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const selectedPanelists = [
    ...panelistInputs.querySelectorAll("input:checked")
  ].map((checkbox) => Number(checkbox.value));

  if (
    !groupInput.value ||
    !titleInput.value.trim() ||
    !dateInput.value ||
    !startInput.value ||
    !endInput.value ||
    !roomInput.value ||
    selectedPanelists.length === 0 ||
    endInput.value <= startInput.value
  ) {
    showNotice(
      "Complete all fields and ensure the end time is later than the start time."
    );
    return;
  }

  const group = groups.find(
    (item) => Number(item.id) === Number(groupInput.value)
  );

  if (!group) {
    showNotice("Selected student group does not exist.");
    return;
  }

  const requestBody = {
    studentGroupId: Number(groupInput.value),
    projectTitle: group.projectTitle,
    scheduleTitle: titleInput.value.trim(),
    defenseDate: dateInput.value,
    startTime: startInput.value,
    endTime: endInput.value,
    roomId: Number(roomInput.value),
    panelistIds: selectedPanelists,
    description: descriptionInput.value.trim()
  };

  try {
    if (editingId !== null) {
      await window.CapstoneApi.request(
        `/schedules/${editingId}`,
        {
          method: "PUT",
          body: JSON.stringify(requestBody)
        }
      );
    } else {
      await window.CapstoneApi.request(
        "/schedules",
        {
          method: "POST",
          body: JSON.stringify(requestBody)
        }
      );
    }

    modal.classList.add("is-hidden");

    await loadOptions();

  } catch (error) {
    console.error("Save schedule error:", error);
    showNotice(error.message);
  }
});

// =====================================
// EDIT / CANCEL BUTTONS
// =====================================

tableBody.addEventListener("click", async (event) => {
  const edit = event.target.closest(".edit-schedule");
  const cancel = event.target.closest(".cancel-schedule");

  if (edit) {
    const schedule = schedules.find(
      (item) => Number(item.id) === Number(edit.dataset.id)
    );

    if (!schedule) {
      alert("Schedule record not found.");
      return;
    }

    openModal(schedule);
  }

  if (cancel) {
    if (!window.confirm("Cancel this draft schedule?")) {
      return;
    }

    try {
      await window.CapstoneApi.request(
        `/schedules/${cancel.dataset.id}/cancel`,
        { method: "PATCH" }
      );

      await loadOptions();

    } catch (error) {
      console.error("Cancel schedule error:", error);
      alert(error.message);
    }
  }
});

// =====================================
// MODAL BUTTONS
// =====================================

document
  .getElementById("addScheduleButton")
  .addEventListener("click", () => openModal());

document
  .getElementById("closeScheduleModal")
  .addEventListener("click", () => {
    modal.classList.add("is-hidden");
  });

document
  .getElementById("cancelScheduleModal")
  .addEventListener("click", () => {
    modal.classList.add("is-hidden");
  });

// =====================================
// SEARCH AND FILTER
// =====================================

searchInput.addEventListener("input", renderSchedules);
statusFilter.addEventListener("change", renderSchedules);

// =====================================
// INITIAL LOAD
// =====================================

loadOptions();
