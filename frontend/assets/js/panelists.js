const tableBody = document.getElementById("panelistTableBody");
const searchInput = document.getElementById("panelistSearch");
const statusFilter = document.getElementById("statusFilter");
const modal = document.getElementById("panelistModal");
const form = document.getElementById("panelistForm");
const nameInput = document.getElementById("panelistName");
const emailInput = document.getElementById("panelistEmail");
const departmentInput = document.getElementById("panelistDepartment");
const specializationInput = document.getElementById("panelistSpecialization");
const specializationField = document.getElementById("panelistSpecializationField");
const statusInput = document.getElementById("panelistStatus");
const formNotice = document.getElementById("panelistFormNotice");
let panelists = [];
let editingId = null;

function setError(input, message) {
  input.classList.toggle("is-invalid", Boolean(message));
  input.setAttribute("aria-invalid", Boolean(message).toString());
  const error = document.getElementById(`${input.id}Error`);
  if (error) error.textContent = message;
}

function showFormError(error) {
  formNotice.className = "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";
  formNotice.textContent = error.message;
  formNotice.classList.remove("hidden");
}

async function loadPanelists() {
  try {
    panelists = await window.CapstoneApi.request("/panelists");
    renderPanelists();
  } catch (error) {
    showFormError(error);
  }
}

function renderPanelists() {
  const term = searchInput.value.trim().toLowerCase();
  const status = statusFilter.value.toLowerCase();
  const records = panelists.filter((panelist) =>
    (!term || [panelist.name, panelist.email, panelist.department, panelist.specialization].join(" ").toLowerCase().includes(term)) &&
    (status === "all" || panelist.status === status)
  );

  document.getElementById("panelistCount").textContent =
    `${records.length} panelist${records.length === 1 ? "" : "s"}`;
  tableBody.innerHTML = records.length
    ? records.map((panelist) => `
      <tr class="border-t border-slate-100 text-sm">
        <td class="px-5 py-4 font-bold">${panelist.name}</td>
        <td class="px-5 py-4">${panelist.email}</td>
        <td class="px-5 py-4">${panelist.department}</td>
        <td class="px-5 py-4">${panelist.specialization || "Not specified"}</td>
        <td class="px-5 py-4"><span class="rounded-full px-2.5 py-1 text-xs font-bold ${panelist.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}">${panelist.status === "active" ? "Active" : "Inactive"}</span></td>
        <td class="px-5 py-4">
          <button type="button" class="edit-panelist rounded-md border px-3 py-1.5 text-xs font-bold" data-id="${panelist.id}">Edit</button>
          ${panelist.status === "active"
            ? `<button type="button" class="deactivate-panelist rounded-md border px-3 py-1.5 text-xs font-bold" data-id="${panelist.id}">Deactivate</button>`
            : ""}
        </td>
      </tr>
    `).join("")
    : '<tr><td colspan="6" class="px-5 py-10 text-center text-slate-500">No panelists match the selected search.</td></tr>';
}

function openModal(panelist = null) {
  form.reset();
  [nameInput, emailInput, departmentInput, specializationInput].forEach((input) => setError(input, ""));
  formNotice.classList.add("hidden");

  editingId = panelist ? panelist.id : null;
  document.getElementById("panelistModalTitle").textContent =
    panelist ? "Edit Panelist" : "Add Panelist";
  specializationField.classList.toggle("hidden", !panelist);
  specializationInput.required = Boolean(panelist);

  if (panelist) {
    nameInput.value = panelist.name;
    emailInput.value = panelist.email;
    departmentInput.value = panelist.department;
    specializationInput.value = panelist.specialization || "";
    statusInput.value = panelist.status === "active" ? "Active" : "Inactive";
  }

  modal.classList.remove("is-hidden");
  nameInput.focus();
}

function closeModal() {
  modal.classList.add("is-hidden");
  editingId = null;
}

function validate() {
  let isValid = true;
  [nameInput, emailInput, departmentInput, specializationInput].forEach((input) => setError(input, ""));

  if (!nameInput.value.trim()) {
    setError(nameInput, "Full name is required.");
    isValid = false;
  }
  if (!emailInput.value.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim())) {
    setError(emailInput, "Enter a valid email address.");
    isValid = false;
  }
  if (!departmentInput.value.trim()) {
    setError(departmentInput, "Department is required.");
    isValid = false;
  }
  if (editingId && !specializationInput.value.trim()) {
    setError(specializationInput, "Specialization is required.");
    isValid = false;
  }

  return isValid;
}

document.getElementById("addPanelistButton").addEventListener("click", () => openModal());
document.getElementById("closePanelistModal").addEventListener("click", closeModal);
document.getElementById("cancelPanelistModal").addEventListener("click", closeModal);
modal.addEventListener("click", (event) => {
  if (event.target === modal) closeModal();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!validate()) {
    showFormError(new Error("Please correct the highlighted fields."));
    return;
  }

  const panelistData = {
    name: nameInput.value.trim(),
    email: emailInput.value.trim(),
    department: departmentInput.value.trim(),
    status: statusInput.value.toLowerCase(),
  };
  if (editingId) {
    panelistData.specialization = specializationInput.value.trim();
  }
  const body = JSON.stringify(panelistData);

  try {
    if (editingId) {
      await window.CapstoneApi.request(`/panelists/${editingId}`, { method: "PUT", body });
    } else {
      await window.CapstoneApi.request("/panelists", { method: "POST", body });
    }
    closeModal();
    await loadPanelists();
  } catch (error) {
    showFormError(error);
  }
});

tableBody.addEventListener("click", async (event) => {
  const edit = event.target.closest(".edit-panelist");
  const deactivate = event.target.closest(".deactivate-panelist");

  if (edit) {
    openModal(panelists.find((panelist) => panelist.id === Number(edit.dataset.id)));
  }

  if (deactivate) {
    try {
      await window.CapstoneApi.request(`/panelists/${deactivate.dataset.id}/deactivate`, {
        method: "PATCH",
      });
      await loadPanelists();
    } catch (error) {
      showFormError(error);
    }
  }
});

searchInput.addEventListener("input", renderPanelists);
statusFilter.addEventListener("change", renderPanelists);
const currentYear = document.getElementById("currentYear");
if (currentYear) currentYear.textContent = new Date().getFullYear();
loadPanelists();
