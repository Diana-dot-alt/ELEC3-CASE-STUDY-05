const tableBody = document.getElementById("scheduleTableBody");
const searchInput = document.getElementById("scheduleSearch");
const detailsModal = document.getElementById("scheduleDetailsModal");
let schedules = [];

function formatDate(value) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00`));
}

function formatTime(value) {
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

function render(records) {
  tableBody.innerHTML = records.length
    ? records.map((schedule) => {
        const group = schedule.studentGroup?.groupName || `Group ${schedule.studentGroupId}`;
        const room = schedule.room?.name || `Room ${schedule.roomId}`;
        return `<tr class="border-t border-slate-100 text-sm text-slate-700">
          <td class="px-5 py-4 whitespace-nowrap"><p class="font-semibold text-slate-900">${formatDate(schedule.defenseDate)}</p><p class="text-xs text-slate-500">${formatTime(schedule.startTime)} - ${formatTime(schedule.endTime)}</p></td>
          <td class="px-5 py-4 font-semibold text-slate-900">${group}</td>
          <td class="px-5 py-4">${schedule.projectTitle}</td>
          <td class="px-5 py-4">${room}</td>
          <td class="px-5 py-4"><span class="status-badge status-${schedule.status.toLowerCase()}">${schedule.status}</span></td>
          <td class="px-5 py-4"><button type="button" class="view-schedule rounded-md border px-3 py-1.5 text-xs font-bold" data-id="${schedule.id}">View</button></td>
        </tr>`;
      }).join("")
    : '<tr><td colspan="6" class="px-5 py-10 text-center text-sm text-slate-500">No defense schedules match your search.</td></tr>';
}

function openScheduleDetails(schedule) {
  const groupName = schedule.studentGroup?.groupName || `Group ${schedule.studentGroupId}`;
  document.getElementById("scheduleDetailTitle").textContent = `${groupName} Defense Schedule`;
  document.getElementById("scheduleDetailGroup").textContent = groupName;
  document.getElementById("scheduleDetailProject").textContent = schedule.projectTitle;
  document.getElementById("scheduleDetailDateTime").textContent =
    `${formatDate(schedule.defenseDate)} | ${formatTime(schedule.startTime)} - ${formatTime(schedule.endTime)}`;
  document.getElementById("scheduleDetailRoom").textContent =
    schedule.room?.name || `Room ${schedule.roomId}`;
  document.getElementById("scheduleDetailPanelists").textContent =
    schedule.panelists.map((panelist) => panelist.name).join(", ") || "No panelists assigned";
  document.getElementById("scheduleDetailStatus").textContent =
    schedule.status.charAt(0).toUpperCase() + schedule.status.slice(1);
  detailsModal.classList.remove("is-hidden");
}

async function loadDashboard() {
  try {
    const [panelists, groups, rooms, allSchedules] = await Promise.all([
      window.CapstoneApi.request("/panelists"),
      window.CapstoneApi.request("/groups"),
      window.CapstoneApi.request("/rooms"),
      window.CapstoneApi.request("/schedules"),
    ]);

    schedules = allSchedules.map((schedule) => ({
      ...schedule,
      studentGroup: groups.find((group) => group.id === schedule.studentGroupId),
      room: rooms.find((room) => room.id === schedule.roomId),
      panelists: panelists.filter((panelist) =>
        schedule.panelistIds.map(Number).includes(Number(panelist.id))
      ),
    }));
    document.getElementById("totalPanelists").textContent = panelists.length;
    document.getElementById("totalGroups").textContent = groups.length;
    document.getElementById("totalRooms").textContent = rooms.length;
    document.getElementById("draftSessions").textContent =
      schedules.filter((schedule) => schedule.status === "draft").length;
    document.getElementById("publishedSessions").textContent =
      schedules.filter((schedule) => schedule.status === "published").length;

    render(schedules);
  } catch (error) {
    tableBody.innerHTML = `<tr><td colspan="6" class="px-5 py-10 text-center text-red-600">${error.message}</td></tr>`;
  }
}

tableBody.addEventListener("click", (event) => {
  const viewButton = event.target.closest(".view-schedule");
  if (!viewButton) return;

  const schedule = schedules.find((item) => item.id === Number(viewButton.dataset.id));
  if (schedule) openScheduleDetails(schedule);
});

document.getElementById("closeScheduleDetails").addEventListener("click", () => {
  detailsModal.classList.add("is-hidden");
});
detailsModal.addEventListener("click", (event) => {
  if (event.target === detailsModal) detailsModal.classList.add("is-hidden");
});

searchInput.addEventListener("input", () => {
  const term = searchInput.value.trim().toLowerCase();
  render(schedules.filter((schedule) =>
    [
      schedule.defenseDate,
      schedule.startTime,
      schedule.projectTitle,
      schedule.status,
      schedule.studentGroup?.groupName,
      schedule.room?.name,
    ].join(" ").toLowerCase().includes(term)
  ));
});

document.getElementById("currentYear").textContent = new Date().getFullYear();
loadDashboard();
