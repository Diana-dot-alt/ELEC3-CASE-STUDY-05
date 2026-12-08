const tableBody = document.getElementById("studentScheduleTableBody");
const detailsModal = document.getElementById("studentDetailsModal");
let sessions = [];

function formatDate(value) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
    .format(new Date(`${value}T00:00:00`));
}
function formatTime(value) {
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

async function loadSchedule() {
  const user = window.CapstoneApi.getUser();
  if (!user?.studentGroupId) {
    tableBody.innerHTML = '<tr><td colspan="5" class="px-5 py-10 text-center text-red-600">No linked student group was found. Sign in with a student account.</td></tr>';
    return;
  }

  try {
    sessions = await window.CapstoneApi.request(`/groups/${user.studentGroupId}/schedule`);
    document.getElementById("studentScheduleCount").textContent =
      `${sessions.length} published defense${sessions.length === 1 ? "" : "s"}`;
    render();
  } catch (error) {
    tableBody.innerHTML = `<tr><td colspan="5" class="px-5 py-10 text-center text-red-600">${error.message}</td></tr>`;
  }
}

function render() {
  tableBody.innerHTML = sessions.length
    ? sessions.map((session) => `<tr class="border-t text-sm">
        <td class="px-5 py-4"><p class="font-bold">${session.studentGroup?.groupName || "Your Group"}</p><p class="text-xs text-slate-500">${session.projectTitle}</p></td>
        <td class="px-5 py-4"><p class="font-bold">${formatDate(session.defenseDate)}</p><p class="text-xs text-slate-500">${formatTime(session.startTime)} - ${formatTime(session.endTime)}</p></td>
        <td class="px-5 py-4">${session.room?.name || "Not assigned"}</td>
        <td class="px-5 py-4">${(session.panelists || []).map((panelist) => panelist.name).join(", ")}</td>
        <td class="px-5 py-4"><button type="button" class="view-student-schedule rounded-md border px-3 py-1.5 text-xs font-bold" data-id="${session.id}">View</button></td>
      </tr>`).join("")
    : '<tr><td colspan="5" class="px-5 py-10 text-center text-slate-500">No published defense schedule is available for your group.</td></tr>';
}

function openDetails(session) {
  document.getElementById("studentDetailTitle").textContent =
    `${session.studentGroup?.groupName || "Student Group"} Published Defense`;
  document.getElementById("studentDetailDate").textContent =
    `${formatDate(session.defenseDate)} | ${formatTime(session.startTime)} - ${formatTime(session.endTime)}`;
  document.getElementById("studentDetailRoom").textContent =
    session.room?.name || "Not assigned";
  document.getElementById("studentDetailProject").textContent = session.projectTitle;
  document.getElementById("studentDetailRepresentative").textContent =
    session.studentGroup?.representativeName || "Not provided";
  document.getElementById("studentDetailPanelists").textContent =
    (session.panelists || []).map((panelist) => panelist.name).join(", ");
  detailsModal.classList.remove("is-hidden");
}

tableBody.addEventListener("click", (event) => {
  const button = event.target.closest(".view-student-schedule");
  if (button) {
    const session = sessions.find((item) => item.id === Number(button.dataset.id));
    if (session) openDetails(session);
  }
});
document.getElementById("closeStudentDetails").addEventListener("click", () =>
  detailsModal.classList.add("is-hidden")
);
detailsModal.addEventListener("click", (event) => {
  if (event.target === detailsModal) detailsModal.classList.add("is-hidden");
});

loadSchedule();
