const tableBody = document.getElementById("studentTableBody");
const searchInput = document.getElementById("studentSearch");
const statusFilter = document.getElementById("studentStatusFilter");
const modal = document.getElementById("studentModal");
const form = document.getElementById("studentForm");
const groupNameInput = document.getElementById("groupName");
const projectTitleInput = document.getElementById("projectTitle");
const representativeInput = document.getElementById("representative");
const representativeEmailInput = document.getElementById("representativeEmail");
const studentPasswordField = document.getElementById("studentPasswordField");
const studentPasswordInput = document.getElementById("studentAccountPassword");
const membersInput = document.getElementById("groupMembers");
const statusInput = document.getElementById("groupStatus");
const statusField = document.getElementById("groupStatusField");
const groupDefenseFields = document.getElementById("groupDefenseFields");
const defenseDateInput = document.getElementById("groupDefenseDate");
const defenseStartInput = document.getElementById("groupDefenseStart");
const defenseEndInput = document.getElementById("groupDefenseEnd");
const defenseRoomInput = document.getElementById("groupDefenseRoom");
const defensePanelists = document.getElementById("groupDefensePanelists");
const saveStudentButton = document.getElementById("saveStudentButton");
const groupDetailInputs = [
  groupNameInput,
  projectTitleInput,
  representativeInput,
  representativeEmailInput,
  studentPasswordInput,
  membersInput,
];
let groups = [];
let rooms = [];
let panelists = [];
let editingId = null;
let createdGroupId = null;
let isSubmitting = false;

function showNotice(message, isSuccess = false) {
  const notice = document.getElementById("studentPageNotice");
  notice.className = isSuccess
    ? "mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
    : "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";
  notice.textContent = message;
  notice.classList.remove("hidden");
}

function showFormNotice(message, isSuccess = false) {
  const notice = document.getElementById("studentFormNotice");
  notice.className = isSuccess
    ? "mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700 sm:col-span-2"
    : "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 sm:col-span-2";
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

async function loadScheduleOptions() {
  try {
    [panelists, rooms] = await Promise.all([
      window.CapstoneApi.request("/panelists"),
      window.CapstoneApi.request("/rooms"),
    ]);

    defenseRoomInput.replaceChildren(new Option("Select a room", ""));
    rooms
      .filter((room) => String(room.status).toLowerCase() === "active")
      .forEach((room) => defenseRoomInput.append(new Option(room.name, room.id)));

    defensePanelists.replaceChildren();
    panelists
      .filter((panelist) => String(panelist.status).toLowerCase() === "active")
      .forEach((panelist) => {
        const label = document.createElement("label");
        label.className = "panelist-assignment-option flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.value = panelist.id;
        checkbox.className = "h-4 w-4 accent-navy-700";
        label.append(checkbox, document.createTextNode(panelist.name));
        defensePanelists.append(label);
      });

    if (defensePanelists.childElementCount === 0) {
      const emptyState = document.createElement("p");
      emptyState.className = "text-sm text-slate-500";
      emptyState.textContent = "No active panelists are available to assign.";
      defensePanelists.append(emptyState);
    }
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
  createdGroupId = null;
  groupDetailInputs.forEach((input) => {
    input.disabled = false;
  });
  groupDefenseFields.classList.toggle("hidden", Boolean(group));
  statusField.classList.toggle("hidden", !group);
  studentPasswordField.classList.toggle("hidden", Boolean(group));
  studentPasswordInput.required = !group;
  document.getElementById("studentFormNotice").classList.add("hidden");
  saveStudentButton.textContent = group
    ? "Save Student Group"
    : "Create Group & Draft Schedule";
  document.getElementById("studentModalTitle").textContent = group ? "Edit Student Group" : "Add Student Group";
  if (group) {
    groupNameInput.value = group.groupName;
    projectTitleInput.value = group.projectTitle;
    representativeInput.value = group.representativeName;
    representativeEmailInput.value = group.representativeEmail;
    membersInput.value = (group.members || []).join(", ");
    statusInput.value = group.status === "active" ? "Active" : "Inactive";
  } else {
    statusInput.value = "Active";
  }
  modal.classList.remove("is-hidden");
}

function closeModal(scheduleCreated = false) {
  if (isSubmitting && !scheduleCreated) return;

  modal.classList.add("is-hidden");
  if (createdGroupId && !scheduleCreated) {
    showNotice(
      "The student group was created, but its draft schedule was not saved. You can finish scheduling it from Defense Schedules."
    );
  }
  form.reset();
  groupDetailInputs.forEach((input) => {
    input.disabled = false;
  });
  groupDefenseFields.classList.add("hidden");
  statusField.classList.remove("hidden");
  studentPasswordField.classList.add("hidden");
  studentPasswordInput.required = false;
  document.getElementById("studentFormNotice").classList.add("hidden");
  editingId = null;
  createdGroupId = null;
  saveStudentButton.textContent = "Create Group & Draft Schedule";
}

document.getElementById("addStudentButton").addEventListener("click", () => openModal());
document.getElementById("closeStudentModal").addEventListener("click", () => closeModal());
document.getElementById("cancelStudentModal").addEventListener("click", () => closeModal());

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isSubmitting) return;

  const members = membersInput.value
    .split(/[,\n]/)
    .map((member) => member.trim())
    .filter(Boolean);
  if (!createdGroupId && (
    !groupNameInput.value.trim() ||
    !projectTitleInput.value.trim() ||
    !representativeInput.value.trim() ||
    !representativeEmailInput.value.trim() ||
    members.length === 0
  )) {
    showFormNotice("Complete all group fields and add at least one member.");
    return;
  }
  if (!createdGroupId && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(representativeEmailInput.value.trim())) {
    showFormNotice("Enter a valid representative email address.");
    return;
  }
  if (editingId === null && !createdGroupId && studentPasswordInput.value.length < 8) {
    showFormNotice("Set a student account password with at least 8 characters.");
    studentPasswordInput.focus();
    return;
  }

  if (editingId === null && (
    !defenseDateInput.value ||
    !defenseStartInput.value ||
    !defenseEndInput.value ||
    defenseEndInput.value <= defenseStartInput.value ||
    !defenseRoomInput.value ||
    defensePanelists.querySelectorAll("input:checked").length === 0
  )) {
    showFormNotice("Select a defense date, valid start and end times, a room, and at least one panelist.");
    return;
  }

  const groupBody = {
    groupName: groupNameInput.value.trim(),
    projectTitle: projectTitleInput.value.trim(),
    representativeName: representativeInput.value.trim(),
    representativeEmail: representativeEmailInput.value.trim(),
    members,
    status: editingId === null ? "active" : statusInput.value.toLowerCase(),
  };
  if (editingId === null && !createdGroupId) {
    groupBody.password = studentPasswordInput.value;
  }

  isSubmitting = true;
  saveStudentButton.disabled = true;
  saveStudentButton.textContent = "Saving...";
  try {
    if (editingId !== null) {
      await window.CapstoneApi.request(`/groups/${editingId}`, {
        method: "PUT",
        body: JSON.stringify(groupBody),
      });
      closeModal(true);
      showNotice("Student group updated successfully.", true);
    } else {
      if (!createdGroupId) {
        const group = await window.CapstoneApi.request("/groups", {
          method: "POST",
          body: JSON.stringify(groupBody),
        });
        createdGroupId = Number(group.id);
        groupDetailInputs.forEach((input) => {
          input.disabled = true;
        });
        studentPasswordInput.value = "";
        showFormNotice("Student group created. Saving its draft defense schedule...", true);
      }

      await window.CapstoneApi.request("/schedules", {
        method: "POST",
        body: JSON.stringify({
          studentGroupId: createdGroupId,
          projectTitle: groupBody.projectTitle,
          defenseDate: defenseDateInput.value,
          startTime: defenseStartInput.value,
          endTime: defenseEndInput.value,
          roomId: Number(defenseRoomInput.value),
          panelistIds: [...defensePanelists.querySelectorAll("input:checked")]
            .map((checkbox) => Number(checkbox.value)),
        }),
      });

      closeModal(true);
      showNotice(
        "Student group and draft defense schedule created. Review and publish the draft from Review & Publish.",
        true
      );
    }

    await loadGroups();
  } catch (error) {
    if (createdGroupId) {
      await loadGroups();
      showFormNotice(
        `Student group created, but its draft schedule was not saved: ${error.message} Correct the schedule details and try again; the group will not be duplicated.`
      );
      saveStudentButton.textContent = "Retry Draft Schedule";
    } else {
      showFormNotice(error.message);
    }
  } finally {
    isSubmitting = false;
    saveStudentButton.disabled = false;
  }
});

tableBody.addEventListener("click", (event) => {
  const edit = event.target.closest(".edit-student");
  if (edit) openModal(groups.find((group) => group.id === Number(edit.dataset.id)));
});

searchInput.addEventListener("input", renderGroups);
statusFilter.addEventListener("change", renderGroups);
loadGroups();
loadScheduleOptions();
