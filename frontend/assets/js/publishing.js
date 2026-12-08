const draftSchedules = [
  {
    id: 1,
    group: "GreenTech",
    project: "Smart Urban Farming",
    date: "2026-12-15",
    start: "09:00",
    end: "10:00",
    room: "Room 301",
    panelists: ["Dr. Maria Santos", "Engr. John Reyes"],
    status: "Draft",
    validation: "Validated"
  },
  {
    id: 2,
    group: "SafeCampus",
    project: "Campus Emergency Response",
    date: "2026-12-16",
    start: "14:00",
    end: "15:00",
    room: "Engineering Lab",
    panelists: ["Dr. Carlo Dela Cruz"],
    status: "Draft",
    validation: "Validated"
  },
  {
    id: 3,
    group: "HealthWise",
    project: "Community Health Monitor",
    date: "2026-12-17",
    start: "11:00",
    end: "12:00",
    room: "Room 303",
    panelists: ["Prof. Ana Mendoza"],
    status: "Draft",
    validation: "Needs review"
  }
];

const tableBody = document.getElementById("reviewTableBody");
const statusFilter = document.getElementById("reviewStatusFilter");
const searchInput = document.getElementById("reviewSearch");
const reviewModal = document.getElementById("reviewModal");
const reviewModalTitle = document.getElementById("reviewModalTitle");
let selectedId = null;

function formatDate(value) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(new Date(`${value}T00:00:00`));
}

function formatTime(value) {
  const [hourValue, minute] = value.split(":").map(Number);
  return `${hourValue % 12 || 12}:${String(minute).padStart(2, "0")} ${
    hourValue >= 12 ? "PM" : "AM"
  }`;
}

function renderSchedules() {
  const searchTerm = searchInput.value.trim().toLowerCase();
  const statusTerm = statusFilter.value;

  const records = draftSchedules
    .filter((schedule) => {
      const matchesSearch = [
        schedule.group,
        schedule.project,
        schedule.date,
        schedule.room,
        schedule.status,
        ...schedule.panelists
      ].join(" ").toLowerCase().includes(searchTerm);
      const matchesStatus =
        statusTerm === "All" || schedule.status === statusTerm;
      return matchesSearch && matchesStatus;
    })
    .sort((first, second) =>
      `${first.date}${first.start}`.localeCompare(
        `${second.date}${second.start}`
      )
    );

  document.getElementById("reviewCount").textContent =
    `${records.length} schedule${records.length === 1 ? "" : "s"}`;

  if (records.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="px-5 py-10 text-center text-sm text-slate-500">
          No schedules match the selected filters.
        </td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = records.map((schedule) => `
    <tr class="border-t border-slate-100 text-sm text-slate-700">
      <td class="px-5 py-4 whitespace-nowrap">
        <p class="font-bold text-slate-900">${formatDate(schedule.date)}</p>
        <p class="mt-1 text-xs text-slate-500">${formatTime(schedule.start)} - ${formatTime(schedule.end)}</p>
      </td>
      <td class="px-5 py-4">
        <p class="font-bold text-slate-900">${schedule.group}</p>
        <p class="mt-1 text-xs text-slate-500">${schedule.project}</p>
      </td>
      <td class="px-5 py-4 whitespace-nowrap">${schedule.room}</td>
      <td class="px-5 py-4">
        <span class="rounded-full px-2.5 py-1 text-xs font-bold ${
          schedule.validation === "Validated"
            ? "bg-emerald-50 text-emerald-700"
            : "bg-amber-50 text-amber-700"
        }">${schedule.validation}</span>
      </td>
      <td class="px-5 py-4">
        <span class="status-badge ${
          schedule.status === "Published"
            ? "status-published"
            : schedule.status === "Cancelled"
              ? "status-cancelled"
              : "status-draft"
        }">${schedule.status}</span>
      </td>
      <td class="px-5 py-4">
        <div class="flex gap-2 whitespace-nowrap">
          <button
            type="button"
            class="review-schedule rounded-md border border-slate-200 px-3 py-1.5 text-xs font-bold text-navy-700 hover:bg-slate-50"
            data-id="${schedule.id}"
          >
            Review
          </button>
          ${
            schedule.status === "Draft"
              ? `<button type="button" class="publish-schedule rounded-md border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50" data-id="${schedule.id}">Publish</button>`
              : ""
          }
        </div>
      </td>
    </tr>
  `).join("");
}

function openReview(schedule) {
  selectedId = schedule.id;
  reviewModalTitle.textContent = `${schedule.group} - Schedule Review`;
  document.getElementById("reviewGroup").textContent = schedule.group;
  document.getElementById("reviewProject").textContent = schedule.project;
  document.getElementById("reviewDate").textContent =
    `${formatDate(schedule.date)} | ${formatTime(schedule.start)} - ${formatTime(schedule.end)}`;
  document.getElementById("reviewRoom").textContent = schedule.room;
  document.getElementById("reviewPanelists").textContent =
    schedule.panelists.join(", ");
  document.getElementById("reviewStatus").textContent = schedule.status;
  document.getElementById("reviewValidation").textContent =
    schedule.validation;

  const publishButton = document.getElementById("confirmPublishButton");
  publishButton.disabled =
    schedule.status !== "Draft" ||
    schedule.validation !== "Validated";
  publishButton.textContent =
    schedule.status === "Published"
      ? "Already Published"
      : schedule.status === "Cancelled"
        ? "Schedule Cancelled"
        : schedule.validation !== "Validated"
          ? "Validation Required"
          : "Publish Schedule";

  reviewModal.classList.remove("is-hidden");
}

function closeReview() {
  reviewModal.classList.add("is-hidden");
  selectedId = null;
}

function publishSchedule(schedule) {
  if (
    schedule.status !== "Draft" ||
    schedule.validation !== "Validated"
  ) {
    showNotice(
      "This schedule cannot be published until validation succeeds.",
      false
    );
    return;
  }

  if (
    window.confirm(
      `Publish the defense schedule for ${schedule.group}?`
    )
  ) {
    schedule.status = "Published";
    closeReview();
    renderSchedules();
    showNotice("Schedule published successfully.", true);
  }
}

function showNotice(message, isSuccess) {
  const notice = document.getElementById("publishingNotice");
  notice.className = isSuccess
    ? "mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
    : "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";
  notice.textContent = message;
  notice.classList.remove("hidden");
}

tableBody.addEventListener("click", (event) => {
  const reviewButton = event.target.closest(".review-schedule");
  const publishButton = event.target.closest(".publish-schedule");

  if (reviewButton) {
    const schedule = draftSchedules.find(
      (item) => item.id === Number(reviewButton.dataset.id)
    );
    openReview(schedule);
  }

  if (publishButton) {
    const schedule = draftSchedules.find(
      (item) => item.id === Number(publishButton.dataset.id)
    );
    publishSchedule(schedule);
  }
});

document.getElementById("closeReviewModal").addEventListener("click", closeReview);
document.getElementById("cancelReviewModal").addEventListener("click", closeReview);
reviewModal.addEventListener("click", (event) => {
  if (event.target === reviewModal) {
    closeReview();
  }
});

document.getElementById("confirmPublishButton").addEventListener("click", () => {
  const schedule = draftSchedules.find((item) => item.id === selectedId);
  if (schedule) {
    publishSchedule(schedule);
  }
});

document.getElementById("cancelScheduleButton").addEventListener("click", () => {
  const schedule = draftSchedules.find((item) => item.id === selectedId);
  if (
    schedule &&
    schedule.status === "Draft" &&
    window.confirm(`Cancel the schedule for ${schedule.group}?`)
  ) {
    schedule.status = "Cancelled";
    closeReview();
    renderSchedules();
    showNotice("Schedule cancelled.", false);
  }
});

searchInput.addEventListener("input", renderSchedules);
statusFilter.addEventListener("change", renderSchedules);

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

renderSchedules();
