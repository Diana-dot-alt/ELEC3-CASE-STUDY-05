const calendarViewport = document.getElementById("calendarViewport");
const calendarStatus = document.getElementById("calendarStatus");
const calendarRangeTitle = document.getElementById("calendarRangeTitle");
const miniCalendarGrid = document.getElementById("miniCalendarGrid");
const miniCalendarLabel = document.getElementById("miniCalendarLabel");
const scheduleSearch = document.getElementById("scheduleSearch");
const scheduleSearchResults = document.getElementById("scheduleSearchResults");
const detailsModal = document.getElementById("scheduleDetailsModal");

const today = startOfDay(new Date());
const initialParams = new URLSearchParams(window.location.search);
const initialDate = initialParams.get("date");
const parsedInitialDate = initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)
  ? parseDate(initialDate)
  : null;
let anchorDate = parsedInitialDate && dateKey(parsedInitialDate) === initialDate
  ? startOfDay(parsedInitialDate)
  : today;
let calendarView = "month";
let schedules = [];
let groups = [];
let rooms = [];
let panelists = [];
const availableStatuses = new Set(["published", "draft", "cancelled"]);
const requestedStatuses = initialParams.get("statuses");
let statusFilters = requestedStatuses === null
  ? new Set(["published", "draft"])
  : new Set(requestedStatuses.split(",").filter((status) => availableStatuses.has(status)));
let miniCalendarMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
let classList = [];
let selectedGroupMembers = [];
let selectedSchedulePanelists = [];
let activeScheduleDetailsId = null;
let draggedScheduleId = null;

function startOfDay(value) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

function addDays(value, amount) {
  const result = new Date(value);
  result.setDate(result.getDate() + amount);
  return result;
}

function addMonths(value, amount) {
  return new Date(value.getFullYear(), value.getMonth() + amount, 1);
}

function dateKey(value) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(value, options) {
  return new Intl.DateTimeFormat("en-US", options).format(
    typeof value === "string" ? parseDate(value) : value
  );
}

function formatTime(value) {
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getWeekStart(value) {
  return addDays(value, -value.getDay());
}

function getVisibleSchedules() {
  return schedules.filter((schedule) => statusFilters.has(schedule.status));
}

function schedulesForDate(date) {
  const key = dateKey(date);
  return getVisibleSchedules()
    .filter((schedule) => schedule.defenseDate === key)
    .sort((left, right) => left.startTime.localeCompare(right.startTime));
}

function scheduleHref(schedule) {
  return `schedules.html?edit=${schedule.id}`;
}

function eventMarkup(schedule, compact = false) {
  const groupName = schedule.studentGroup?.groupName || `Group ${schedule.studentGroupId}`;
  const label = compact ? groupName : `${formatTime(schedule.startTime)} ${groupName}`;
  return `
    <button
      type="button"
      class="calendar-event calendar-event-${escapeHtml(schedule.status)}"
      data-schedule-id="${schedule.id}"
      draggable="true"
      title="${escapeHtml(`${groupName} - ${formatTime(schedule.startTime)} to ${formatTime(schedule.endTime)}`)}"
    >
      <span>${escapeHtml(label)}</span>
      ${compact ? "" : `<small>${escapeHtml(schedule.projectTitle)}</small>`}
    </button>`;
}

function renderMiniCalendar() {
  miniCalendarLabel.textContent = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(miniCalendarMonth);

  const firstDay = new Date(miniCalendarMonth.getFullYear(), miniCalendarMonth.getMonth(), 1);
  const gridStart = addDays(firstDay, -firstDay.getDay());
  const buttons = [];

  for (let index = 0; index < 42; index += 1) {
    const date = addDays(gridStart, index);
    const isOutside = date.getMonth() !== miniCalendarMonth.getMonth();
    const isToday = dateKey(date) === dateKey(today);
    const isSelected = dateKey(date) === dateKey(anchorDate);
    const hasSchedule = schedulesForDate(date).length > 0;

    buttons.push(`
      <button
        type="button"
        class="${isOutside ? "is-outside" : ""} ${isToday ? "is-today" : ""} ${isSelected ? "is-selected" : ""}"
        data-date="${dateKey(date)}"
        aria-label="${formatDate(date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}"
      >
        ${date.getDate()}
        ${hasSchedule ? '<span class="mini-calendar-dot" aria-hidden="true"></span>' : ""}
      </button>
    `);
  }

  miniCalendarGrid.innerHTML = buttons.join("");
}

function renderRangeTitle() {
  if (calendarView === "day") {
    calendarRangeTitle.textContent = formatDate(anchorDate, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    return;
  }

  if (calendarView === "week") {
    const weekStart = getWeekStart(anchorDate);
    const weekEnd = addDays(weekStart, 6);
    calendarRangeTitle.textContent = `${formatDate(weekStart, { month: "short", day: "numeric" })} – ${formatDate(weekEnd, {
      month: weekStart.getMonth() === weekEnd.getMonth() ? undefined : "short",
      day: "numeric",
      year: "numeric",
    })}`;
    return;
  }

  calendarRangeTitle.textContent = formatDate(anchorDate, {
    month: "long",
    year: "numeric",
  });
}

function renderMonthView() {
  const firstDay = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
  const gridStart = addDays(firstDay, -firstDay.getDay());
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const days = [];

  for (let index = 0; index < 42; index += 1) {
    const date = addDays(gridStart, index);
    const daySchedules = schedulesForDate(date);
    const visibleEvents = daySchedules.slice(0, 3);
    const overflow = daySchedules.length - visibleEvents.length;
    const isOutside = date.getMonth() !== anchorDate.getMonth();

    days.push(`
      <div class="calendar-month-day ${isOutside ? "is-outside" : ""}">
        <button
          type="button"
          class="calendar-date-button ${dateKey(date) === dateKey(today) ? "is-today" : ""}"
          data-create-date="${dateKey(date)}"
          aria-label="Create schedule on ${formatDate(date, { month: "long", day: "numeric", year: "numeric" })}"
        >
          ${date.getDate()}
        </button>
        <div class="calendar-month-events">
          ${visibleEvents.map((schedule) => eventMarkup(schedule, true)).join("")}
          ${overflow > 0 ? `<button type="button" class="calendar-more-events" data-show-date="${dateKey(date)}">+${overflow} more</button>` : ""}
        </div>
      </div>
    `);
  }

  calendarViewport.innerHTML = `
    <div class="calendar-month">
      <div class="calendar-month-weekdays">${weekdays.map((day) => `<span>${day}</span>`).join("")}</div>
      <div class="calendar-month-grid">${days.join("")}</div>
    </div>`;
}

function timeToMinutes(value) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function timeGridMarkup(days) {
  const hours = Array.from({ length: 24 }, (_, hour) => {
    const label = formatTime(`${String(hour).padStart(2, "0")}:00`);
    return `<div class="calendar-time-label" style="top:${hour * 64}px">${label}</div>`;
  }).join("");

  const columns = days.map((date) => {
    const daySchedules = schedulesForDate(date);
    const events = daySchedules.map((schedule) => {
      const top = (timeToMinutes(schedule.startTime) / 60) * 64;
      const duration = Math.max((timeToMinutes(schedule.endTime) - timeToMinutes(schedule.startTime)) / 60, 0.5);
      const height = duration * 64;
      return `
        <button
          type="button"
          class="calendar-time-event calendar-event-${escapeHtml(schedule.status)}"
          data-schedule-id="${schedule.id}"
          draggable="true"
          style="top:${top}px;height:${height}px"
        >
          <strong>${escapeHtml(schedule.studentGroup?.groupName || `Group ${schedule.studentGroupId}`)}</strong>
          <span>${formatTime(schedule.startTime)}–${formatTime(schedule.endTime)}</span>
        </button>`;
    }).join("");

    const slots = Array.from({ length: 24 }, (_, hour) => `
      <a
        class="calendar-time-slot"
        href="schedules.html?create=1&date=${dateKey(date)}&time=${String(hour).padStart(2, "0")}:00"
        aria-label="Create schedule at ${formatTime(`${String(hour).padStart(2, "0")}:00`)} on ${formatDate(date, { month: "long", day: "numeric" })}"
      ></a>
    `).join("");

    return `<div class="calendar-time-column">${slots}${events}</div>`;
  }).join("");

  return `
    <div class="calendar-time-grid">
      <div class="calendar-time-gutter">${hours}</div>
      <div class="calendar-time-columns">${columns}</div>
    </div>`;
}

function renderTimeView(days) {
  const headerCells = days.map((date) => `
    <div class="calendar-time-header-cell ${dateKey(date) === dateKey(today) ? "is-today" : ""}">
      <span>${formatDate(date, { weekday: "short" })}</span>
      <button type="button" data-create-date="${dateKey(date)}">${date.getDate()}</button>
    </div>
  `).join("");

  calendarViewport.innerHTML = `
    <div class="calendar-time-view">
      <div class="calendar-time-header">
        <div class="calendar-time-header-spacer"></div>
        ${headerCells}
      </div>
      ${timeGridMarkup(days)}
    </div>`;
}

function renderCalendar() {
  renderRangeTitle();
  renderMiniCalendar();

  if (calendarView === "month") {
    renderMonthView();
  } else if (calendarView === "week") {
    renderTimeView(Array.from({ length: 7 }, (_, index) => addDays(getWeekStart(anchorDate), index)));
  } else {
    renderTimeView([anchorDate]);
  }

  const visibleCount = getVisibleSchedules().length;
  calendarStatus.textContent = visibleCount === 1
    ? "1 defense schedule shown"
    : `${visibleCount} defense schedules shown`;
}

function openScheduleDetails(schedule) {
  activeScheduleDetailsId = schedule.id;
  const groupName = schedule.studentGroup?.groupName || `Group ${schedule.studentGroupId}`;
  document.getElementById("scheduleDetailTitle").textContent = `${groupName} Defense Schedule`;
  document.getElementById("scheduleDetailGroup").textContent = groupName;
  document.getElementById("scheduleDetailProject").textContent = schedule.projectTitle;
  document.getElementById("scheduleDetailDateTime").textContent =
    `${formatDate(schedule.defenseDate, { month: "long", day: "numeric", year: "numeric" })} · ${formatTime(schedule.startTime)}–${formatTime(schedule.endTime)}`;
  document.getElementById("scheduleDetailRoom").textContent =
    schedule.room?.name || `Room ${schedule.roomId}`;
  document.getElementById("scheduleDetailPanelists").textContent =
    schedule.panelists
      .map((panelist) => `${panelist.name} (${panelist.email})`)
      .join(", ") || "No panelists assigned";
  document.getElementById("scheduleDetailMembers").textContent =
    (schedule.studentGroup?.memberDetails || [])
      .map((member) => `${member.fullName} (${member.email})`)
      .join(", ") || "No student members available";
  document.getElementById("scheduleDetailDescription").textContent =
    schedule.description || "No remarks";
  document.getElementById("scheduleDetailStatus").textContent =
    schedule.status.charAt(0).toUpperCase() + schedule.status.slice(1);
  document.getElementById("editScheduleLink").href = scheduleHref(schedule);
  document.getElementById("cancelScheduleButton").hidden =
    schedule.status === "cancelled";
  detailsModal.classList.remove("is-hidden");
}

function closeScheduleDetails() {
  detailsModal.classList.add("is-hidden");
  activeScheduleDetailsId = null;
}

function selectDate(date) {
  anchorDate = startOfDay(date);
  miniCalendarMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
  renderCalendar();
}

function changePeriod(direction) {
  if (calendarView === "month") {
    anchorDate = addMonths(anchorDate, direction);
  } else {
    anchorDate = addDays(anchorDate, direction * (calendarView === "week" ? 7 : 1));
  }
  miniCalendarMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
  renderCalendar();
}

function hydrateSchedules(records) {
  return records.map((schedule) => ({
    ...schedule,
    studentGroup: groups.find((group) => group.id === schedule.studentGroupId),
    room: rooms.find((room) => room.id === schedule.roomId),
    panelists: panelists.filter((panelist) =>
      schedule.panelistIds.map(Number).includes(Number(panelist.id))
    ),
  }));
}

function renderSearchResults(term) {
  if (!term) {
    scheduleSearchResults.hidden = true;
    scheduleSearchResults.innerHTML = "";
    return;
  }

  const matches = schedules
    .filter((schedule) =>
      [
        schedule.defenseDate,
        schedule.projectTitle,
        schedule.status,
        schedule.studentGroup?.groupName,
        schedule.room?.name,
        ...schedule.panelists.map((panelist) => panelist.name),
      ].join(" ").toLowerCase().includes(term)
    )
    .slice(0, 8);

  scheduleSearchResults.innerHTML = matches.length
    ? matches.map((schedule) => `
        <button type="button" data-search-schedule="${schedule.id}">
          <strong>${escapeHtml(schedule.studentGroup?.groupName || `Group ${schedule.studentGroupId}`)}</strong>
          <span>${escapeHtml(schedule.projectTitle)} · ${formatDate(schedule.defenseDate, { month: "short", day: "numeric" })}</span>
        </button>
      `).join("")
    : '<p>No matching schedules</p>';
  scheduleSearchResults.hidden = false;
}

async function loadDashboard() {
  calendarStatus.textContent = "Loading defense schedules...";

  try {
    const [panelistRecords, groupRecords, roomRecords, scheduleRecords, classRecords] = await Promise.all([
      window.CapstoneApi.request("/panelists"),
      window.CapstoneApi.request("/groups"),
      window.CapstoneApi.request("/rooms"),
      window.CapstoneApi.request("/schedules"),
      window.CapstoneApi.request("/class-list"),
    ]);

    panelists = panelistRecords;
    groups = groupRecords;
    rooms = roomRecords;
    schedules = hydrateSchedules(scheduleRecords);
    classList = classRecords;
    populateWorkflowRoomOptions();
    renderClassList();
    renderWorkflowPanelists();

    const user = window.CapstoneApi.getUser();
    if (user?.name) {
      document.getElementById("calendarUserName").textContent = user.name;
      document.getElementById("calendarUserInitials").textContent =
        user.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    }

    renderCalendar();
  } catch (error) {
    calendarStatus.textContent = error.message;
    calendarViewport.innerHTML = `
      <div class="calendar-load-error">
        <strong>Unable to load the calendar</strong>
        <p>${escapeHtml(error.message)}</p>
      </div>`;
  }
}

document.getElementById("todayButton").addEventListener("click", () => selectDate(today));
document.getElementById("previousPeriod").addEventListener("click", () => changePeriod(-1));
document.getElementById("nextPeriod").addEventListener("click", () => changePeriod(1));
document.getElementById("miniPreviousMonth").addEventListener("click", () => {
  miniCalendarMonth = addMonths(miniCalendarMonth, -1);
  renderMiniCalendar();
});
document.getElementById("miniNextMonth").addEventListener("click", () => {
  miniCalendarMonth = addMonths(miniCalendarMonth, 1);
  renderMiniCalendar();
});

document.querySelectorAll("[data-calendar-view]").forEach((button) => {
  button.addEventListener("click", () => {
    calendarView = button.dataset.calendarView;
    document.querySelectorAll("[data-calendar-view]").forEach((viewButton) => {
      viewButton.classList.toggle("is-active", viewButton === button);
    });
    renderCalendar();
  });
});

document.querySelectorAll("[data-status-filter]").forEach((checkbox) => {
  checkbox.checked = statusFilters.has(checkbox.dataset.statusFilter);
  checkbox.addEventListener("change", () => {
    if (checkbox.checked) statusFilters.add(checkbox.dataset.statusFilter);
    else statusFilters.delete(checkbox.dataset.statusFilter);
    renderCalendar();
  });
});

miniCalendarGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-date]");
  if (button) selectDate(parseDate(button.dataset.date));
});

calendarViewport.addEventListener("click", (event) => {
  const scheduleButton = event.target.closest("[data-schedule-id]");
  if (scheduleButton) {
    const schedule = schedules.find((item) => item.id === Number(scheduleButton.dataset.scheduleId));
    if (schedule) openScheduleDetails(schedule);
    return;
  }

  const createButton = event.target.closest("[data-create-date]");
  if (createButton) {
    openCreateScheduleModal("schedule");
    document.getElementById("scheduleWorkflowDate").value = createButton.dataset.createDate;
    return;
  }

  const moreButton = event.target.closest("[data-show-date]");
  if (moreButton) {
    selectDate(parseDate(moreButton.dataset.showDate));
    calendarView = "day";
    document.querySelectorAll("[data-calendar-view]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.calendarView === "day");
    });
    renderCalendar();
  }
});

calendarViewport.addEventListener("dragstart", (event) => {
  const scheduleButton = event.target.closest("[data-schedule-id]");
  if (!scheduleButton) return;
  draggedScheduleId = Number(scheduleButton.dataset.scheduleId);
  event.dataTransfer.setData("text/plain", scheduleButton.dataset.scheduleId);
  event.dataTransfer.effectAllowed = "move";
});

calendarViewport.addEventListener("dragover", (event) => {
  if (event.target.closest("[data-create-date], .calendar-time-slot")) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }
});

calendarViewport.addEventListener("drop", async (event) => {
  const scheduleId = draggedScheduleId ||
    Number(event.dataTransfer.getData("text/plain"));
  const schedule = schedules.find((item) => item.id === scheduleId);
  const dateTarget = event.target.closest("[data-create-date]");
  const timeTarget = event.target.closest(".calendar-time-slot");
  if (!schedule || (!dateTarget && !timeTarget)) {
    calendarStatus.textContent = "Move rejected: the schedule or destination was not found.";
    return;
  }

  event.preventDefault();
  calendarStatus.textContent = "Moving schedule...";
  const duration = timeToMinutes(schedule.endTime) - timeToMinutes(schedule.startTime);
  const date = dateTarget?.dataset.createDate || timeTarget.href.split("date=")[1].split("&")[0];
  const time = timeTarget
    ? new URL(timeTarget.href).searchParams.get("time")
    : schedule.startTime.slice(0, 5);
  const endMinutes = timeToMinutes(time) + duration;
  const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;

  try {
    await window.CapstoneApi.request(`/schedules/${schedule.id}/move`, {
      method: "PATCH",
      body: JSON.stringify({ defenseDate: date, startTime: time, endTime }),
    });
    await loadDashboard();
    showWorkflowNotice("Schedule moved successfully.", true);
  } catch (error) {
    calendarStatus.textContent = `Move rejected: ${error.message}`;
    renderCalendar();
  } finally {
    draggedScheduleId = null;
  }
});

let searchRequestSequence = 0;
scheduleSearch.addEventListener("input", async () => {
  const term = scheduleSearch.value.trim();
  const requestSequence = ++searchRequestSequence;

  if (!term) {
    scheduleSearchResults.hidden = true;
    scheduleSearchResults.innerHTML = "";
    return;
  }

  try {
    const matches = await window.CapstoneApi.request(
      `/schedules/search?q=${encodeURIComponent(term)}`
    );
    if (requestSequence !== searchRequestSequence) return;

    const hydratedMatches = hydrateSchedules(matches);
    scheduleSearchResults.innerHTML = hydratedMatches.length
      ? hydratedMatches.slice(0, 8).map((schedule) => `
          <button type="button" data-search-schedule="${schedule.id}">
            <strong>${escapeHtml(schedule.studentGroup?.groupName || `Group ${schedule.studentGroupId}`)}</strong>
            <span>${escapeHtml(schedule.scheduleTitle || schedule.projectTitle)} · ${formatDate(schedule.defenseDate, { month: "short", day: "numeric" })}</span>
          </button>
        `).join("")
      : '<p>No matching schedules</p>';
    scheduleSearchResults.hidden = false;
  } catch (error) {
    scheduleSearchResults.innerHTML = `<p>${escapeHtml(error.message)}</p>`;
    scheduleSearchResults.hidden = false;
  }
});

scheduleSearchResults.addEventListener("click", (event) => {
  const result = event.target.closest("[data-search-schedule]");
  if (!result) return;

  const schedule = schedules.find((item) => item.id === Number(result.dataset.searchSchedule));
  if (!schedule) return;

  selectDate(parseDate(schedule.defenseDate));
  scheduleSearchResults.hidden = true;
  scheduleSearch.value = "";
  openScheduleDetails(schedule);
});

document.getElementById("closeScheduleDetails").addEventListener("click", closeScheduleDetails);
document.getElementById("closeScheduleDetailsFooter").addEventListener("click", closeScheduleDetails);
document.getElementById("cancelScheduleButton").addEventListener("click", async () => {
  if (!activeScheduleDetailsId || !window.confirm("Cancel this defense schedule?")) return;

  try {
    await window.CapstoneApi.request(`/schedules/${activeScheduleDetailsId}/cancel`, {
      method: "PATCH",
    });
    closeScheduleDetails();
    await loadDashboard();
    calendarStatus.textContent = "Schedule cancelled successfully.";
  } catch (error) {
    calendarStatus.textContent = `Cancellation failed: ${error.message}`;
  }
});
detailsModal.addEventListener("click", (event) => {
  if (event.target === detailsModal) closeScheduleDetails();
});

const menuButton = document.getElementById("menuButton");
const sidebar = document.getElementById("dashboardSidebar");
const overlay = document.getElementById("dashboardOverlay");

function setSidebarOpen(isOpen) {
  sidebar.classList.toggle("is-open", isOpen);
  overlay.classList.toggle("is-visible", isOpen);
  menuButton.setAttribute("aria-expanded", isOpen.toString());
  document.body.classList.toggle("navigation-open", isOpen);
}

menuButton.addEventListener("click", () => {
  setSidebarOpen(menuButton.getAttribute("aria-expanded") !== "true");
});
overlay.addEventListener("click", () => setSidebarOpen(false));
document.getElementById("closeCalendarSidebar").addEventListener("click", () => setSidebarOpen(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setSidebarOpen(false);
    closeScheduleDetails();
  }
});

document.querySelectorAll('a[href*="login.html"]').forEach((link) => {
  link.addEventListener("click", () => window.CapstoneApi.clearAuth());
});

document.getElementById("currentYear")?.remove();

const createScheduleModal = document.getElementById("createScheduleModal");
const workflowNotice = document.getElementById("workflowNotice");
const createMenuButton = document.getElementById("createScheduleButton");
const createMenu = document.getElementById("createMenu");

function showWorkflowNotice(message, isSuccess = false) {
  workflowNotice.textContent = message;
  workflowNotice.className = `schedule-workflow-notice ${isSuccess ? "is-success" : "is-error"}`;
}

function openCreateScheduleModal(tab = "class-list") {
  createScheduleModal.classList.remove("is-hidden");
  selectWorkflowTab(tab);
}

function closeCreateScheduleModal() {
  createScheduleModal.classList.add("is-hidden");
  workflowNotice.classList.add("is-hidden");
}

function setCreateMenuOpen(isOpen) {
  createMenu.hidden = !isOpen;
  createMenuButton.setAttribute("aria-expanded", isOpen.toString());
}

function selectWorkflowTab(tab) {
  const titles = {
    "class-list": "Class List",
    group: "Create Group",
    panelist: "Add Panelist",
    schedule: "Create Schedule",
  };
  document.getElementById("createScheduleModalTitle").textContent = titles[tab] || titles["class-list"];
  document.querySelectorAll("[data-workflow-panel]").forEach((panel) => {
    panel.classList.toggle("is-active", panel.dataset.workflowPanel === tab);
  });
}

function workflowSearchMatches(record, term, fields) {
  return fields.some((field) => String(record[field] || "").toLowerCase().includes(term));
}

function renderClassList() {
  const term = document.getElementById("classListSearch").value.trim().toLowerCase();
  const records = classList.filter((student) =>
    workflowSearchMatches(student, term, ["fullName", "email", "classSection"])
  );

  document.getElementById("classListTableBody").innerHTML = records.length
    ? records.map((student) => `
      <tr>
        <td><strong>${escapeHtml(student.fullName)}</strong></td>
        <td>${escapeHtml(student.email)}</td>
        <td>${escapeHtml(student.classSection || "-")}</td>
        <td>
          <button type="button" data-edit-class-student="${student.id}">Edit</button>
          <button type="button" data-delete-class-student="${student.id}" class="is-danger">Delete</button>
        </td>
      </tr>
    `).join("")
    : '<tr><td colspan="4" class="workflow-empty">No students match your search.</td></tr>';
}

function resetClassListForm() {
  document.getElementById("classListForm").reset();
  document.getElementById("classListStudentId").value = "";
  document.querySelector("#classListForm button[type='submit']").textContent = "Save Student";
}

function renderWorkflowPanelists() {
  const term = document.getElementById("panelistWorkflowSearch").value.trim().toLowerCase();
  const records = panelists.filter((panelist) =>
    panelist.status === "active" &&
    workflowSearchMatches(panelist, term, ["name", "email"])
  );

  document.getElementById("panelistWorkflowTableBody").innerHTML = records.length
    ? records.map((panelist) => `
      <tr>
        <td><strong>${escapeHtml(panelist.name)}</strong></td>
        <td>${escapeHtml(panelist.email)}</td>
        <td>
          <button type="button" data-edit-workflow-panelist="${panelist.id}">Edit</button>
          <button type="button" data-delete-workflow-panelist="${panelist.id}" class="is-danger">Delete</button>
        </td>
      </tr>
    `).join("")
    : '<tr><td colspan="3" class="workflow-empty">No panelists match your search.</td></tr>';
}

function resetPanelistWorkflowForm() {
  document.getElementById("panelistWorkflowForm").reset();
  document.getElementById("panelistWorkflowId").value = "";
  document.querySelector("#panelistWorkflowForm button[type='submit']").textContent = "Save Panelist";
}

function renderGroupMemberResults(term = "") {
  const results = document.getElementById("groupMemberResults");
  const normalized = term.trim().toLowerCase();
  if (!normalized) {
    results.hidden = true;
    results.innerHTML = "";
    return;
  }

  const matches = classList
    .filter((student) => student.isActive)
    .filter((student) => !selectedGroupMembers.includes(Number(student.id)))
    .filter((student) =>
      workflowSearchMatches(student, normalized, ["fullName", "email", "classSection"])
    )
    .slice(0, 8);

  results.innerHTML = matches.length
    ? matches.map((student) => `
      <button type="button" data-add-group-member="${student.id}">
        <strong>${escapeHtml(student.fullName)}</strong>
        <span>${escapeHtml(student.email)} · ${escapeHtml(student.classSection || "No section")}</span>
      </button>
    `).join("")
    : '<p>No available students found.</p>';
  results.hidden = false;
}

function renderSelectedGroupMembers() {
  const container = document.getElementById("selectedGroupMembers");
  const selected = selectedGroupMembers
    .map((id) => classList.find((student) => Number(student.id) === id))
    .filter(Boolean);

  document.getElementById("groupMemberCount").textContent =
    `${selected.length} of 4 selected`;
  container.innerHTML = selected.length
    ? selected.map((student) => `
      <div>
        <span><strong>${escapeHtml(student.fullName)}</strong><small>${escapeHtml(student.email)}</small></span>
        <button type="button" data-remove-group-member="${student.id}" aria-label="Remove ${escapeHtml(student.fullName)}">Remove</button>
      </div>
    `).join("")
    : '<p class="workflow-empty">No members selected.</p>';
}

function renderScheduleGroupResults(term = "") {
  const results = document.getElementById("scheduleWorkflowGroupResults");
  const normalized = term.trim().toLowerCase();
  if (!normalized) {
    results.hidden = true;
    results.innerHTML = "";
    return;
  }

  const matches = groups
    .filter((group) => ["active", "approved"].includes(String(group.status).toLowerCase()))
    .filter((group) => workflowSearchMatches(group, normalized, ["groupName", "projectTitle"]))
    .slice(0, 8);

  results.innerHTML = matches.length
    ? matches.map((group) => `
      <button type="button" data-select-workflow-group="${group.id}">
        <strong>${escapeHtml(group.groupName)}</strong>
        <span>${escapeHtml(group.projectTitle)}</span>
      </button>
    `).join("")
    : '<p>No eligible groups found.</p>';
  results.hidden = false;
}

function selectWorkflowGroup(groupId) {
  const group = groups.find((item) => Number(item.id) === Number(groupId));
  if (!group) return;

  document.getElementById("scheduleWorkflowGroupId").value = String(group.id);
  document.getElementById("scheduleWorkflowGroupSearch").value = group.groupName;
  document.getElementById("scheduleWorkflowGroupResults").hidden = true;
  document.getElementById("scheduleWorkflowGroupDetails").innerHTML = `
    <strong>${escapeHtml(group.groupName)} · ${escapeHtml(group.projectTitle)}</strong>
    ${(group.memberDetails || []).map((member) => `
      <span>${escapeHtml(member.fullName)} — ${escapeHtml(member.email)}</span>
    `).join("") || '<span>No members were returned for this group.</span>'}`;
}

function renderSchedulePanelistResults(term = "") {
  const results = document.getElementById("scheduleWorkflowPanelistResults");
  const normalized = term.trim().toLowerCase();
  if (!normalized) {
    results.hidden = true;
    results.innerHTML = "";
    return;
  }

  const matches = panelists
    .filter((panelist) => panelist.status === "active")
    .filter((panelist) => !selectedSchedulePanelists.includes(Number(panelist.id)))
    .filter((panelist) => workflowSearchMatches(panelist, normalized, ["name", "email"]))
    .slice(0, 8);

  results.innerHTML = matches.length
    ? matches.map((panelist) => `
      <button type="button" data-add-schedule-panelist="${panelist.id}">
        <strong>${escapeHtml(panelist.name)}</strong>
        <span>${escapeHtml(panelist.email)}</span>
      </button>
    `).join("")
    : '<p>No available panelists found.</p>';
  results.hidden = false;
}

function renderSelectedSchedulePanelists() {
  const container = document.getElementById("scheduleWorkflowSelectedPanelists");
  const selected = selectedSchedulePanelists
    .map((id) => panelists.find((panelist) => Number(panelist.id) === id))
    .filter(Boolean);

  container.innerHTML = selected.length
    ? selected.map((panelist) => `
      <div>
        <span><strong>${escapeHtml(panelist.name)}</strong><small>${escapeHtml(panelist.email)}</small></span>
        <button type="button" data-remove-schedule-panelist="${panelist.id}" aria-label="Remove ${escapeHtml(panelist.name)}">Remove</button>
      </div>
    `).join("")
    : '<p class="workflow-empty">No panelists selected.</p>';
}

function populateWorkflowRoomOptions() {
  const roomSelect = document.getElementById("scheduleWorkflowRoom");
  roomSelect.replaceChildren(new Option("Select room", ""));
  rooms
    .filter((room) => String(room.status || "").toLowerCase() === "active")
    .forEach((room) => roomSelect.append(new Option(room.name, room.id)));
}

function resetScheduleWorkflowForm() {
  document.getElementById("scheduleWorkflowForm").reset();
  document.getElementById("scheduleWorkflowId").value = "";
  document.getElementById("scheduleWorkflowGroupId").value = "";
  document.getElementById("scheduleWorkflowGroupDetails").innerHTML = "";
  document.getElementById("scheduleWorkflowConflict").classList.add("is-hidden");
  selectedSchedulePanelists = [];
  renderSelectedSchedulePanelists();
}

async function reloadWorkflowData() {
  const [classRecords, groupRecords, panelistRecords, roomRecords] = await Promise.all([
    window.CapstoneApi.request("/class-list"),
    window.CapstoneApi.request("/groups"),
    window.CapstoneApi.request("/panelists"),
    window.CapstoneApi.request("/rooms"),
  ]);
  classList = classRecords;
  groups = groupRecords;
  panelists = panelistRecords;
  rooms = roomRecords;
  populateWorkflowRoomOptions();
  renderClassList();
  renderWorkflowPanelists();
  renderSelectedGroupMembers();
  renderSelectedSchedulePanelists();
}

createMenuButton.addEventListener("click", (event) => {
  event.stopPropagation();
  setCreateMenuOpen(createMenuButton.getAttribute("aria-expanded") !== "true");
});

document.querySelectorAll("[data-open-workflow]").forEach((button) => {
  button.addEventListener("click", () => {
    setCreateMenuOpen(false);
    openCreateScheduleModal(button.dataset.openWorkflow);
  });
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".create-menu-wrap")) setCreateMenuOpen(false);
});
document.getElementById("closeCreateScheduleModal").addEventListener("click", closeCreateScheduleModal);
createScheduleModal.addEventListener("click", (event) => {
  if (event.target === createScheduleModal) closeCreateScheduleModal();
});

document.getElementById("classListSearch").addEventListener("input", renderClassList);
document.getElementById("resetClassListButton").addEventListener("click", resetClassListForm);
document.getElementById("classListForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = document.getElementById("classListStudentId").value;
  const body = {
    fullName: document.getElementById("classListFullName").value.trim(),
    email: document.getElementById("classListEmail").value.trim(),
    classSection: document.getElementById("classListSection").value.trim(),
  };

  if (!body.fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
    showWorkflowNotice("Enter the student's full name and a valid email address.");
    return;
  }

  try {
    await window.CapstoneApi.request(id ? `/class-list/${id}` : "/class-list", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(body),
    });
    await reloadWorkflowData();
    resetClassListForm();
    showWorkflowNotice(id ? "Student updated successfully." : "Student added successfully.", true);
  } catch (error) {
    showWorkflowNotice(error.message);
  }
});

document.getElementById("classListTableBody").addEventListener("click", async (event) => {
  const edit = event.target.closest("[data-edit-class-student]");
  const remove = event.target.closest("[data-delete-class-student]");

  if (edit) {
    const student = classList.find((item) => Number(item.id) === Number(edit.dataset.editClassStudent));
    if (!student) return;
    document.getElementById("classListStudentId").value = student.id;
    document.getElementById("classListFullName").value = student.fullName;
    document.getElementById("classListEmail").value = student.email;
    document.getElementById("classListSection").value = student.classSection || "";
    document.querySelector("#classListForm button[type='submit']").textContent = "Update Student";
  }

  if (remove && window.confirm("Delete this student from the class list?")) {
    try {
      await window.CapstoneApi.request(`/class-list/${remove.dataset.deleteClassStudent}`, { method: "DELETE" });
      await reloadWorkflowData();
      showWorkflowNotice("Student deleted successfully.", true);
    } catch (error) {
      showWorkflowNotice(error.message);
    }
  }
});

document.getElementById("groupMemberSearch").addEventListener("input", (event) => {
  renderGroupMemberResults(event.target.value);
});
document.getElementById("groupMemberResults").addEventListener("click", (event) => {
  const result = event.target.closest("[data-add-group-member]");
  if (!result) return;
  const id = Number(result.dataset.addGroupMember);
  if (selectedGroupMembers.length >= 4) {
    showWorkflowNotice("A group can have exactly four members.");
    return;
  }
  selectedGroupMembers.push(id);
  document.getElementById("groupMemberSearch").value = "";
  renderGroupMemberResults();
  renderSelectedGroupMembers();
});
document.getElementById("selectedGroupMembers").addEventListener("click", (event) => {
  const remove = event.target.closest("[data-remove-group-member]");
  if (!remove) return;
  selectedGroupMembers = selectedGroupMembers.filter(
    (id) => id !== Number(remove.dataset.removeGroupMember)
  );
  renderSelectedGroupMembers();
});
document.getElementById("resetGroupWorkflowButton").addEventListener("click", () => {
  document.getElementById("groupWorkflowForm").reset();
  selectedGroupMembers = [];
  renderSelectedGroupMembers();
});
document.getElementById("groupWorkflowForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const groupName = document.getElementById("groupWorkflowName").value.trim();
  const projectTitle = document.getElementById("groupWorkflowProject").value.trim();
  if (!groupName || !projectTitle || selectedGroupMembers.length !== 4) {
    showWorkflowNotice("Enter a group name, project title, and exactly four unique members.");
    return;
  }

  try {
    await window.CapstoneApi.request("/groups", {
      method: "POST",
      body: JSON.stringify({
        groupName,
        projectTitle,
        memberIds: selectedGroupMembers,
        status: "active",
      }),
    });
    await reloadWorkflowData();
    document.getElementById("groupWorkflowForm").reset();
    selectedGroupMembers = [];
    renderSelectedGroupMembers();
    showWorkflowNotice("Student group created successfully.", true);
  } catch (error) {
    showWorkflowNotice(error.message);
  }
});

document.getElementById("panelistWorkflowSearch").addEventListener("input", renderWorkflowPanelists);
document.getElementById("resetPanelistWorkflowButton").addEventListener("click", resetPanelistWorkflowForm);
document.getElementById("panelistWorkflowForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = document.getElementById("panelistWorkflowId").value;
  const body = {
    name: document.getElementById("panelistWorkflowName").value.trim(),
    email: document.getElementById("panelistWorkflowEmail").value.trim(),
    status: "active",
  };

  if (!body.name || !/^[^\s@]+@gmail\.com$/i.test(body.email)) {
    showWorkflowNotice("Enter the panelist's full name and a valid Gmail address.");
    return;
  }

  try {
    await window.CapstoneApi.request(id ? `/panelists/${id}` : "/panelists", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(body),
    });
    await reloadWorkflowData();
    resetPanelistWorkflowForm();
    showWorkflowNotice(id ? "Panelist updated successfully." : "Panelist added successfully.", true);
  } catch (error) {
    showWorkflowNotice(error.message);
  }
});

document.getElementById("panelistWorkflowTableBody").addEventListener("click", async (event) => {
  const edit = event.target.closest("[data-edit-workflow-panelist]");
  const remove = event.target.closest("[data-delete-workflow-panelist]");

  if (edit) {
    const panelist = panelists.find((item) => Number(item.id) === Number(edit.dataset.editWorkflowPanelist));
    if (!panelist) return;
    document.getElementById("panelistWorkflowId").value = panelist.id;
    document.getElementById("panelistWorkflowName").value = panelist.name;
    document.getElementById("panelistWorkflowEmail").value = panelist.email;
    document.querySelector("#panelistWorkflowForm button[type='submit']").textContent = "Update Panelist";
  }

  if (remove && window.confirm("Delete this panelist?")) {
    try {
      await window.CapstoneApi.request(`/panelists/${remove.dataset.deleteWorkflowPanelist}`, { method: "DELETE" });
      await reloadWorkflowData();
      showWorkflowNotice("Panelist deleted successfully.", true);
    } catch (error) {
      showWorkflowNotice(error.message);
    }
  }
});

document.getElementById("scheduleWorkflowGroupSearch").addEventListener("input", (event) => {
  document.getElementById("scheduleWorkflowGroupId").value = "";
  document.getElementById("scheduleWorkflowGroupDetails").innerHTML = "";
  renderScheduleGroupResults(event.target.value);
});
document.getElementById("scheduleWorkflowGroupResults").addEventListener("click", (event) => {
  const result = event.target.closest("[data-select-workflow-group]");
  if (result) selectWorkflowGroup(result.dataset.selectWorkflowGroup);
});
document.getElementById("scheduleWorkflowPanelistSearch").addEventListener("input", (event) => {
  renderSchedulePanelistResults(event.target.value);
});
document.getElementById("scheduleWorkflowPanelistResults").addEventListener("click", (event) => {
  const result = event.target.closest("[data-add-schedule-panelist]");
  if (!result) return;
  selectedSchedulePanelists.push(Number(result.dataset.addSchedulePanelist));
  document.getElementById("scheduleWorkflowPanelistSearch").value = "";
  renderSchedulePanelistResults();
  renderSelectedSchedulePanelists();
});
document.getElementById("scheduleWorkflowSelectedPanelists").addEventListener("click", (event) => {
  const remove = event.target.closest("[data-remove-schedule-panelist]");
  if (!remove) return;
  selectedSchedulePanelists = selectedSchedulePanelists.filter(
    (id) => id !== Number(remove.dataset.removeSchedulePanelist)
  );
  renderSelectedSchedulePanelists();
});
document.getElementById("resetScheduleWorkflowButton").addEventListener("click", resetScheduleWorkflowForm);
document.getElementById("scheduleWorkflowForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const body = {
    studentGroupId: Number(document.getElementById("scheduleWorkflowGroupId").value),
    scheduleTitle: document.getElementById("scheduleWorkflowTitle").value.trim(),
    defenseDate: document.getElementById("scheduleWorkflowDate").value,
    startTime: document.getElementById("scheduleWorkflowStart").value,
    endTime: document.getElementById("scheduleWorkflowEnd").value,
    roomId: Number(document.getElementById("scheduleWorkflowRoom").value),
    description: document.getElementById("scheduleWorkflowDescription").value.trim(),
    panelistIds: selectedSchedulePanelists,
  };
  const conflict = document.getElementById("scheduleWorkflowConflict");

  if (
    !body.studentGroupId ||
    !body.scheduleTitle ||
    !body.defenseDate ||
    !body.startTime ||
    !body.endTime ||
    !body.roomId ||
    body.panelistIds.length === 0 ||
    body.endTime <= body.startTime
  ) {
    conflict.textContent = "Complete every required field and ensure the end time is later than the start time.";
    conflict.classList.remove("is-hidden");
    return;
  }

  try {
    await window.CapstoneApi.request("/schedules/check-conflicts", {
      method: "POST",
      body: JSON.stringify(body),
    });
    await window.CapstoneApi.request("/schedules", {
      method: "POST",
      body: JSON.stringify(body),
    });
    await reloadWorkflowData();
    await loadDashboard();
    resetScheduleWorkflowForm();
    conflict.classList.add("is-hidden");
    showWorkflowNotice("Capstone schedule saved successfully.", true);
  } catch (error) {
    conflict.textContent = error.message;
    conflict.classList.remove("is-hidden");
    showWorkflowNotice("The schedule was not saved because a conflict or validation error was found.");
  }
});

if (initialParams.get("create") === "1") {
  openCreateScheduleModal("schedule");
  document.getElementById("scheduleWorkflowDate").value = initialParams.get("date") || "";
  document.getElementById("scheduleWorkflowStart").value = initialParams.get("time") || "";
}

const initialSearch = initialParams.get("search");
if (initialSearch) {
  scheduleSearch.value = initialSearch;
  scheduleSearch.dispatchEvent(new Event("input", { bubbles: true }));
}

loadDashboard();
