const currentPanelist = "Dr. Maria Santos";

const publishedAssignedSessions = [
  {
    id: 1,
    date: "2026-12-15",
    start: "09:00",
    end: "10:00",
    room: "Room 301",
    group: "GreenTech",
    project: "Smart Urban Farming",
    panelists: ["Dr. Maria Santos", "Engr. John Reyes"]
  },
  {
    id: 2,
    date: "2026-12-16",
    start: "13:30",
    end: "14:30",
    room: "Engineering Lab",
    group: "SafeCampus",
    project: "Campus Emergency Response",
    panelists: ["Dr. Maria Santos", "Dr. Carlo Dela Cruz"]
  }
];

const panelistSelect = document.getElementById("printPanelistSelect");
const tableBody = document.getElementById("printScheduleTableBody");
const printName = document.getElementById("printPanelistName");
const printDepartment = document.getElementById("printPanelistDepartment");
const printCount = document.getElementById("printScheduleCount");

const panelists = [
  { name: "Dr. Maria Santos", department: "College of Computing" },
  { name: "Engr. John Reyes", department: "Electrical Engineering" },
  { name: "Prof. Ana Mendoza", department: "Information Technology" },
  { name: "Dr. Carlo Dela Cruz", department: "Computer Science" }
];

panelists.forEach((panelist) =>
  panelistSelect.append(new Option(panelist.name, panelist.name))
);

function formatDate(value) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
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

function getSelectedPanelist() {
  return (
    panelists.find(
      (panelist) => panelist.name === panelistSelect.value
    ) || panelists[0]
  );
}

function renderPrintSchedule() {
  const selectedPanelist = getSelectedPanelist();
  const records =
    selectedPanelist.name === currentPanelist
      ? publishedAssignedSessions
      : publishedAssignedSessions.filter((session) =>
          session.panelists.includes(selectedPanelist.name)
        );

  printName.textContent = selectedPanelist.name;
  printDepartment.textContent = selectedPanelist.department;
  printCount.textContent =
    `${records.length} published defense${records.length === 1 ? "" : "s"}`;

  if (records.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="px-4 py-10 text-center text-sm text-slate-500">
          No published defenses are assigned to this panelist.
        </td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = records
    .sort((first, second) =>
      `${first.date}${first.start}`.localeCompare(
        `${second.date}${second.start}`
      )
    )
    .map((session) => `
      <tr class="border-t border-slate-200 text-sm">
        <td class="px-4 py-4 font-bold">${formatDate(session.date)}</td>
        <td class="px-4 py-4 whitespace-nowrap">${formatTime(session.start)} - ${formatTime(session.end)}</td>
        <td class="px-4 py-4 whitespace-nowrap">${session.room}</td>
        <td class="px-4 py-4">
          <p class="font-bold">${session.group}</p>
          <p class="mt-1 text-xs">${session.project}</p>
        </td>
        <td class="px-4 py-4">${session.panelists.join(", ")}</td>
      </tr>
    `)
    .join("");
}

panelistSelect.addEventListener("change", renderPrintSchedule);

document.getElementById("printScheduleButton").addEventListener("click", () => {
  window.print();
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

renderPrintSchedule();
