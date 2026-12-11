const user = window.CapstoneApi.getUser();
const isCoordinator = user?.role === "coordinator";
const isPanelist = user?.role === "panelist";

const dateInput = document.getElementById("availabilityDate");
const startInput = document.getElementById("availabilityStart");
const endInput = document.getElementById("availabilityEnd");
const statusInput = document.getElementById("availabilityStatus");
const form = document.getElementById("availabilityForm");
const tableBody = document.getElementById("availabilityTableBody");
const searchInput = document.getElementById("availabilitySearch");
const panelistFilter = document.getElementById("availabilityPanelistFilter");
const dateFilter = document.getElementById("availabilityDateFilter");
const notice = document.getElementById("availabilityNotice");
const cancelEditButton = document.getElementById("availabilityCancelEdit");
const submitButton = form?.querySelector('[type="submit"]');
const panelistName = document.getElementById("panelistName");
const isCoordinatorPage = Boolean(panelistFilter);
const isPanelistPage = Boolean(form);

let records = [];
let panelists = [];
let editingId = null;
let calendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatCalendarDate(date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(date);
}

function renderCalendar() {
  const calendar = document.getElementById("availabilityCalendar");
  const title = document.getElementById("availabilityCalendarTitle");
  if (!calendar || !title) return;

  title.textContent = formatCalendarDate(calendarMonth);
  const first = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const cells = [];

  for (let index = 0; index < 42; index += 1) {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const key = dateKey(date);
    const dayRecords = records.filter((record) => record.date === key);
    const isOutside = date.getMonth() !== calendarMonth.getMonth();
    const isToday = key === dateKey(new Date());

    cells.push(`
      <div class="availability-calendar-day ${isOutside ? "is-outside" : ""}">
        <span class="${isToday ? "is-today" : ""}">${date.getDate()}</span>
        ${dayRecords.map((record) => `
          <button type="button" class="availability-calendar-record is-${record.status || "available"}" data-availability-id="${record.id}">
            ${formatTime(record.startTime)}–${formatTime(record.endTime)}
            ${isCoordinator ? ` · ${escapeHtml(record.name || `Panelist ${record.panelistId}`)}` : ""}
          </button>
        `).join("")}
      </div>
    `);
  }

  calendar.innerHTML = `
    <div class="availability-calendar-weekdays">${weekdays.map((day) => `<span>${day}</span>`).join("")}</div>
    <div class="availability-calendar-grid">${cells.join("")}</div>
  `;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function showNotice(message, isSuccess = false) {
  if (!notice) return;

  notice.className = isSuccess
    ? "mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
    : "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";
  notice.textContent = message;
  notice.classList.remove("hidden");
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

function appendCell(row, text, className = "px-5 py-4") {
  const cell = document.createElement("td");
  cell.className = className;
  cell.textContent = text;
  row.append(cell);
  return cell;
}

function render() {
  const term = searchInput?.value.trim().toLowerCase() || "";
  const selectedPanelistId = panelistFilter?.value || "";
  const selectedDate = dateFilter?.value || "";
  const filtered = records.filter((record) => {
    const panelist = panelists.find(
      (item) => String(item.id) === String(record.panelistId)
    );
    const searchText = [
      record.name,
      record.email,
      record.department,
      record.specialization,
      panelist?.name,
      panelist?.email,
      record.date,
      record.startTime,
      record.endTime,
    ].join(" ").toLowerCase();

    return (
      (!term || searchText.includes(term)) &&
      (!selectedPanelistId ||
        String(record.panelistId) === selectedPanelistId) &&
      (!selectedDate || record.date === selectedDate)
    );
  });

  const count = document.getElementById("availabilityCount");
  if (count) {
    count.textContent =
      `${filtered.length} record${filtered.length === 1 ? "" : "s"}`;
  }

  tableBody.replaceChildren();
  if (filtered.length === 0) {
    const row = document.createElement("tr");
    const cell = appendCell(
      row,
      "No availability records match.",
      "px-5 py-10 text-center text-slate-500"
    );
    cell.colSpan = isCoordinator ? 4 : 5;
    tableBody.append(row);
    return;
  }

  filtered.forEach((record) => {
    const row = document.createElement("tr");
    row.className = "border-t text-sm";

    if (isCoordinator) {
      const panelist = panelists.find(
        (item) => String(item.id) === String(record.panelistId)
      );
      appendCell(
        row,
        record.name || panelist?.name || `Panelist ${record.panelistId}`,
        "px-5 py-4 font-bold"
      );
      appendCell(row, formatDate(record.date));
      appendCell(
        row,
        `${formatTime(record.startTime)} - ${formatTime(record.endTime)}`
      );
    } else {
      appendCell(row, formatDate(record.date), "px-5 py-4 font-bold");
      appendCell(row, formatTime(record.startTime));
      appendCell(row, formatTime(record.endTime));
    }

    const statusCell = appendCell(row, "");
    const status = document.createElement("span");
    status.className =
      record.status === "unavailable"
        ? "rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700"
        : "rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700";
    status.textContent =
      record.status === "unavailable" ? "Unavailable" : "Available";
    statusCell.append(status);

    if (isPanelist) {
      const actions = document.createElement("td");
      actions.className = "px-5 py-4";

      const edit = document.createElement("button");
      edit.type = "button";
      edit.className =
        "edit-availability rounded-md border px-3 py-1.5 text-xs font-bold";
      edit.dataset.id = record.id;
      edit.textContent = "Edit";

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className =
        "delete-availability ml-2 rounded-md border px-3 py-1.5 text-xs font-bold text-red-600";
      remove.dataset.id = record.id;
      remove.textContent = "Delete";

      actions.append(edit, remove);
      row.append(actions);
    }

    tableBody.append(row);
  });
}

async function loadData() {
  try {
    if (isCoordinator && isCoordinatorPage) {
      [panelists, records] = await Promise.all([
        window.CapstoneApi.request("/panelists"),
        window.CapstoneApi.request("/availability"),
      ]);

      if (panelistFilter) {
        panelistFilter.replaceChildren(new Option("All panelists", ""));
        panelists.forEach((panelist) =>
          panelistFilter.append(new Option(panelist.name, panelist.id))
        );
      }
    } else if (isPanelist && isPanelistPage && user.panelistId) {
      records = await window.CapstoneApi.request("/availability");
      if (panelistName) {
        panelistName.textContent = user.name || "Panelist";
      }
    } else {
      throw new Error("This availability page is unavailable for your account.");
    }

    render();
    renderCalendar();
    return true;
  } catch (error) {
    showNotice(error.message);
    return false;
  }
}

function resetForm() {
  form.reset();
  editingId = null;
  if (submitButton) submitButton.textContent = "Save Availability";
  cancelEditButton?.classList.add("hidden");
}

if (form && isPanelist) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (
      !dateInput.value ||
      !startInput.value ||
      !endInput.value ||
      endInput.value <= startInput.value
    ) {
      showNotice("Complete all fields and ensure end time is later than start time.");
      return;
    }

    const body = JSON.stringify({
      panelistId: Number(user.panelistId),
      date: dateInput.value,
      startTime: startInput.value,
      endTime: endInput.value,
      status: statusInput?.value || "available",
    });

    try {
      if (editingId) {
        await window.CapstoneApi.request(`/availability/${editingId}`, {
          method: "PUT",
          body,
        });
      } else {
        await window.CapstoneApi.request("/availability", {
          method: "POST",
          body,
        });
      }

      resetForm();
      if (await loadData()) {
        showNotice("Availability saved successfully.", true);
      }
    } catch (error) {
      showNotice(error.message);
    }
  });
}

if (tableBody) {
  tableBody.addEventListener("click", async (event) => {
    if (!isPanelist) return;

    const edit = event.target.closest(".edit-availability");
    const remove = event.target.closest(".delete-availability");

    if (edit) {
      const record = records.find(
        (item) => String(item.id) === edit.dataset.id
      );
      if (!record) return;

      editingId = record.id;
      dateInput.value = record.date;
      startInput.value = record.startTime;
      endInput.value = record.endTime;
      if (statusInput) statusInput.value = record.status || "available";
      if (submitButton) submitButton.textContent = "Update Availability";
      cancelEditButton?.classList.remove("hidden");
      form.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    if (remove) {
      try {
        await window.CapstoneApi.request(
          `/availability/${remove.dataset.id}`,
          { method: "DELETE" }
        );
        if (String(editingId) === remove.dataset.id) resetForm();
        if (await loadData()) {
          showNotice("Availability deleted successfully.", true);
        }
      } catch (error) {
        showNotice(error.message);
      }
    }
  });
}

searchInput?.addEventListener("input", render);
panelistFilter?.addEventListener("change", render);
dateFilter?.addEventListener("change", render);
document
  .getElementById("refreshAvailability")
  ?.addEventListener("click", loadData);
cancelEditButton?.addEventListener("click", resetForm);
document.getElementById("availabilityPreviousMonth")?.addEventListener("click", () => {
  calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1);
  renderCalendar();
});
document.getElementById("availabilityNextMonth")?.addEventListener("click", () => {
  calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1);
  renderCalendar();
});
document.getElementById("availabilityToday")?.addEventListener("click", () => {
  const now = new Date();
  calendarMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  renderCalendar();
});

if (form && isCoordinator) {
  form.classList.add("hidden");
}

loadData();
