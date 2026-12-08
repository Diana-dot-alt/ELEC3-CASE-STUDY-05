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
const existingTable = document.getElementById("existingConflictTable");
let groups = [];
let rooms = [];
let panelists = [];
let schedules = [];

function showResult(title, messages, isValid) {
  result.className = `${isValid ? "conflict-safe" : "conflict-warning"} mt-6 p-5`;
  resultTitle.textContent = title;
  resultList.replaceChildren(...messages.map((message) => {
    const item = document.createElement("li");
    item.textContent = message;
    return item;
  }));
  result.classList.remove("hidden");
}

function formatTime(value) {
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

function renderExistingSchedules() {
  existingTable.innerHTML = schedules.length
    ? schedules.map((schedule) => {
        const group = groups.find((item) => item.id === schedule.studentGroupId);
        const room = rooms.find((item) => item.id === schedule.roomId);
        const names = panelists
          .filter((item) => schedule.panelistIds.includes(item.id))
          .map((item) => item.name);
        return `<tr class="border-t text-sm">
          <td class="px-5 py-4">${schedule.defenseDate}, ${formatTime(schedule.startTime)} - ${formatTime(schedule.endTime)}</td>
          <td class="px-5 py-4">${group?.groupName || "Unknown"}</td>
          <td class="px-5 py-4">${room?.name || "Unknown"}</td>
          <td class="px-5 py-4">${names.join(", ")}</td>
          <td class="px-5 py-4">${schedule.status}</td>
        </tr>`;
      }).join("")
    : '<tr><td colspan="5" class="px-5 py-10 text-center text-sm text-slate-500">No schedules have been created.</td></tr>';
}

async function loadOptions() {
  try {
    [groups, rooms, panelists, schedules] = await Promise.all([
      window.CapstoneApi.request("/groups"),
      window.CapstoneApi.request("/rooms"),
      window.CapstoneApi.request("/panelists"),
      window.CapstoneApi.request("/schedules"),
    ]);

    groups.forEach((group) => groupInput.append(new Option(group.groupName, group.id)));
    rooms.filter((room) => room.status === "active")
      .forEach((room) => roomInput.append(new Option(room.name, room.id)));
    panelists.filter((panelist) => panelist.status === "active")
      .forEach((panelist) => {
        const label = document.createElement("label");
        label.className = "flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.value = panelist.id;
        checkbox.className = "h-4 w-4 accent-navy-700";
        label.append(checkbox, document.createTextNode(panelist.name));
        panelistInput.append(label);
      });
    renderExistingSchedules();
  } catch (error) {
    showResult("Unable to load scheduling data", [error.message], false);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const selectedPanelistIds = [...panelistInput.querySelectorAll("input:checked")]
    .map((checkbox) => Number(checkbox.value));

  if (!groupInput.value || !dateInput.value || !startInput.value ||
      !endInput.value || !roomInput.value || selectedPanelistIds.length === 0) {
    showResult("Complete the schedule details", [
      "Select a group, date, start and end time, room, and at least one panelist.",
    ], false);
    return;
  }

  const group = groups.find((item) => item.id === Number(groupInput.value));
  try {
    await window.CapstoneApi.request("/schedules/check-conflicts", {
      method: "POST",
      body: JSON.stringify({
        studentGroupId: Number(groupInput.value),
        projectTitle: group.projectTitle,
        defenseDate: dateInput.value,
        startTime: startInput.value,
        endTime: endInput.value,
        roomId: Number(roomInput.value),
        panelistIds: selectedPanelistIds,
      }),
    });
    showResult("No conflicts detected", [
      "Panelist availability and assignments, room booking, and student group schedule are clear.",
    ], true);
  } catch (error) {
    const details = error.payload?.errors?.length
      ? error.payload.errors
      : [error.message];
    showResult(
      error.status === 409 ? "Scheduling conflicts detected" : "Schedule could not be checked",
      details,
      false
    );
  }
});

loadOptions();
