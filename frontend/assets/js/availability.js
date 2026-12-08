const panelistInput = document.getElementById("availabilityPanelist");
const dateInput = document.getElementById("availabilityDate");
const startInput = document.getElementById("availabilityStart");
const endInput = document.getElementById("availabilityEnd");
const form = document.getElementById("availabilityForm");
const tableBody = document.getElementById("availabilityTableBody");
const searchInput = document.getElementById("availabilitySearch");
const notice = document.getElementById("availabilityNotice");
const panelistField = panelistInput.closest("div");
let records = [];
let panelists = [];
let editingId = null;
const user = window.CapstoneApi.getUser();

function showNotice(message, isSuccess = false) {
  notice.className = isSuccess
    ? "mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
    : "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";
  notice.textContent = message;
  notice.classList.remove("hidden");
}

async function loadData() {
  try {
    if (user?.role === "coordinator") {
      [panelists, records] = await Promise.all([
        window.CapstoneApi.request("/panelists"),
        window.CapstoneApi.request("/availability"),
      ]);
    } else if (user?.role === "panelist" && user.panelistId) {
      panelists = [{ id: user.panelistId, name: user.name }];
      records = await window.CapstoneApi.request("/availability");
      panelistField.classList.add("hidden");
    } else {
      throw new Error("Only coordinators and panelists can manage availability.");
    }

    panelistInput.replaceChildren();
    panelists.forEach((panelist) =>
      panelistInput.append(new Option(panelist.name, panelist.id))
    );
    if (user.role === "panelist") {
      panelistInput.value = String(user.panelistId);
    }
    render();
  } catch (error) {
    showNotice(error.message);
  }
}

function formatDate(value) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00`));
}

function formatTime(value) {
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

function render() {
  const term = searchInput.value.trim().toLowerCase();
  const filtered = records.filter((record) => {
    const panelist = panelists.find((item) => item.id === record.panelistId);
    return !term || [panelist?.name, record.date].join(" ").toLowerCase().includes(term);
  });

  document.getElementById("availabilityCount").textContent =
    `${filtered.length} record${filtered.length === 1 ? "" : "s"}`;
  tableBody.innerHTML = filtered.length
    ? filtered.map((record) => {
        const panelist = panelists.find((item) => item.id === record.panelistId);
        return `<tr class="border-t text-sm">
          <td class="px-5 py-4 font-bold">${panelist?.name || `Panelist ${record.panelistId}`}</td>
          <td class="px-5 py-4">${formatDate(record.date)}</td>
          <td class="px-5 py-4">${formatTime(record.startTime)} - ${formatTime(record.endTime)}</td>
          <td class="px-5 py-4"><span class="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">Available</span></td>
          <td class="px-5 py-4">
            <button type="button" class="edit-availability rounded-md border px-3 py-1.5 text-xs font-bold" data-id="${record.id}">Edit</button>
            <button type="button" class="delete-availability rounded-md border px-3 py-1.5 text-xs font-bold text-red-600" data-id="${record.id}">Delete</button>
          </td>
        </tr>`;
      }).join("")
    : '<tr><td colspan="5" class="px-5 py-10 text-center text-slate-500">No availability records match.</td></tr>';
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!panelistInput.value || !dateInput.value || !startInput.value ||
      !endInput.value || endInput.value <= startInput.value) {
    showNotice("Complete all fields and ensure end time is later than start time.");
    return;
  }

  const body = JSON.stringify({
    panelistId: Number(panelistInput.value),
    date: dateInput.value,
    startTime: startInput.value,
    endTime: endInput.value,
  });

  try {
    if (editingId) {
      await window.CapstoneApi.request(`/availability/${editingId}`, { method: "PUT", body });
    } else {
      await window.CapstoneApi.request("/availability", { method: "POST", body });
    }
    form.reset();
    editingId = null;
    await loadData();
    showNotice("Availability saved successfully.", true);
  } catch (error) {
    showNotice(error.message);
  }
});

tableBody.addEventListener("click", async (event) => {
  const edit = event.target.closest(".edit-availability");
  const remove = event.target.closest(".delete-availability");

  if (edit) {
    const record = records.find((item) => item.id === Number(edit.dataset.id));
    editingId = record.id;
    panelistInput.value = String(record.panelistId);
    dateInput.value = record.date;
    startInput.value = record.startTime;
    endInput.value = record.endTime;
  }

  if (remove) {
    try {
      await window.CapstoneApi.request(`/availability/${remove.dataset.id}`, { method: "DELETE" });
      await loadData();
      showNotice("Availability deleted successfully.", true);
    } catch (error) {
      showNotice(error.message);
    }
  }
});

searchInput.addEventListener("input", render);
loadData();
