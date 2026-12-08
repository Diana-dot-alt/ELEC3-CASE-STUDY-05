const tableBody = document.getElementById("reviewTableBody");
const searchInput = document.getElementById("reviewSearch");
const statusFilter = document.getElementById("reviewStatusFilter");
let schedules = [];
let groups = [];
let rooms = [];
let panelists = [];

function formatDate(value) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
    .format(new Date(`${value}T00:00:00`));
}
function formatTime(value) {
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}
function showNotice(message, isSuccess) {
  const notice = document.getElementById("publishingNotice");
  notice.className = isSuccess
    ? "mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
    : "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";
  notice.textContent = message;
  notice.classList.remove("hidden");
}

async function loadData() {
  try {
    [schedules, groups, rooms, panelists] = await Promise.all([
      window.CapstoneApi.request("/schedules/pending"),
      window.CapstoneApi.request("/groups"),
      window.CapstoneApi.request("/rooms"),
      window.CapstoneApi.request("/panelists"),
    ]);
    render();
  } catch (error) {
    showNotice(error.message, false);
  }
}

function render() {
  const term = searchInput.value.trim().toLowerCase();
  const records = schedules.filter((schedule) => {
    const group = groups.find((item) => item.id === schedule.studentGroupId);
    const room = rooms.find((item) => item.id === schedule.roomId);
    return [group?.groupName, schedule.projectTitle, schedule.defenseDate, room?.name, schedule.status]
      .join(" ").toLowerCase().includes(term);
  });

  document.getElementById("reviewCount").textContent =
    `${records.length} schedule${records.length === 1 ? "" : "s"}`;
  tableBody.innerHTML = records.length
    ? records.map((schedule) => {
        const group = groups.find((item) => item.id === schedule.studentGroupId);
        const room = rooms.find((item) => item.id === schedule.roomId);
        return `<tr class="border-t border-slate-100 text-sm">
          <td class="px-5 py-4"><p class="font-bold">${formatDate(schedule.defenseDate)}</p><p class="text-xs text-slate-500">${formatTime(schedule.startTime)} - ${formatTime(schedule.endTime)}</p></td>
          <td class="px-5 py-4"><p class="font-bold">${group?.groupName || "Unknown"}</p><p class="text-xs text-slate-500">${schedule.projectTitle}</p></td>
          <td class="px-5 py-4">${room?.name || "Unknown"}</td>
          <td class="px-5 py-4"><span class="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">Pending review</span></td>
          <td class="px-5 py-4"><span class="status-badge status-draft">Draft</span></td>
          <td class="px-5 py-4"><button type="button" class="publish-schedule rounded-md border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700" data-id="${schedule.id}">Publish</button></td>
        </tr>`;
      }).join("")
    : '<tr><td colspan="6" class="px-5 py-10 text-center text-slate-500">No schedules match the selected filters.</td></tr>';
}

tableBody.addEventListener("click", async (event) => {
  const button = event.target.closest(".publish-schedule");
  if (!button) return;
  if (!window.confirm("Publish this defense schedule?")) return;
  try {
    await window.CapstoneApi.request(`/schedules/${button.dataset.id}/publish`, { method: "PATCH" });
    showNotice("Schedule published successfully.", true);
    await loadData();
  } catch (error) {
    showNotice(error.message, false);
  }
});

searchInput.addEventListener("input", render);
statusFilter?.addEventListener("change", render);
loadData();
