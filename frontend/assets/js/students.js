const tableBody = document.getElementById("studentTableBody");
const searchInput = document.getElementById("studentSearch");
const statusFilter = document.getElementById("studentStatusFilter");
const modal = document.getElementById("studentModal");
const form = document.getElementById("studentForm");
const groupNameInput = document.getElementById("groupName");
const projectTitleInput = document.getElementById("projectTitle");
const representativeInput = document.getElementById("representative");
const representativeEmailInput = document.getElementById("representativeEmail");
const membersInput = document.getElementById("groupMembers");
const statusInput = document.getElementById("groupStatus");
let groups = [];
let editingId = null;

function showNotice(message, isSuccess = false) {
  const notice = document.getElementById("studentPageNotice");
  notice.className = isSuccess
    ? "mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
    : "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";
  notice.textContent = message;
  notice.classList.remove("hidden");
}

async function loadGroups() {
  try {
    groups = await window.CapstoneApi.request("/groups");
    renderGroups();
  } catch (error) {
    showNotice(error.message);
  }
}

function renderGroups() {
  const term = searchInput.value.trim().toLowerCase();
  const status = statusFilter.value.toLowerCase();
  const records = groups.filter((group) =>
    (!term || [group.groupName, group.projectTitle, group.representativeName, ...(group.members || [])].join(" ").toLowerCase().includes(term)) &&
    (status === "all" || group.status === status)
  );

  document.getElementById("studentCount").textContent =
    `${records.length} student group${records.length === 1 ? "" : "s"}`;
  tableBody.innerHTML = records.length
    ? records.map((group) => `
      <tr class="border-t border-slate-100 text-sm text-slate-700">
        <td class="px-5 py-4 font-bold text-slate-900">${group.groupName}</td>
        <td class="px-5 py-4">${group.projectTitle}</td>
        <td class="px-5 py-4">${group.representativeName}</td>
        <td class="px-5 py-4">${(group.members || []).join(", ")}</td>
        <td class="px-5 py-4"><span class="rounded-full px-2.5 py-1 text-xs font-bold ${group.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}">${group.status === "active" ? "Active" : "Inactive"}</span></td>
        <td class="px-5 py-4"><button type="button" class="edit-student rounded-md border px-3 py-1.5 text-xs font-bold" data-id="${group.id}">Edit</button></td>
      </tr>
    `).join("")
    : '<tr><td colspan="6" class="px-5 py-10 text-center text-slate-500">No student groups match the selected search.</td></tr>';
}

function openModal(group = null) {
  form.reset();
  editingId = group ? group.id : null;
  document.getElementById("studentModalTitle").textContent = group ? "Edit Student Group" : "Add Student Group";
  if (group) {
    groupNameInput.value = group.groupName;
    projectTitleInput.value = group.projectTitle;
    representativeInput.value = group.representativeName;
    representativeEmailInput.value = group.representativeEmail;
    membersInput.value = (group.members || []).join(", ");
    statusInput.value = group.status === "active" ? "Active" : "Inactive";
  }
  modal.classList.remove("is-hidden");
}

document.getElementById("addStudentButton").addEventListener("click", () => openModal());
document.getElementById("closeStudentModal").addEventListener("click", () => modal.classList.add("is-hidden"));
document.getElementById("cancelStudentModal").addEventListener("click", () => modal.classList.add("is-hidden"));

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const members = membersInput.value.split(",").map((member) => member.trim()).filter(Boolean);
  if (!groupNameInput.value.trim() || !projectTitleInput.value.trim() ||
      !representativeInput.value.trim() || !representativeEmailInput.value.trim() ||
      members.length === 0) {
    showNotice("Complete all required fields and add at least one member.");
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(representativeEmailInput.value.trim())) {
    showNotice("Enter a valid representative email address.");
    return;
  }

  const body = JSON.stringify({
    groupName: groupNameInput.value.trim(),
    projectTitle: projectTitleInput.value.trim(),
    representativeName: representativeInput.value.trim(),
    representativeEmail: representativeEmailInput.value.trim(),
    members,
    status: statusInput.value.toLowerCase(),
  });

  try {
    if (editingId) {
      await window.CapstoneApi.request(`/groups/${editingId}`, { method: "PUT", body });
    } else {
      await window.CapstoneApi.request("/groups", { method: "POST", body });
    }
    modal.classList.add("is-hidden");
    showNotice(editingId ? "Student group updated successfully." : "Student group added successfully.", true);
    await loadGroups();
  } catch (error) {
    showNotice(error.message);
  }
});

tableBody.addEventListener("click", (event) => {
  const edit = event.target.closest(".edit-student");
  if (edit) openModal(groups.find((group) => group.id === Number(edit.dataset.id)));
});

searchInput.addEventListener("input", renderGroups);
statusFilter.addEventListener("change", renderGroups);
loadGroups();
