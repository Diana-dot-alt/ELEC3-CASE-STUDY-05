
const tableBody = document.getElementById("panelistScheduleTableBody");
const searchInput = document.getElementById("panelistScheduleSearch");
const detailsModal = document.getElementById("panelistDetailsModal");

let sessions = [];
let availabilityRecords = [];
let currentUser = null;

// DATE FORMATTER
function formatDate(value) {
  if (!value) return "Invalid date";

  let date;

  // Supports YYYY-MM-DD and ISO timestamps
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (match) {
    date = new Date(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3])
    );
  } else {
    date = new Date(value);
  }

  if (Number.isNaN(date.getTime())) {
    console.error("Invalid date value:", value);
    return "Invalid date";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(date);
}

// TIME FORMATTER
function formatTime(value) {
  if (!value) return "Invalid time";

  const time = String(value).trim();
  const match = time.match(/^(\d{1,2}):(\d{2})(?::\d{2})?/);

  if (!match) {
    console.error("Invalid time value:", value);
    return time;
  }

  const hour = Number(match[1]);
  const minute = Number(match[2]);

  if (hour > 23 || minute > 59) {
    console.error("Invalid time value:", value);
    return "Invalid time";
  }

  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${
    hour >= 12 ? "PM" : "AM"
  }`;
}

// LOAD DASHBOARD
async function loadDashboard() {
  currentUser = window.CapstoneApi.getUser();

  if (!currentUser?.panelistId) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="px-5 py-10 text-center text-red-600">
          No linked panelist account was found.
        </td>
      </tr>
    `;
    return;
  }

  try {
    [sessions, availabilityRecords] = await Promise.all([
      window.CapstoneApi.request(
        `/panelists/${currentUser.panelistId}/schedule`
      ),
      window.CapstoneApi.request("/availability")
    ]);

    document.getElementById("assignedCount").textContent =
      `${sessions.length} assigned defense${sessions.length === 1 ? "" : "s"}`;

    const now = new Date();
    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
    document.getElementById("upcomingCount").textContent = sessions.filter(
      (session) => String(session.defenseDate).slice(0, 10) >= today
    ).length;

    document.getElementById("panelistName").textContent =
      currentUser.name || "Panelist";

    renderAvailability();
    renderSessions();

  } catch (error) {
    console.error("Dashboard loading error:", error);

    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="px-5 py-10 text-center text-red-600">
          ${error.message}
        </td>
      </tr>
    `;
  }
}

// RENDER AVAILABILITY
function renderAvailability() {
  document.getElementById("availabilityCount").textContent =
    `${availabilityRecords.length} record${availabilityRecords.length === 1 ? "" : "s"}`;

  document.getElementById("availabilityTableBody").innerHTML =
    availabilityRecords.map((record) => `
      <tr class="border-t border-slate-100 text-sm">
        <td class="px-5 py-4 font-bold">
          ${formatDate(record.date)}
        </td>

        <td class="px-5 py-4">
          ${formatTime(record.startTime)} - ${formatTime(record.endTime)}
        </td>

        <td class="px-5 py-4">
          <span class="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
            Available
          </span>
        </td>
      </tr>
    `).join("") ||
    `
      <tr>
        <td colspan="3" class="px-5 py-8 text-center text-sm text-slate-500">
          No availability submitted.
        </td>
      </tr>
    `;
}

function getStudentNames(session) {
  const group = session.studentGroup;
  const names = [
    group?.representativeName,
    ...(Array.isArray(group?.members) ? group.members : []),
  ];
  const uniqueNames = new Map();

  names.forEach((value) => {
    if (typeof value !== "string" || !value.trim()) return;

    const name = value.trim();
    const key = name.toLocaleLowerCase();
    if (!uniqueNames.has(key)) uniqueNames.set(key, name);
  });

  return [...uniqueNames.values()];
}

// RENDER ASSIGNED SESSIONS
function renderSessions() {
  const term = searchInput.value.trim().toLowerCase();

  const records = sessions.filter((session) => {
    const searchText = [
      session.defenseDate,
      session.studentGroup?.groupName,
      session.projectTitle,
      session.room?.name,
      getStudentNames(session).join(" "),
    ].join(" ").toLowerCase();

    return searchText.includes(term);
  });

  tableBody.innerHTML = records.length
    ? records.map((session) => {
        const otherPanelists = session.otherAssignedPanelists || [];
      const studentNames = getStudentNames(session);

        return `
          <tr class="border-t text-sm">

            <td class="px-5 py-4">
              <p class="font-bold">
                ${formatDate(session.defenseDate)}
              </p>

              <p class="text-xs text-slate-500">
                ${formatTime(session.startTime)} -
                ${formatTime(session.endTime)}
              </p>
            </td>

            <td class="px-5 py-4">
              <p class="font-bold">
                ${session.studentGroup?.groupName || "Unknown"}
              </p>

              <p class="text-xs text-slate-500">
                ${session.projectTitle || "No project title"}
              </p>

              <p class="mt-1 text-xs text-slate-500">
                Students: ${studentNames.join(", ") || "No names available"}
              </p>
            </td>

            <td class="px-5 py-4">
              ${session.room?.name || "Unknown"}
            </td>

            <td class="px-5 py-4">
              ${[
                currentUser.name || "Panelist",
                ...otherPanelists.map((panelist) => panelist.name)
              ].join(", ")}
            </td>

            <td class="px-5 py-4">
              <span class="status-badge status-published">
                Published
              </span>
            </td>

            <td class="px-5 py-4">
              <button
                type="button"
                class="view-panelist-session rounded-md border px-3 py-1.5 text-xs font-bold"
                data-id="${session.id}"
              >
                View
              </button>
            </td>

          </tr>
        `;
      }).join("")
    : `
      <tr>
        <td colspan="6" class="px-5 py-10 text-center text-slate-500">
          No assigned published defenses.
        </td>
      </tr>
    `;
}

// VIEW SESSION DETAILS
function openSessionDetails(session) {
  const otherPanelists = session.otherAssignedPanelists || [];

  document.getElementById("panelistDetailTitle").textContent =
    `${session.studentGroup?.groupName || "Defense"} Details`;

  document.getElementById("panelistDetailDate").textContent =
    `${formatDate(session.defenseDate)} | ${formatTime(session.startTime)} - ${formatTime(session.endTime)}`;

  document.getElementById("panelistDetailRoom").textContent =
    session.room?.name || "Not assigned";

  document.getElementById("panelistDetailProject").textContent =
    `${session.studentGroup?.groupName || ""} - ${session.projectTitle || ""}`;

  document.getElementById("panelistDetailStudents").textContent =
    getStudentNames(session).join(", ") || "No names available";

  document.getElementById("panelistDetailPanelists").textContent =
    [
      currentUser.name || "Panelist",
      ...otherPanelists.map((panelist) => panelist.name)
    ].join(", ");

  document.getElementById("panelistDetailStatus").textContent =
    "Published";

  detailsModal.classList.remove("is-hidden");
}

// TABLE BUTTON EVENTS
tableBody.addEventListener("click", (event) => {
  const button = event.target.closest(".view-panelist-session");

  if (button) {
    const session = sessions.find(
      (item) => String(item.id) === button.dataset.id
    );

    if (session) {
      openSessionDetails(session);
    }
  }
});

// CLOSE DETAILS MODAL
document.getElementById("closePanelistDetails").addEventListener("click", () => {
  detailsModal.classList.add("is-hidden");
});

detailsModal.addEventListener("click", (event) => {
  if (event.target === detailsModal) {
    detailsModal.classList.add("is-hidden");
  }
});

// SEARCH
searchInput.addEventListener("input", renderSessions);

// INITIALIZE
loadDashboard();
