const sidebar = document.getElementById("dashboardSidebar");
const overlay = document.getElementById("dashboardOverlay");
const menuButton = document.getElementById("menuButton");
const closeMenuButton = document.getElementById("closeMenuButton");
const scheduleSearch = document.getElementById("scheduleSearch");
const scheduleTableBody = document.getElementById("scheduleTableBody");
const schedules = [
  { date:"2026-12-10", time:"09:00 AM - 10:00 AM", group:"GreenTech", project:"Smart Urban Farming", room:"Room 301", status:"Published" },
  { date:"2026-12-10", time:"10:30 AM - 11:30 AM", group:"CodeCrafters", project:"Student Attendance Tracker", room:"Room 302", status:"Draft" },
  { date:"2026-12-11", time:"01:00 PM - 02:00 PM", group:"HealthWise", project:"Community Health Monitor", room:"Room 301", status:"Published" },
  { date:"2026-12-12", time:"02:30 PM - 03:30 PM", group:"SafeCampus", project:"Campus Emergency Response", room:"Room 303", status:"Cancelled" }
];
function openSidebar(){ sidebar.classList.add("is-open"); overlay.classList.add("is-visible"); menuButton.setAttribute("aria-expanded","true"); }
function closeSidebar(){ sidebar.classList.remove("is-open"); overlay.classList.remove("is-visible"); menuButton.setAttribute("aria-expanded","false"); }
if(menuButton) menuButton.addEventListener("click", openSidebar);
if(closeMenuButton) closeMenuButton.addEventListener("click", closeSidebar);
if(overlay) overlay.addEventListener("click", closeSidebar);
function formatDate(value){ return new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric"}).format(new Date(value+"T00:00:00")); }
function renderSchedules(records){
  scheduleTableBody.innerHTML = records.length ? records.map(s => `
    <tr class="border-t border-slate-100 text-sm text-slate-700">
      <td class="px-5 py-4 whitespace-nowrap"><p class="font-semibold text-slate-900">${formatDate(s.date)}</p><p class="text-xs text-slate-500">${s.time}</p></td>
      <td class="px-5 py-4 font-semibold text-slate-900">${s.group}</td><td class="px-5 py-4">${s.project}</td><td class="px-5 py-4">${s.room}</td>
      <td class="px-5 py-4"><span class="status-badge status-${s.status.toLowerCase()}">${s.status}</span></td>
      <td class="px-5 py-4"><button type="button" class="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-bold text-navy-700">View</button></td>
    </tr>`).join("") :
    `<tr><td colspan="6" class="px-5 py-10 text-center text-sm text-slate-500">No defense schedules match your search.</td></tr>`;
}
const sorted = [...schedules].sort((a,b)=>(a.date+" "+a.time).localeCompare(b.date+" "+b.time));
renderSchedules(sorted);
scheduleSearch.addEventListener("input", () => {
  const term = scheduleSearch.value.toLowerCase();
  renderSchedules(sorted.filter(s => [s.date,s.time,s.group,s.project,s.room,s.status].join(" ").toLowerCase().includes(term)));
});
const values = { totalPanelists:12,totalGroups:18,totalRooms:8,draftSessions:5,publishedSessions:9 };
Object.entries(values).forEach(([id,value]) => document.getElementById(id).textContent = value);
document.getElementById("currentYear").textContent = new Date().getFullYear();
