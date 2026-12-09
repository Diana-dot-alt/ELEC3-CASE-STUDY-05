const tableBody = document.getElementById("printScheduleTableBody");
const printName = document.getElementById("printPanelistName");
const printDepartment = document.getElementById("printPanelistDepartment");
const printCount = document.getElementById("printScheduleCount");
const user = window.CapstoneApi.getUser();
let sessions = [];

function formatDate(value) {
  const dateValue = String(value || "");
  const dateParts = dateValue.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const date = dateParts
    ? new Date(
        Number(dateParts[1]),
        Number(dateParts[2]) - 1,
        Number(dateParts[3])
      )
    : new Date(value);

  if (Number.isNaN(date.getTime())) {
    console.error("Invalid schedule date:", value);
    return "Invalid date";
  }

  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}
function formatTime(value) {
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

async function loadSchedule() {
  if (!user?.panelistId) {
    tableBody.innerHTML = '<tr><td colspan="5" class="px-4 py-10 text-center text-red-600">Sign in with a panelist account to print your schedule.</td></tr>';
    return;
  }

  try {
    sessions = await window.CapstoneApi.request(`/panelists/${user.panelistId}/schedule`);
    printName.textContent = user.name;
    printDepartment.textContent = "Panelist";
    printCount.textContent =
      `${sessions.length} published defense${sessions.length === 1 ? "" : "s"}`;
    render();
  } catch (error) {
    tableBody.innerHTML = `<tr><td colspan="5" class="px-4 py-10 text-center text-red-600">${error.message}</td></tr>`;
  }
}

function render() {
  const records = [...sessions].sort((first, second) =>
    `${first.defenseDate}${first.startTime}`.localeCompare(
      `${second.defenseDate}${second.startTime}`
    )
  );
  tableBody.innerHTML = records.length
    ? records.map((session) => `<tr class="border-t border-slate-200 text-sm">
        <td class="border border-slate-200 px-4 py-4 font-bold">${formatDate(session.defenseDate)}</td>
        <td class="border border-slate-200 px-4 py-4 whitespace-nowrap">${formatTime(session.startTime)} - ${formatTime(session.endTime)}</td>
        <td class="border border-slate-200 px-4 py-4 whitespace-nowrap">${session.room?.name || "Not assigned"}</td>
        <td class="border border-slate-200 px-4 py-4"><p class="font-bold">${session.studentGroup?.groupName || "Group"}</p><p class="mt-1 text-xs">${session.projectTitle}</p></td>
        <td class="border border-slate-200 px-4 py-4">${[user.name, ...(session.otherAssignedPanelists || []).map((panelist) => panelist.name)].join(", ")}</td>
      </tr>`).join("")
    : '<tr><td colspan="5" class="px-4 py-10 text-center text-sm text-slate-500">No published defenses are assigned to you.</td></tr>';
}

document.getElementById("printScheduleButton").addEventListener("click", () => window.print());
loadSchedule();
