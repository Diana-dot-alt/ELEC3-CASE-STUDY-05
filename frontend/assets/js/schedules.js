const tableBody = document.getElementById("scheduleTableBody");
const searchInput = document.getElementById("scheduleSearch");
const statusFilter = document.getElementById("scheduleStatusFilter");
const modal = document.getElementById("scheduleModal");
const form = document.getElementById("scheduleForm");
const formNotice = document.getElementById("scheduleFormNotice");
const groupInput = document.getElementById("scheduleGroup");
const dateInput = document.getElementById("scheduleDate");
const startInput = document.getElementById("scheduleStart");
const endInput = document.getElementById("scheduleEnd");
const roomInput = document.getElementById("scheduleRoom");
const panelistInputs = document.getElementById("schedulePanelists");
let schedules = [];
let groups = [];
let rooms = [];
let panelists = [];
let editingId = null;

function formatDate(value) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
    .format(new Date(`${value}T00:00:00`));
}
function formatTime(value) {
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}
function showNotice(message, isSuccess = false) {
  formNotice.className = isSuccess
    ? "mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
    : "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";
  formNotice.textContent = message;
  formNotice.classList.remove("hidden");
}

async function loadOptions() {
  [groups, rooms, panelists, schedules] = await Promise.all([
    window.CapstoneApi.request("/groups"),
    window.CapstoneApi.request("/rooms"),
    window.CapstoneApi.request("/panelists"),
    window.CapstoneApi.request("/schedules"),
  ]);
  groupInput.replaceChildren(new Option("Select group", ""));
  roomInput.replaceChildren(new Option("Select room", ""));
  groups.forEach((group) => groupInput.append(new Option(group.groupName, group.id)));
  rooms.filter((room) => room.status === "active")
    .forEach((room) => roomInput.append(new Option(room.name, room.id)));
  panelistInputs.replaceChildren();
  panelists.filter((panelist) => panelist.status === "active")
    .forEach((panelist) => {
      const label = document.createElement("label");
      label.className = "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = panelist.id;
      checkbox.className = "h-4 w-4 accent-navy-700";
      label.append(checkbox, document.createTextNode(panelist.name));
      panelistInputs.append(label);
    });
  renderSchedules();
}

function renderSchedules() {
  const term = searchInput.value.trim().toLowerCase();
  const status = statusFilter.value;
  const records = schedules
    .filter((schedule) => {
      const group = groups.find((item) => item.id === schedule.studentGroupId);
      const room = rooms.find((item) => item.id === schedule.roomId);
      const names = panelists.filter((item) => schedule.panelistIds.includes(item.id)).map((item) => item.name);
      const matches = [group?.groupName, schedule.projectTitle, schedule.defenseDate, room?.name, schedule.status, ...names]
        .join(" ").toLowerCase().includes(term);
      return matches && (status === "All" || schedule.status === status.toLowerCase());
    })
    .sort((a, b) => `${a.defenseDate}${a.startTime}`.localeCompare(`${b.defenseDate}${b.startTime}`));

  document.getElementById("scheduleCount").textContent =
    `${records.length} defense schedule${records.length === 1 ? "" : "s"}`;
  tableBody.innerHTML = records.length
    ? records.map((schedule) => {
        const group = groups.find((item) => item.id === schedule.studentGroupId);
        const room = rooms.find((item) => item.id === schedule.roomId);
        const names = panelists.filter((item) => schedule.panelistIds.includes(item.id)).map((item) => item.name);
        return `<tr class="border-t text-sm">
          <td class="px-5 py-4"><p class="font-bold">${formatDate(schedule.defenseDate)}</p><p class="text-xs text-slate-500">${formatTime(schedule.startTime)} - ${formatTime(schedule.endTime)}</p></td>
          <td class="px-5 py-4"><p class="font-bold">${group?.groupName || "Unknown"}</p><p class="text-xs text-slate-500">${schedule.projectTitle}</p></td>
          <td class="px-5 py-4">${room?.name || "Unknown"}</td>
          <td class="px-5 py-4">${names.join(", ")}</td>
          <td class="px-5 py-4"><span class="status-badge status-${schedule.status}">${schedule.status}</span></td>
          <td class="px-5 py-4">${schedule.status === "draft"
            ? `<button type="button" class="edit-schedule rounded-md border px-3 py-1.5 text-xs font-bold" data-id="${schedule.id}">Edit</button>
               <button type="button" class="cancel-schedule rounded-md border px-3 py-1.5 text-xs font-bold text-red-600" data-id="${schedule.id}">Cancel</button>`
            : '<span class="text-xs text-slate-400">No actions</span>'}</td>
        </tr>`;
      }).join("")
    : '<tr><td colspan="7" class="px-5 py-10 text-center text-slate-500">No defense schedules match.</td></tr>';
}

function openModal(schedule = null) {
  form.reset();
  formNotice.classList.add("hidden");
  editingId = schedule ? schedule.id : null;
  document.getElementById("scheduleModalTitle").textContent = schedule ? "Edit Defense Schedule" : "Create Defense Schedule";
  if (schedule) {
    groupInput.value = String(schedule.studentGroupId);
    dateInput.value = schedule.defenseDate;
    startInput.value = schedule.startTime;
    endInput.value = schedule.endTime;
    roomInput.value = String(schedule.roomId);
    panelistInputs.querySelectorAll("input").forEach((checkbox) =>
      checkbox.checked = schedule.panelistIds.includes(Number(checkbox.value))
    );
  }
  modal.classList.remove("is-hidden");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const selectedPanelists = [...panelistInputs.querySelectorAll("input:checked")].map((checkbox) => Number(checkbox.value));
  if (!groupInput.value || !dateInput.value || !startInput.value || !endInput.value ||
      !roomInput.value || selectedPanelists.length === 0 || endInput.value <= startInput.value) {
    showNotice("Complete all fields and ensure the end time is later than the start time.");
    return;
  }
  const group = groups.find((item) => item.id === Number(groupInput.value));
  const body = JSON.stringify({
    studentGroupId: Number(groupInput.value),
    projectTitle: group.projectTitle,
    defenseDate: dateInput.value,
    startTime: startInput.value,
    endTime: endInput.value,
    roomId: Number(roomInput.value),
    panelistIds: selectedPanelists,
  });

  try {
    if (editingId) {
      await window.CapstoneApi.request(`/schedules/${editingId}`, { method: "PUT", body });
    } else {
      await window.CapstoneApi.request("/schedules", { method: "POST", body });
    }
    modal.classList.add("is-hidden");
    await loadOptions();
  } catch (error) {
    showNotice(error.message);
  }
});

tableBody.addEventListener("click", async (event) => {
  const edit = event.target.closest(".edit-schedule");
  const cancel = event.target.closest(".cancel-schedule");
  if (edit) openModal(schedules.find((schedule) => schedule.id === Number(edit.dataset.id)));
  if (cancel) {
    if (!window.confirm("Cancel this draft schedule?")) return;
    try {
      await window.CapstoneApi.request(`/schedules/${cancel.dataset.id}/cancel`, { method: "PATCH" });
      await loadOptions();
    } catch (error) {
      showNotice(error.message);
    }
  }
});

document.getElementById("addScheduleButton").addEventListener("click", () => openModal());
document.getElementById("closeScheduleModal").addEventListener("click", () => modal.classList.add("is-hidden"));
document.getElementById("cancelScheduleModal").addEventListener("click", () => modal.classList.add("is-hidden"));
searchInput.addEventListener("input", renderSchedules);
statusFilter.addEventListener("change", renderSchedules);
loadOptions().catch((error) => showNotice(error.message));
