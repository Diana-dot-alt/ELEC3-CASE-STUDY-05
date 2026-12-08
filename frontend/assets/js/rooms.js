const rooms = [
  { id: 1, roomName: "Room 301", capacity: 25, status: "Active" },
  { id: 2, roomName: "Room 302", capacity: 30, status: "Active" },
  { id: 3, roomName: "Room 303", capacity: 20, status: "Unavailable" },
  { id: 4, roomName: "Engineering Lab", capacity: 40, status: "Active" }
];

const tableBody = document.getElementById("roomTableBody");
const searchInput = document.getElementById("roomSearch");
const statusFilter = document.getElementById("roomStatusFilter");
const modal = document.getElementById("roomModal");
const form = document.getElementById("roomForm");
const modalTitle = document.getElementById("roomModalTitle");
const roomNameInput = document.getElementById("roomName");
const capacityInput = document.getElementById("roomCapacity");
const statusInput = document.getElementById("roomStatus");
const formNotice = document.getElementById("roomFormNotice");
let editingId = null;

function renderRooms() {
  const searchTerm = searchInput.value.trim().toLowerCase();
  const statusTerm = statusFilter.value;
  const records = rooms.filter((room) => {
    const matchesSearch =
      room.roomName.toLowerCase().includes(searchTerm) ||
      String(room.capacity).includes(searchTerm);
    const matchesStatus =
      statusTerm === "All" || room.status === statusTerm;
    return matchesSearch && matchesStatus;
  });

  document.getElementById("roomCount").textContent =
    `${records.length} room${records.length === 1 ? "" : "s"}`;

  if (records.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="4" class="px-5 py-10 text-center text-sm text-slate-500">
          No rooms match the selected search.
        </td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = records.map((room) => `
    <tr class="border-t border-slate-100 text-sm text-slate-700">
      <td class="px-5 py-4 font-bold text-slate-900">${room.roomName}</td>
      <td class="px-5 py-4">${room.capacity} persons</td>
      <td class="px-5 py-4">
        <span class="rounded-full px-2.5 py-1 text-xs font-bold ${
          room.status === "Active"
            ? "bg-emerald-50 text-emerald-700"
            : "bg-slate-100 text-slate-600"
        }">${room.status}</span>
      </td>
      <td class="px-5 py-4">
        <button
          type="button"
          class="edit-room rounded-md border border-slate-200 px-3 py-1.5 text-xs font-bold text-navy-700 hover:bg-slate-50"
          data-id="${room.id}"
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
  const error = document.getElementById(`${input.id}Error`);
  if (error) {
    error.textContent = message;
  }
}

function validateForm() {
  let isValid = true;
  setFieldError(roomNameInput, "");
  setFieldError(capacityInput, "");

  const name = roomNameInput.value.trim();
  const capacity = Number(capacityInput.value);

  if (!name) {
    setFieldError(roomNameInput, "Room name is required.");
    isValid = false;
  } else if (rooms.some((room) =>
    room.roomName.toLowerCase() === name.toLowerCase() &&
    room.id !== editingId
  )) {
    setFieldError(roomNameInput, "A room with this name already exists.");
    isValid = false;
  }

  if (!capacityInput.value) {
    setFieldError(capacityInput, "Capacity is required.");
    isValid = false;
  } else if (!Number.isInteger(capacity) || capacity < 1) {
    setFieldError(capacityInput, "Enter a valid capacity.");
    isValid = false;
  }

  return isValid;
}

function openModal(room = null) {
  form.reset();
  setFieldError(roomNameInput, "");
  setFieldError(capacityInput, "");
  formNotice.classList.add("hidden");

  if (room) {
    editingId = room.id;
    modalTitle.textContent = "Edit Room";
    roomNameInput.value = room.roomName;
    capacityInput.value = room.capacity;
    statusInput.value = room.status;
  } else {
    editingId = null;
    modalTitle.textContent = "Add Room";
  }

  modal.classList.remove("is-hidden");
  roomNameInput.focus();
}

function closeModal() {
  modal.classList.add("is-hidden");
  editingId = null;
}

document.getElementById("addRoomButton").addEventListener("click", () => openModal());
document.getElementById("closeRoomModal").addEventListener("click", closeModal);
document.getElementById("cancelRoomModal").addEventListener("click", closeModal);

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
    roomName: roomNameInput.value.trim(),
    capacity: Number(capacityInput.value),
    status: statusInput.value
  };
  const wasEditing = Boolean(editingId);

  if (wasEditing) {
    const index = rooms.findIndex((room) => room.id === editingId);
    rooms[index] = { ...rooms[index], ...data };
  } else {
    rooms.unshift({
      id: Math.max(...rooms.map((room) => room.id)) + 1,
      ...data
    });
  }

  closeModal();
  renderRooms();

  const pageNotice = document.getElementById("roomPageNotice");
  pageNotice.className =
    "mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700";
  pageNotice.textContent = wasEditing
    ? "Room updated successfully."
    : "Room added successfully.";
  pageNotice.classList.remove("hidden");
});

tableBody.addEventListener("click", (event) => {
  const editButton = event.target.closest(".edit-room");
  if (editButton) {
    const room = rooms.find(
      (item) => item.id === Number(editButton.dataset.id)
    );
    openModal(room);
  }
});

roomNameInput.addEventListener("input", () => setFieldError(roomNameInput, ""));
capacityInput.addEventListener("input", () => setFieldError(capacityInput, ""));
searchInput.addEventListener("input", renderRooms);
statusFilter.addEventListener("change", renderRooms);

const menuButton = document.getElementById("menuButton");
const sidebar = document.getElementById("dashboardSidebar");
const overlay = document.getElementById("dashboardOverlay");
if (menuButton && sidebar && overlay) {
  menuButton.addEventListener("click", () => {
    sidebar.classList.add("is-open");
    overlay.classList.add("is-visible");
  });
  overlay.addEventListener("click", () => {
    sidebar.classList.remove("is-open");
    overlay.classList.remove("is-visible");
  });
}

renderRooms();
