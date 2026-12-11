const tableBody = document.getElementById("studentTableBody");
const searchInput = document.getElementById("studentSearch");
const statusFilter = document.getElementById("studentStatusFilter");
const modal = document.getElementById("studentModal");
const form = document.getElementById("studentForm");
const groupNameInput = document.getElementById("groupName");
const projectTitleInput = document.getElementById("projectTitle");
const statusInput = document.getElementById("groupStatus");
const memberSearch = document.getElementById("studentMemberSearch");
const memberResults = document.getElementById("studentMemberResults");
const selectedMembersContainer = document.getElementById("selectedStudentMembers");

let groups = [];
let classList = [];
let selectedMemberIds = [];
let editingId = null;

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function showPageNotice(message, isSuccess = false) {
  const notice = document.getElementById("studentPageNotice");
  notice.className = isSuccess
    ? "mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
    : "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";
  notice.textContent = message;
  notice.classList.remove("hidden");
}

function showFormNotice(message) {
  const notice = document.getElementById("studentFormNotice");
  notice.className = "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";
  notice.textContent = message;
  notice.classList.remove("hidden");
}

async function loadData() {
  try {
    [groups, classList] = await Promise.all([
      window.CapstoneApi.request("/groups"),
      window.CapstoneApi.request("/class-list"),
    ]);
    renderGroups();
  } catch (error) {
    showPageNotice(error.message);
  }
}

function renderGroups() {
  const term = searchInput.value.trim().toLowerCase();
  const status = statusFilter.value.toLowerCase();
  const records = groups.filter((group) =>
    (!term || [
      group.groupName,
      group.projectTitle,
      ...(group.members || []),
    ].join(" ").toLowerCase().includes(term)) &&
    (status === "all" || group.status === status)
  );

  document.getElementById("studentCount").textContent =
    `${records.length} student group${records.length === 1 ? "" : "s"}`;
  tableBody.innerHTML = records.length
    ? records.map((group) => `
      <tr class="border-t border-slate-100 text-sm text-slate-700">
        <td class="px-5 py-4 font-bold text-slate-900">${escapeHtml(group.groupName)}</td>
        <td class="px-5 py-4">${escapeHtml(group.projectTitle)}</td>
        <td class="px-5 py-4">${escapeHtml((group.members || []).join(", "))}</td>
        <td class="px-5 py-4"><span class="rounded-full px-2.5 py-1 text-xs font-bold ${group.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}">${escapeHtml(group.status)}</span></td>
        <td class="px-5 py-4">
          <button type="button" class="edit-student rounded-md border px-3 py-1.5 text-xs font-bold" data-id="${group.id}">Edit</button>
          <button type="button" class="delete-student rounded-md border px-3 py-1.5 text-xs font-bold text-red-600" data-id="${group.id}">Delete</button>
        </td>
      </tr>
    `).join("")
    : '<tr><td colspan="5" class="px-5 py-10 text-center text-slate-500">No student groups match the selected search.</td></tr>';
}

function renderMemberResults() {
  const term = memberSearch.value.trim().toLowerCase();
  if (!term) {
    memberResults.hidden = true;
    memberResults.innerHTML = "";
    return;
  }

  const matches = classList
    .filter((student) => student.isActive)
    .filter((student) => !selectedMemberIds.includes(Number(student.id)))
    .filter((student) =>
      [student.fullName, student.email, student.classSection]
        .join(" ").toLowerCase().includes(term)
    )
    .slice(0, 8);

  memberResults.innerHTML = matches.length
    ? matches.map((student) => `
      <button type="button" data-add-member="${student.id}">
        <strong>${escapeHtml(student.fullName)}</strong>
        <span>${escapeHtml(student.email)} · ${escapeHtml(student.classSection || "No section")}</span>
      </button>
    `).join("")
    : '<p>No available students found.</p>';
  memberResults.hidden = false;
}

function renderSelectedMembers() {
  const selected = selectedMemberIds
    .map((id) => classList.find((student) => Number(student.id) === id))
    .filter(Boolean);

  document.getElementById("studentMemberCount").textContent =
    `${selected.length} of 4 selected`;
  selectedMembersContainer.innerHTML = selected.length
    ? selected.map((student) => `
      <div>
        <span><strong>${escapeHtml(student.fullName)}</strong><small>${escapeHtml(student.email)}</small></span>
        <button type="button" data-remove-member="${student.id}">Remove</button>
      </div>
    `).join("")
    : '<p class="workflow-empty">No members selected.</p>';
}

function openModal(group = null) {
  form.reset();
  editingId = group ? Number(group.id) : null;
  selectedMemberIds = group ? (group.memberIds || []) : [];
  document.getElementById("studentModalTitle").textContent =
    group ? "Edit Student Group" : "Add Student Group";
  document.getElementById("studentFormNotice").classList.add("hidden");
  if (group) {
    groupNameInput.value = group.groupName;
    projectTitleInput.value = group.projectTitle;
    statusInput.value = group.status === "active" ? "Active" : "Inactive";
  }
  renderSelectedMembers();
  modal.classList.remove("is-hidden");
}

function closeModal() {
  modal.classList.add("is-hidden");
  form.reset();
  editingId = null;
  selectedMemberIds = [];
  memberResults.hidden = true;
  renderSelectedMembers();
}

document.getElementById("addStudentButton").addEventListener("click", () => openModal());
document.getElementById("closeStudentModal").addEventListener("click", closeModal);
document.getElementById("cancelStudentModal").addEventListener("click", closeModal);
memberSearch.addEventListener("input", renderMemberResults);
memberResults.addEventListener("click", (event) => {
  const result = event.target.closest("[data-add-member]");
  if (!result) return;
  if (selectedMemberIds.length >= 4) {
    showFormNotice("A group must contain exactly four students.");
    return;
  }
  selectedMemberIds.push(Number(result.dataset.addMember));
  memberSearch.value = "";
  renderMemberResults();
  renderSelectedMembers();
});
selectedMembersContainer.addEventListener("click", (event) => {
  const remove = event.target.closest("[data-remove-member]");
  if (!remove) return;
  selectedMemberIds = selectedMemberIds.filter(
    (id) => id !== Number(remove.dataset.removeMember)
  );
  renderSelectedMembers();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const body = {
    groupName: groupNameInput.value.trim(),
    projectTitle: projectTitleInput.value.trim(),
    memberIds: selectedMemberIds,
    status: statusInput.value.toLowerCase(),
  };

  if (!body.groupName || !body.projectTitle || body.memberIds.length !== 4) {
    showFormNotice("Enter a group name, project title, and exactly four unique members.");
    return;
  }

  try {
    await window.CapstoneApi.request(editingId ? `/groups/${editingId}` : "/groups", {
      method: editingId ? "PUT" : "POST",
      body: JSON.stringify(body),
    });
    closeModal();
    await loadData();
    showPageNotice(editingId ? "Student group updated successfully." : "Student group created successfully.", true);
  } catch (error) {
    showFormNotice(error.message);
  }
});

tableBody.addEventListener("click", async (event) => {
  const edit = event.target.closest(".edit-student");
  const remove = event.target.closest(".delete-student");

  if (edit) {
    openModal(groups.find((group) => Number(group.id) === Number(edit.dataset.id)));
  }

  if (remove && window.confirm("Delete this student group?")) {
    try {
      await window.CapstoneApi.request(`/groups/${remove.dataset.id}`, { method: "DELETE" });
      await loadData();
      showPageNotice("Student group deleted successfully.", true);
    } catch (error) {
      showPageNotice(error.message);
    }
  }
});

searchInput.addEventListener("input", renderGroups);
statusFilter.addEventListener("change", renderGroups);
loadData();
