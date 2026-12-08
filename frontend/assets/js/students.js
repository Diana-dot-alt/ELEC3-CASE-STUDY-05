const studentGroups = [
  {
    id: 1,
    groupName: "GreenTech",
    projectTitle: "Smart Urban Farming",
    representative: "Juan Dela Cruz",
    members: ["Juan Dela Cruz", "Maria Lopez", "Pedro Ramos"],
    status: "Active"
  },
  {
    id: 2,
    groupName: "CodeCrafters",
    projectTitle: "Student Attendance Tracker",
    representative: "Angela Reyes",
    members: ["Angela Reyes", "Mark Santos"],
    status: "Active"
  },
  {
    id: 3,
    groupName: "HealthWise",
    projectTitle: "Community Health Monitor",
    representative: "Nina Garcia",
    members: ["Nina Garcia", "Leo Torres", "Irene Flores"],
    status: "Active"
  },
  {
    id: 4,
    groupName: "SafeCampus",
    projectTitle: "Campus Emergency Response",
    representative: "Oscar Mendoza",
    members: ["Oscar Mendoza", "Ella Cruz"],
    status: "Inactive"
  }
];

const tableBody = window.document.getElementById("studentTableBody");
const searchInput = window.document.getElementById("studentSearch");
const statusFilter = window.document.getElementById("studentStatusFilter");
const modal = window.document.getElementById("studentModal");
const form = window.document.getElementById("studentForm");
const modalTitle = window.document.getElementById("studentModalTitle");
const groupNameInput = window.document.getElementById("groupName");
const projectTitleInput = window.document.getElementById("projectTitle");
const representativeInput = window.document.getElementById("representative");
const membersInput = window.document.getElementById("groupMembers");
const statusInput = window.document.getElementById("groupStatus");
const formNotice = window.document.getElementById("studentFormNotice");
let editingId = null;

function renderStudentGroups() {
  const searchTerm = searchInput.value.trim().toLowerCase();
  const statusTerm = statusFilter.value;
  const records = studentGroups.filter((group) => {
    const matchesSearch = [
      group.groupName,
      group.projectTitle,
      group.representative,
      ...group.members
    ].join(" ").toLowerCase().includes(searchTerm);
    const matchesStatus =
      statusTerm === "All" || group.status === statusTerm;
    return matchesSearch && matchesStatus;
  });

  const count = window.document.getElementById("studentCount");
  count.textContent =
    `${records.length} student group${records.length === 1 ? "" : "s"}`;

  if (records.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="px-5 py-10 text-center text-sm text-slate-500">
          No student groups match the selected search.
        </td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = records.map((group) => `
    <tr class="border-t border-slate-100 text-sm text-slate-700">
      <td class="px-5 py-4 font-bold text-slate-900">${group.groupName}</td>
      <td class="px-5 py-4">${group.projectTitle}</td>
      <td class="px-5 py-4 whitespace-nowrap">${group.representative}</td>
      <td class="px-5 py-4">${group.members.join(", ")}</td>
      <td class="px-5 py-4">
        <span class="rounded-full px-2.5 py-1 text-xs font-bold ${
          group.status === "Active"
            ? "bg-emerald-50 text-emerald-700"
            : "bg-slate-100 text-slate-600"
        }">${group.status}</span>
      </td>
      <td class="px-5 py-4">
        <button
          type="button"
          class="edit-student rounded-md border border-slate-200 px-3 py-1.5 text-xs font-bold text-navy-700 hover:bg-slate-50"
          data-id="${group.id}"
        >
          Edit
        </button>
      </td>
    </tr>
  `).join("");
}

function setFieldError(input, message) {
  input.classList.toggle("is-invalid", Boolean(message));
  input.setAttribute("aria-invalid", Boolean(message).toString());
  const error = window.document.getElementById(`${input.id}Error`);
  if (error) {
    error.textContent = message;
  }
}

function validateForm() {
  let isValid = true;
  [
    groupNameInput,
    projectTitleInput,
    representativeInput,
    membersInput
  ].forEach((input) => setFieldError(input, ""));

  const name = groupNameInput.value.trim();
  if (!name) {
    setFieldError(groupNameInput, "Group name is required.");
    isValid = false;
  } else if (studentGroups.some((group) =>
    group.groupName.toLowerCase() === name.toLowerCase() &&
    group.id !== editingId
  )) {
    setFieldError(groupNameInput, "A student group with this name already exists.");
    isValid = false;
  }

  if (!projectTitleInput.value.trim()) {
    setFieldError(projectTitleInput, "Project title is required.");
    isValid = false;
  }
  if (!representativeInput.value.trim()) {
    setFieldError(representativeInput, "Representative is required.");
    isValid = false;
  }
  if (!membersInput.value.trim()) {
    setFieldError(membersInput, "Enter at least one group member.");
    isValid = false;
  }

  return isValid;
}

function openModal(group = null) {
  form.reset();
  [
    groupNameInput,
    projectTitleInput,
    representativeInput,
    membersInput
  ].forEach((input) => setFieldError(input, ""));
  formNotice.classList.add("hidden");

  if (group) {
    editingId = group.id;
    modalTitle.textContent = "Edit Student Group";
    groupNameInput.value = group.groupName;
    projectTitleInput.value = group.projectTitle;
    representativeInput.value = group.representative;
    membersInput.value = group.members.join(", ");
    statusInput.value = group.status;
  } else {
    editingId = null;
    modalTitle.textContent = "Add Student Group";
  }

  modal.classList.remove("is-hidden");
  groupNameInput.focus();
}

function closeModal() {
  modal.classList.add("is-hidden");
  editingId = null;
}

window.document
  .getElementById("addStudentButton")
  .addEventListener("click", () => openModal());
window.document
  .getElementById("closeStudentModal")
  .addEventListener("click", closeModal);
window.document
  .getElementById("cancelStudentModal")
  .addEventListener("click", closeModal);

modal.addEventListener("click", (event) => {
  if (event.target === modal) {
    closeModal();
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!validateForm()) {
    formNotice.className =
      "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";
    formNotice.textContent = "Please correct the highlighted fields.";
    formNotice.classList.remove("hidden");
    return;
  }

  const data = {
    groupName: groupNameInput.value.trim(),
    projectTitle: projectTitleInput.value.trim(),
    representative: representativeInput.value.trim(),
    members: membersInput.value
      .split(",")
      .map((member) => member.trim())
      .filter(Boolean),
    status: statusInput.value
  };
  const wasEditing = Boolean(editingId);

  if (wasEditing) {
    const index = studentGroups.findIndex((group) => group.id === editingId);
    studentGroups[index] = { ...studentGroups[index], ...data };
  } else {
    studentGroups.unshift({
      id: Math.max(...studentGroups.map((group) => group.id)) + 1,
      ...data
    });
  }

  closeModal();
  renderStudentGroups();

  const pageNotice = window.document.getElementById("studentPageNotice");
  pageNotice.className =
    "mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700";
  pageNotice.textContent = wasEditing
    ? "Student group updated successfully."
    : "Student group added successfully.";
  pageNotice.classList.remove("hidden");
});

tableBody.addEventListener("click", (event) => {
  const editButton = event.target.closest(".edit-student");
  if (editButton) {
    const group = studentGroups.find(
      (item) => item.id === Number(editButton.dataset.id)
    );
    openModal(group);
  }
});

[groupNameInput, projectTitleInput, representativeInput, membersInput].forEach(
  (input) => input.addEventListener("input", () => setFieldError(input, ""))
);

searchInput.addEventListener("input", renderStudentGroups);
statusFilter.addEventListener("change", renderStudentGroups);

const menuButton = window.document.getElementById("menuButton");
const sidebar = window.document.getElementById("dashboardSidebar");
const overlay = window.document.getElementById("dashboardOverlay");
if (menuButton && sidebar && overlay) {
  menuButton.addEventListener("click", () => {
    sidebar.classList.add("is-open");
    overlay.classList.add("is-visible");
    menuButton.setAttribute("aria-expanded", "true");
  });
  overlay.addEventListener("click", () => {
    sidebar.classList.remove("is-open");
    overlay.classList.remove("is-visible");
    menuButton.setAttribute("aria-expanded", "false");
  });
}

renderStudentGroups();
