
const tableBody = document.getElementById("panelistTableBody");
const searchInput = document.getElementById("panelistSearch");
const statusFilter = document.getElementById("statusFilter");
const modal = document.getElementById("panelistModal");
const form = document.getElementById("panelistForm");

const nameInput = document.getElementById("panelistName");
const emailInput = document.getElementById("panelistEmail");
const passwordInput = document.getElementById("panelistPassword");
const passwordField = document.getElementById("panelistPasswordField");

const departmentInput = document.getElementById("panelistDepartment");
const specializationInput = document.getElementById("panelistSpecialization");
const specializationField = document.getElementById("panelistSpecializationField");
const statusInput = document.getElementById("panelistStatus");
const formNotice = document.getElementById("panelistFormNotice");

let panelists = [];
let editingId = null;

// ======================================
// ERROR HANDLING
// ======================================

function setError(input, message) {
  if (!input) return;

  input.classList.toggle("is-invalid", Boolean(message));
  input.setAttribute("aria-invalid", Boolean(message).toString());

  const error = document.getElementById(`${input.id}Error`);

  if (error) {
    error.textContent = message;
  }
}

function showFormError(error) {
  formNotice.className =
    "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";

  formNotice.textContent =
    error.message || "Something went wrong.";

  formNotice.classList.remove("hidden");
}

function clearFormErrors() {
  [
    nameInput,
    emailInput,
    passwordInput,
    departmentInput,
    specializationInput
  ].forEach(input => setError(input, ""));

  formNotice.classList.add("hidden");
}

// ======================================
// HTML ESCAPING
// ======================================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

// ======================================
// LOAD PANELISTS
// ======================================

async function loadPanelists() {
  try {
    panelists = await window.CapstoneApi.request("/panelists");

    if (!Array.isArray(panelists)) {
      throw new Error("Invalid panelist data received from server.");
    }

    renderPanelists();

  } catch (error) {
    showFormError(error);
  }
}

// ======================================
// DISPLAY PANELISTS
// ======================================

function renderPanelists() {
  const term = searchInput.value.trim().toLowerCase();
  const status = statusFilter.value.toLowerCase();

  const records = panelists.filter(panelist => {
    const searchable = [
      panelist.name,
      panelist.email,
      panelist.department,
      panelist.specialization
    ].join(" ").toLowerCase();

    return (
      (!term || searchable.includes(term)) &&
      (status === "all" || panelist.status === status)
    );
  });

  document.getElementById("panelistCount").textContent =
    `${records.length} panelist${records.length === 1 ? "" : "s"}`;

  tableBody.innerHTML = records.length
    ? records.map(panelist => `
      <tr class="border-t border-slate-100 text-sm">

        <td class="px-5 py-4 font-bold">
          ${escapeHTML(panelist.name)}
        </td>

        <td class="px-5 py-4">
          ${escapeHTML(panelist.email)}
        </td>

        <td class="px-5 py-4">
          ${escapeHTML(panelist.department)}
        </td>

        <td class="px-5 py-4">
          ${escapeHTML(panelist.specialization || "Not specified")}
        </td>

        <td class="px-5 py-4">
          <span class="rounded-full px-2.5 py-1 text-xs font-bold ${
            panelist.status === "active"
              ? "bg-emerald-50 text-emerald-700"
              : "bg-slate-100 text-slate-600"
          }">
            ${panelist.status === "active" ? "Active" : "Inactive"}
          </span>
        </td>

        <td class="px-5 py-4">

          <button
            type="button"
            class="edit-panelist rounded-md border px-3 py-1.5 text-xs font-bold"
            data-id="${Number(panelist.id)}">
            Edit
          </button>

          ${
            panelist.status === "active"
              ? `<button
                  type="button"
                  class="deactivate-panelist rounded-md border px-3 py-1.5 text-xs font-bold"
                  data-id="${Number(panelist.id)}">
                  Deactivate
                </button>`
              : ""
          }

        </td>
      </tr>
    `).join("")
    : `
      <tr>
        <td colspan="6" class="px-5 py-10 text-center text-slate-500">
          No panelists match the selected search.
        </td>
      </tr>
    `;
}

// ======================================
// OPEN ADD / EDIT MODAL
// ======================================

function openModal(panelist = null) {
  form.reset();
  clearFormErrors();

  editingId = panelist ? Number(panelist.id) : null;

  document.getElementById("panelistModalTitle").textContent =
    panelist ? "Edit Panelist" : "Add Panelist";

  // Always show specialization field
  specializationField.classList.remove("hidden");
  specializationInput.required = true;

  // Password is only required when adding
  passwordField.classList.toggle("hidden", Boolean(panelist));
  passwordInput.required = !panelist;

  if (panelist) {
    nameInput.value = panelist.name || "";
    emailInput.value = panelist.email || "";
    departmentInput.value = panelist.department || "";
    specializationInput.value = panelist.specialization || "";
    statusInput.value = panelist.status || "active";
  } else {
    statusInput.value = "active";
  }

  modal.classList.remove("is-hidden");

  nameInput.focus();
}

// ======================================
// CLOSE MODAL
// ======================================

function closeModal() {
  modal.classList.add("is-hidden");

  form.reset();
  clearFormErrors();

  editingId = null;
}

// ======================================
// FORM VALIDATION
// ======================================

function validate() {
  let isValid = true;

  clearFormErrors();

  if (!nameInput.value.trim()) {
    setError(nameInput, "Full name is required.");
    isValid = false;
  }

  if (
    !emailInput.value.trim() ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim())
  ) {
    setError(emailInput, "Enter a valid email address.");
    isValid = false;
  }

  if (!departmentInput.value.trim()) {
    setError(departmentInput, "Department is required.");
    isValid = false;
  }

  // Required for both Add and Edit
  if (!specializationInput.value.trim()) {
    setError(specializationInput, "Specialization is required.");
    isValid = false;
  }

  // Password required only when adding
  if (!editingId && passwordInput.value.length < 8) {
    setError(passwordInput, "Password must be at least 8 characters.");
    isValid = false;
  }

  return isValid;
}

// ======================================
// OPEN ADD PANELIST
// ======================================

document
  .getElementById("addPanelistButton")
  .addEventListener("click", () => openModal());

// ======================================
// CLOSE MODAL BUTTONS
// ======================================

document
  .getElementById("closePanelistModal")
  .addEventListener("click", closeModal);

document
  .getElementById("cancelPanelistModal")
  .addEventListener("click", closeModal);

// Close modal when clicking outside
modal.addEventListener("click", event => {
  if (event.target === modal) {
    closeModal();
  }
});

// ======================================
// ADD AND EDIT PANELIST
// ======================================

form.addEventListener("submit", async event => {
  event.preventDefault();

  if (!validate()) {
    showFormError(new Error("Please correct the highlighted fields."));
    return;
  }

  const panelistData = {
    name: nameInput.value.trim(),
    email: emailInput.value.trim(),
    department: departmentInput.value.trim(),
    specialization: specializationInput.value.trim(),
    status: statusInput.value.toLowerCase()
  };

  // Password is only sent when creating a new panelist
  if (!editingId) {
    panelistData.password = passwordInput.value;
  }

  try {
    if (editingId) {
      await window.CapstoneApi.request(
        `/panelists/${editingId}`,
        {
          method: "PUT",
          body: JSON.stringify(panelistData)
        }
      );

    } else {
      await window.CapstoneApi.request(
        "/panelists",
        {
          method: "POST",
          body: JSON.stringify(panelistData)
        }
      );
    }

    closeModal();

    await loadPanelists();

  } catch (error) {
    showFormError(error);
  }
});

// ======================================
// EDIT AND DEACTIVATE PANELIST
// ======================================

tableBody.addEventListener("click", async event => {
  const edit = event.target.closest(".edit-panelist");
  const deactivate = event.target.closest(".deactivate-panelist");

  // EDIT
  if (edit) {
    const panelist = panelists.find(
      item => Number(item.id) === Number(edit.dataset.id)
    );

    if (panelist) {
      openModal(panelist);
    }
  }

  // DEACTIVATE
  if (deactivate) {
    const confirmed = window.confirm(
      "Are you sure you want to deactivate this panelist?"
    );

    if (!confirmed) return;

    try {
      await window.CapstoneApi.request(
        `/panelists/${deactivate.dataset.id}/deactivate`,
        {
          method: "PATCH"
        }
      );

      await loadPanelists();

    } catch (error) {
      showFormError(error);
    }
  }
});

// ======================================
// SEARCH AND STATUS FILTER
// ======================================

searchInput.addEventListener("input", renderPanelists);

statusFilter.addEventListener("change", renderPanelists);

// ======================================
// CURRENT YEAR (IF AVAILABLE)
// ======================================

const currentYear = document.getElementById("currentYear");

if (currentYear) {
  currentYear.textContent = new Date().getFullYear();
}

// ======================================
// INITIAL LOADING
// ======================================

loadPanelists();
