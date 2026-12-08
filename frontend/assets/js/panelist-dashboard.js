const tableBody = document.getElementById("panelistScheduleTableBody");
const searchInput = document.getElementById("panelistScheduleSearch");
const detailsModal = document.getElementById("panelistDetailsModal");
let sessions = [];
let availabilityRecords = [];
let currentUser = null;

function formatDate(value) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
    .format(new Date(`${value}T00:00:00`));
}
function formatTime(value) {
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

async function loadDashboard() {
  currentUser = window.CapstoneApi.getUser();
  if (!currentUser?.panelistId) {
    tableBody.innerHTML = '<tr><td colspan="6" class="px-5 py-10 text-center text-red-600">No linked panelist account was found.</td></tr>';
    return;
  }

  try {
    [sessions, availabilityRecords] = await Promise.all([
      window.CapstoneApi.request(`/panelists/${currentUser.panelistId}/schedule`),
      window.CapstoneApi.request("/availability"),
    ]);
    document.getElementById("assignedCount").textContent =
      `${sessions.length} assigned defense${sessions.length === 1 ? "" : "s"}`;
    document.getElementById("upcomingCount").textContent = sessions.length;
    document.getElementById("panelistName").textContent = currentUser.name;
    renderAvailability();
    renderSessions();
  } catch (error) {
    tableBody.innerHTML = `<tr><td colspan="6" class="px-5 py-10 text-center text-red-600">${error.message}</td></tr>`;
  }
}

function renderAvailability() {
  document.getElementById("availabilityCount").textContent =
    `${availabilityRecords.length} record${availabilityRecords.length === 1 ? "" : "s"}`;
  document.getElementById("availabilityTableBody").innerHTML =
    availabilityRecords.map((record) => `
      <tr class="border-t border-slate-100 text-sm">
        <td class="px-5 py-4 font-bold">${formatDate(record.date)}</td>
        <td class="px-5 py-4">${formatTime(record.startTime)} - ${formatTime(record.endTime)}</td>
        <td class="px-5 py-4"><span class="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">Available</span></td>
      </tr>
    `).join("") || '<tr><td colspan="3" class="px-5 py-8 text-center text-sm text-slate-500">No availability submitted.</td></tr>';
}

function renderSessions() {
  const term = searchInput.value.trim().toLowerCase();
  const records = sessions.filter((session) =>
    [session.defenseDate, session.studentGroup?.groupName, session.projectTitle, session.room?.name]
      .join(" ").toLowerCase().includes(term)
  );
  tableBody.innerHTML = records.length
    ? records.map((session) => `<tr class="border-t text-sm">
        <td class="px-5 py-4"><p class="font-bold">${formatDate(session.defenseDate)}</p><p class="text-xs text-slate-500">${formatTime(session.startTime)} - ${formatTime(session.endTime)}</p></td>
        <td class="px-5 py-4"><p class="font-bold">${session.studentGroup?.groupName || "Unknown"}</p><p class="text-xs text-slate-500">${session.projectTitle}</p></td>
        <td class="px-5 py-4">${session.room?.name || "Unknown"}</td>
        <td class="px-5 py-4">${[currentUser.name, ...session.otherAssignedPanelists.map((panelist) => panelist.name)].join(", ")}</td>
        <td class="px-5 py-4"><span class="status-badge status-published">Published</span></td>
        <td class="px-5 py-4"><button type="button" class="view-panelist-session rounded-md border px-3 py-1.5 text-xs font-bold" data-id="${session.id}">View</button></td>
      </tr>`).join("")
    : '<tr><td colspan="6" class="px-5 py-10 text-center text-slate-500">No assigned published defenses.</td></tr>';
}

function openSessionDetails(session) {
  document.getElementById("panelistDetailTitle").textContent =
    `${session.studentGroup?.groupName || "Defense"} Details`;
  document.getElementById("panelistDetailDate").textContent =
    `${formatDate(session.defenseDate)} | ${formatTime(session.startTime)} - ${formatTime(session.endTime)}`;
  document.getElementById("panelistDetailRoom").textContent =
    session.room?.name || "Not assigned";
  document.getElementById("panelistDetailProject").textContent =
    `${session.studentGroup?.groupName || ""} - ${session.projectTitle}`;
  document.getElementById("panelistDetailPanelists").textContent =
    [currentUser.name, ...session.otherAssignedPanelists.map((panelist) => panelist.name)].join(", ");
  document.getElementById("panelistDetailStatus").textContent = "Published";
  detailsModal.classList.remove("is-hidden");
}

tableBody.addEventListener("click", (event) => {
  const button = event.target.closest(".view-panelist-session");
  if (button) {
    const session = sessions.find((item) => item.id === Number(button.dataset.id));
    if (session) openSessionDetails(session);
  }
});
document.getElementById("closePanelistDetails").addEventListener("click", () =>
  detailsModal.classList.add("is-hidden")
);
detailsModal.addEventListener("click", (event) => {
  if (event.target === detailsModal) detailsModal.classList.add("is-hidden");
});
searchInput.addEventListener("input", renderSessions);
loadDashboard();
