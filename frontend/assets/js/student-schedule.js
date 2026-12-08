const studentGroups = [
  { id: 1, groupName: "GreenTech", projectTitle: "Smart Urban Farming", representative: "Juan Dela Cruz" },
  { id: 2, groupName: "CodeCrafters", projectTitle: "Student Attendance Tracker", representative: "Angela Reyes" },
  { id: 3, groupName: "HealthWise", projectTitle: "Community Health Monitor", representative: "Nina Garcia" },
  { id: 4, groupName: "SafeCampus", projectTitle: "Campus Emergency Response", representative: "Oscar Mendoza" }
];

const publishedSchedules = [
  {
    id: 1,
    groupName: "GreenTech",
    projectTitle: "Smart Urban Farming",
    representative: "Juan Dela Cruz",
    date: "2026-12-15",
    start: "09:00",
    end: "10:00",
    room: "Room 301",
    panelists: ["Dr. Maria Santos", "Engr. John Reyes"]
  },
  {
    id: 2,
    groupName: "SafeCampus",
    projectTitle: "Campus Emergency Response",
    representative: "Oscar Mendoza",
    date: "2026-12-16",
    start: "13:30",
    end: "14:30",
    room: "Engineering Lab",
    panelists: ["Dr. Maria Santos", "Dr. Carlo Dela Cruz"]
  },
  {
    id: 3,
    groupName: "CodeCrafters",
    projectTitle: "Student Attendance Tracker",
    representative: "Angela Reyes",
    date: "2026-12-19",
    start: "10:00",
    end: "11:00",
    room: "Room 302",
    panelists: ["Dr. Maria Santos", "Prof. Ana Mendoza"]
  }
];

const groupSelect = document.getElementById("studentGroupSelect");
const tableBody = document.getElementById("studentScheduleTableBody");
const detailsModal = document.getElementById("studentDetailsModal");

studentGroups.forEach((group) =>
  groupSelect.append(new Option(group.groupName, group.groupName))
);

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

function renderSchedules() {
  const selectedGroup = groupSelect.value;
  const records = publishedSchedules
    .filter((schedule) =>
      selectedGroup === "All" ||
      schedule.groupName === selectedGroup
    )
    .sort((first, second) =>
      `${first.date}${first.start}`.localeCompare(
        `${second.date}${second.start}`
      )
    );

  document.getElementById("studentScheduleCount").textContent =
    `${records.length} published defense${records.length === 1 ? "" : "s"}`;

  if (records.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="5" class="px-5 py-10 text-center text-sm text-slate-500">
          No published defense schedule is available for this student group.
        </td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = records.map((schedule) => `
    <tr class="border-t border-slate-100 text-sm text-slate-700">
      <td class="px-5 py-4">
        <p class="font-bold text-slate-900">${schedule.groupName}</p>
        <p class="mt-1 text-xs text-slate-500">${schedule.projectTitle}</p>
      </td>
      <td class="px-5 py-4 whitespace-nowrap">
        <p class="font-bold text-slate-900">${formatDate(schedule.date)}</p>
        <p class="mt-1 text-xs text-slate-500">${formatTime(schedule.start)} - ${formatTime(schedule.end)}</p>
      </td>
      <td class="px-5 py-4 whitespace-nowrap">${schedule.room}</td>
      <td class="px-5 py-4">${schedule.panelists.join(", ")}</td>
      <td class="px-5 py-4">
        <button
          type="button"
          class="view-student-schedule rounded-md border border-slate-200 px-3 py-1.5 text-xs font-bold text-navy-700 hover:bg-slate-50"
          data-id="${schedule.id}"
        >
          View
        </button>
      </td>
    </tr>
  `).join("");
}

function openDetails(schedule) {
  document.getElementById("studentDetailTitle").textContent =
    `${schedule.groupName} Published Defense`;
  document.getElementById("studentDetailDate").textContent =
    `${formatDate(schedule.date)} | ${formatTime(schedule.start)} - ${formatTime(schedule.end)}`;
  document.getElementById("studentDetailRoom").textContent = schedule.room;
  document.getElementById("studentDetailProject").textContent =
    schedule.projectTitle;
  document.getElementById("studentDetailRepresentative").textContent =
    schedule.representative;
  document.getElementById("studentDetailPanelists").textContent =
    schedule.panelists.join(", ");
  detailsModal.classList.remove("is-hidden");
}

groupSelect.addEventListener("change", renderSchedules);
tableBody.addEventListener("click", (event) => {
  const viewButton = event.target.closest(".view-student-schedule");
  if (viewButton) {
    const schedule = publishedSchedules.find(
      (item) => item.id === Number(viewButton.dataset.id)
    );
    openDetails(schedule);
  }
});

document
  .getElementById("closeStudentDetails")
  .addEventListener("click", () => detailsModal.classList.add("is-hidden"));
detailsModal.addEventListener("click", (event) => {
  if (event.target === detailsModal) {
    detailsModal.classList.add("is-hidden");
  }
});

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
