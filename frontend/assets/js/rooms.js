const tableBody = document.getElementById("roomTableBody");
const searchInput = document.getElementById("roomSearch");
const statusFilter = document.getElementById("roomStatusFilter");
const modal = document.getElementById("roomModal");
const form = document.getElementById("roomForm");
const nameInput = document.getElementById("roomName");
const capacityInput = document.getElementById("roomCapacity");
const statusInput = document.getElementById("roomStatus");
const formNotice = document.getElementById("roomFormNotice");
let rooms = [];
let editingId = null;

function setError(input, message) {
  input.classList.toggle("is-invalid", Boolean(message));
  input.setAttribute("aria-invalid", Boolean(message).toString());
  const error = document.getElementById(`${input.id}Error`);
  if (error) error.textContent = message;
}

function showNotice(message, isSuccess = false) {
  const notice = document.getElementById("roomPageNotice");
  notice.className = isSuccess
    ? "mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
    : "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";
  notice.textContent = message;
  notice.classList.remove("hidden");
}

async function loadRooms() {
  try {
    rooms = await window.CapstoneApi.request("/rooms");
    renderRooms();
  } catch (error) {
    showNotice(error.message);
  }
}

function renderRooms() {
  const term = searchInput.value.trim().toLowerCase();
  const status = statusFilter.value.toLowerCase();
  const records = rooms.filter((room) =>
    (!term || [room.name, room.location, String(room.capacity)].join(" ").toLowerCase().includes(term)) &&
    (status === "all" || room.status === status)
  );

  document.getElementById("roomCount").textContent =
    `${records.length} room${records.length === 1 ? "" : "s"}`;
  tableBody.innerHTML = records.length
    ? records.map((room) => `
      <tr class="border-t border-slate-100 text-sm text-slate-700">
        <td class="px-5 py-4 font-bold text-slate-900">${room.name}</td>
        <td class="px-5 py-4">${room.capacity} persons</td>
        <td class="px-5 py-4"><span class="rounded-full px-2.5 py-1 text-xs font-bold ${room.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}">${room.status === "active" ? "Active" : "Unavailable"}</span></td>
        <td class="px-5 py-4"><button type="button" class="edit-room rounded-md border px-3 py-1.5 text-xs font-bold" data-id="${room.id}">Edit</button></td>
      </tr>
    `).join("")
    : '<tr><td colspan="4" class="px-5 py-10 text-center text-sm text-slate-500">No rooms match the selected search.</td></tr>';
}

function openModal(room = null) {
  form.reset();
  setError(nameInput, "");
  setError(capacityInput, "");
  formNotice.classList.add("hidden");
  editingId = room ? room.id : null;
  document.getElementById("roomModalTitle").textContent = room ? "Edit Room" : "Add Room";

  if (room) {
    nameInput.value = room.name;
    capacityInput.value = room.capacity;
    statusInput.value = room.status === "active" ? "Active" : "Unavailable";
  }

  modal.classList.remove("is-hidden");
  nameInput.focus();
}

function closeModal() {
  modal.classList.add("is-hidden");
  editingId = null;
}

document.getElementById("addRoomButton").addEventListener("click", () => openModal());
document.getElementById("closeRoomModal").addEventListener("click", closeModal);
document.getElementById("cancelRoomModal").addEventListener("click", closeModal);
modal.addEventListener("click", (event) => {
  if (event.target === modal) closeModal();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const wasEditing = Boolean(editingId);
  setError(nameInput, "");
  setError(capacityInput, "");

  const capacity = Number(capacityInput.value);
  let valid = true;
  if (!nameInput.value.trim()) {
    setError(nameInput, "Room name is required.");
    valid = false;
  }
  if (!Number.isInteger(capacity) || capacity < 1) {
    setError(capacityInput, "Enter a valid capacity.");
    valid = false;
  }
  if (!valid) return;

  const body = JSON.stringify({
    name: nameInput.value.trim(),
    capacity,
    location: "",
    status: statusInput.value.toLowerCase(),
  });

  try {
    if (editingId) {
      await window.CapstoneApi.request(`/rooms/${editingId}`, { method: "PUT", body });
    } else {
      await window.CapstoneApi.request("/rooms", { method: "POST", body });
    }
    closeModal();
    showNotice(wasEditing ? "Room updated successfully." : "Room added successfully.", true);
    await loadRooms();
  } catch (error) {
    showNotice(error.message);
  }
});

tableBody.addEventListener("click", (event) => {
  const edit = event.target.closest(".edit-room");
  if (edit) {
    openModal(rooms.find((room) => room.id === Number(edit.dataset.id)));
  }
});

searchInput.addEventListener("input", renderRooms);
statusFilter.addEventListener("change", renderRooms);
loadRooms();
