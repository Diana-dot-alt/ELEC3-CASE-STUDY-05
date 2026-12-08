const currentPanelist = "Dr. Maria Santos";

const availabilityRecords = [
  { date: "2026-12-15", start: "08:00", end: "12:00", status: "Available" },
  { date: "2026-12-16", start: "13:00", end: "17:00", status: "Available" },
  { date: "2026-12-18", start: "10:00", end: "12:00", status: "Unavailable" }
];

const assignedSessions = [
  {
    id: 1,
    date: "2026-12-15",
    start: "09:00",
    end: "10:00",
    room: "Room 301",
    group: "GreenTech",
    project: "Smart Urban Farming",
    panelists: ["Dr. Maria Santos", "Engr. John Reyes"],
    status: "Published"
  },
  {
    id: 2,
    date: "2026-12-16",
    start: "13:30",
    end: "14:30",
    room: "Engineering Lab",
    group: "SafeCampus",
    project: "Campus Emergency Response",
    panelists: ["Dr. Maria Santos", "Dr. Carlo Dela Cruz"],
    status: "Published"
  },
  {
    id: 3,
    date: "2026-12-19",
    start: "10:00",
    end: "11:00",
    room: "Room 302",
    group: "CodeCrafters",
    project: "Student Attendance Tracker",
    panelists: ["Dr. Maria Santos", "Prof. Ana Mendoza"],
    status: "Draft"
  }
];

const searchInput = document.getElementById("panelistScheduleSearch");
const statusFilter = document.getElementById("panelistScheduleStatus");
const tableBody = document.getElementById("panelistScheduleTableBody");
const detailsModal = document.getElementById("panelistDetailsModal");

function formatDate(value) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(new Date(`${value}T00:00:00`));
}

function formatTime(value) {
  const [hourValue, minute] = value.split(":").map(Number);
  return `${hourValue % 12 || 12}:${String(minute).padStart(2, "0")} ${
    hourValue >= 12 ? "PM" : "AM"
  }`;
}

function renderAvailability() {
  document.getElementById("availabilityCount").textContent =
    `${availabilityRecords.length} availability records`;
  document.getElementById("availabilityTableBody").innerHTML =
    availabilityRecords.map((record) => `
      <tr class="border-t border-slate-100 text-sm">
        <td class="px-5 py-4 font-bold text-slate-900">${formatDate(record.date)}</td>
        <td class="px-5 py-4">${formatTime(record.start)} - ${formatTime(record.end)}</td>
        <td class="px-5 py-4">
          <span class="rounded-full px-2.5 py-1 text-xs font-bold ${
            record.status === "Available"
              ? "bg-emerald-50 text-emerald-700"
              : "bg-slate-100 text-slate-600"
          }">${record.status}</span>
        </td>
      </tr>
    `).join("");
}

function renderSessions() {
  const searchTerm = searchInput.value.trim().toLowerCase();
  const statusTerm = statusFilter.value;
  const records = assignedSessions
    .filter((session) => {
      const matchesSearch = [
        session.date,
        session.group,
        session.project,
        session.room,
        ...session.panelists
      ].join(" ").toLowerCase().includes(searchTerm);
      const matchesStatus =
        statusTerm === "All" || session.status === statusTerm;
      return matchesSearch && matchesStatus;
    })
    .sort((first, second) =>
      `${first.date}${first.start}`.localeCompare(
        `${second.date}${second.start}`
      )
    );

  document.getElementById("assignedCount").textContent =
    `${records.length} assigned defense${records.length === 1 ? "" : "s"}`;

  if (records.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="px-5 py-10 text-center text-sm text-slate-500">
          No assigned defenses match the selected filters.
        </td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = records.map((session) => `
    <tr class="border-t border-slate-100 text-sm text-slate-700">
      <td class="px-5 py-4 whitespace-nowrap">
        <p class="font-bold text-slate-900">${formatDate(session.date)}</p>
        <p class="mt-1 text-xs text-slate-500">${formatTime(session.start)} - ${formatTime(session.end)}</p>
      </td>
      <td class="px-5 py-4">
        <p class="font-bold text-slate-900">${session.group}</p>
        <p class="mt-1 text-xs text-slate-500">${session.project}</p>
      </td>
      <td class="px-5 py-4 whitespace-nowrap">${session.room}</td>
      <td class="px-5 py-4">${session.panelists.join(", ")}</td>
      <td class="px-5 py-4 whitespace-nowrap">
        <span class="status-badge ${
          session.status === "Published"
            ? "status-published"
            : "status-draft"
        }">${session.status}</span>
      </td>
      <td class="px-5 py-4">
        <button
          type="button"
          class="view-panelist-session rounded-md border border-slate-200 px-3 py-1.5 text-xs font-bold text-navy-700 hover:bg-slate-50"
          data-id="${session.id}"
        >
          View
        </button>
      </td>
    </tr>
  `).join("");
}

function openDetails(session) {
  document.getElementById("panelistDetailTitle").textContent =
    `${session.group} Defense Details`;
  document.getElementById("panelistDetailDate").textContent =
    `${formatDate(session.date)} | ${formatTime(session.start)} - ${formatTime(session.end)}`;
  document.getElementById("panelistDetailRoom").textContent = session.room;
  document.getElementById("panelistDetailProject").textContent =
    `${session.group} - ${session.project}`;
  document.getElementById("panelistDetailPanelists").textContent =
    session.panelists.join(", ");
  document.getElementById("panelistDetailStatus").textContent =
    session.status;
  detailsModal.classList.remove("is-hidden");
}

tableBody.addEventListener("click", (event) => {
  const viewButton = event.target.closest(".view-panelist-session");
  if (viewButton) {
    const session = assignedSessions.find(
      (item) => item.id === Number(viewButton.dataset.id)
    );
    openDetails(session);
  }
});

document.getElementById("closePanelistDetails").addEventListener("click", () => {
  detailsModal.classList.add("is-hidden");
});
detailsModal.addEventListener("click", (event) => {
  if (event.target === detailsModal) {
    detailsModal.classList.add("is-hidden");
  }
});

searchInput.addEventListener("input", renderSessions);
statusFilter.addEventListener("change", renderSessions);

document.getElementById("panelistName").textContent = currentPanelist;
document.getElementById("upcomingCount").textContent =
  assignedSessions.filter((session) => session.status === "Published").length;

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

renderAvailability();
renderSessions();
