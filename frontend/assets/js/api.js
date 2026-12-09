window.CapstoneApi = (() => {
  const isLocalHost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const baseUrl = window.CAPSTONE_API_URL ||
    (window.location.protocol === "file:" || isLocalHost
      ? "http://localhost:3000/api"
      : "/api");

  function getToken() {
    return localStorage.getItem("capstoneToken");
  }

  function getUser() {
    const value = localStorage.getItem("capstoneUser");
    return value ? JSON.parse(value) : null;
  }

  function saveAuth(token, user) {
    localStorage.setItem("capstoneToken", token);
    localStorage.setItem("capstoneUser", JSON.stringify(user));
  }

  function clearAuth() {
    localStorage.removeItem("capstoneToken");
    localStorage.removeItem("capstoneUser");
  }

  async function request(path, options = {}) {
    const headers = {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    };

    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    let response;
    try {
      response = await fetch(`${baseUrl}${path}`, { ...options, headers });
    } catch (error) {
      throw new Error("Cannot connect to the backend API. Start the server on port 3000.");
    }

    const payload = await response.json().catch(() => ({
      success: false,
      message: "The server returned an invalid response.",
      errors: [],
    }));

    if (!response.ok) {
      const details = Array.isArray(payload.errors) && payload.errors.length
        ? ` ${payload.errors.join(". ")}`
        : "";
      const error = new Error(`${payload.message || "Request failed."}${details}`);
      error.status = response.status;
      error.payload = payload;
      if (response.status === 401 && path !== "/auth/login") {
        clearAuth();
        const loginPage = window.location.pathname.includes("/pages/")
          ? "../login.html"
          : "login.html";
        window.location.href = loginPage;
      }
      throw error;
    }

    return payload.data;
  }

  return {
    baseUrl,
    getToken,
    getUser,
    saveAuth,
    clearAuth,
    request,
  };
})();

document.addEventListener("DOMContentLoaded", () => {
  const pageName = window.location.pathname.split("/").pop() || "";
  const user = window.CapstoneApi.getUser();
  const allowedPages = {
    coordinator: ["dashboard.html", "panelists.html", "availability.html", "students.html", "rooms.html", "schedules.html", "conflicts.html", "publishing.html"],
    panelist: ["panelist-dashboard.html", "panelist-availability.html", "panelist-print.html"],
    student: ["student-schedule.html"],
  };
  const loginPage = pageName === "login.html";
  if (!loginPage && user?.role && !allowedPages[user.role]?.includes(pageName)) {
    const destination = {
      coordinator: "dashboard.html",
      panelist: "panelist-dashboard.html",
      student: "student-schedule.html",
    }[user.role];
    const relativeDestination = window.location.pathname.includes("/pages/")
      ? destination
      : `pages/${destination}`;
    window.location.replace(relativeDestination);
    return;
  }
  const inferredRole = pageName.startsWith("panelist")
    ? "panelist"
    : pageName.startsWith("student")
      ? "student"
      : "coordinator";
  const role = ["coordinator", "panelist", "student"].includes(user?.role)
    ? user.role
    : inferredRole;
  const roleLabels = {
    coordinator: "Coordinator",
    panelist: "Panelist",
    student: "Student group",
  };
  const navigation = {
    coordinator: [
      { href: "dashboard.html", label: "Overview", icon: "grid" },
      { href: "panelists.html", label: "Panelists", icon: "users" },
      { href: "availability.html", label: "Availability", icon: "calendar" },
      { href: "students.html", label: "Student groups", icon: "graduation" },
      { href: "rooms.html", label: "Rooms", icon: "building" },
      { href: "schedules.html", label: "Schedules", icon: "clock" },
      { href: "publishing.html", label: "Review & publish", icon: "send" },
    ],
    panelist: [
      { href: "panelist-dashboard.html", label: "My dashboard", icon: "grid" },
      { href: "panelist-availability.html", label: "My availability", icon: "calendar" },
      { href: "panelist-print.html", label: "Print schedule", icon: "printer" },
    ],
    student: [
      { href: "student-schedule.html", label: "My schedule", icon: "calendar" },
    ],
  };
  const icons = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
    graduation: '<path d="m2 10 10-5 10 5-10 5-10-5Z"/><path d="M6 12v5c3 3 9 3 12 0v-5M22 10v6"/>',
    building: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 21v-4h6v4M8 7h1M15 7h1M8 11h1M15 11h1"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    printer: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/>',
  };

  function makeIcon(name) {
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("fill", "none");
    icon.setAttribute("stroke", "currentColor");
    icon.setAttribute("stroke-width", "1.7");
    icon.setAttribute("stroke-linecap", "round");
    icon.setAttribute("stroke-linejoin", "round");
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = icons[name];
    return icon;
  }

  function renderSidebar(sidebar) {
    const brand = document.createElement("div");
    brand.className = "sidebar-brand";
    brand.innerHTML = '<span class="sidebar-brand-mark" aria-hidden="true">CD</span><span class="sidebar-brand-copy"><strong>Defense Desk</strong><small>Scheduling workspace</small></span>';
    const closeNavigation = document.createElement("button");
    closeNavigation.className = "sidebar-close";
    closeNavigation.type = "button";
    closeNavigation.setAttribute("aria-label", "Close navigation");
    closeNavigation.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m18 6-12 12M6 6l12 12"/></svg>';
    brand.append(closeNavigation);

    const sectionLabel = document.createElement("p");
    sectionLabel.className = "sidebar-section-label";
    sectionLabel.textContent = "WORKSPACE";

    const nav = document.createElement("nav");
    nav.className = "sidebar-nav";
    nav.setAttribute("aria-label", `${roleLabels[role]} navigation`);
    navigation[role].forEach((item) => {
      const link = document.createElement("a");
      const isActive = item.href === pageName;
      link.className = `sidebar-link${isActive ? " is-active" : ""}`;
      link.href = item.href;
      link.append(makeIcon(item.icon));
      const label = document.createElement("span");
      label.textContent = item.label;
      link.append(label);
      if (isActive) link.setAttribute("aria-current", "page");
      nav.append(link);
    });

    const account = document.createElement("div");
    account.className = "sidebar-account";
    const name = user?.name || roleLabels[role];
    const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    const avatar = document.createElement("span");
    avatar.className = "sidebar-avatar";
    avatar.textContent = initials || "U";
    const identity = document.createElement("span");
    identity.className = "sidebar-identity";
    const userName = document.createElement("strong");
    userName.textContent = name;
    const userRole = document.createElement("small");
    userRole.textContent = roleLabels[role];
    identity.append(userName, userRole);
    const signOut = document.createElement("a");
    signOut.className = "sidebar-signout";
    signOut.href = "../login.html";
    signOut.setAttribute("aria-label", "Sign out");
    signOut.title = "Sign out";
    signOut.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg>';
    account.append(avatar, identity, signOut);

    sidebar.replaceChildren(brand, sectionLabel, nav, account);
    sidebar.setAttribute("aria-label", `${roleLabels[role]} portal navigation`);
  }

  document.querySelectorAll("#currentYear").forEach((element) => {
    element.textContent = new Date().getFullYear();
  });

  const sidebar = document.getElementById("dashboardSidebar");
  if (sidebar) renderSidebar(sidebar);

  const menuButton = document.getElementById("menuButton");
  const overlay = document.getElementById("dashboardOverlay");
  if (menuButton && sidebar && overlay) {
    function setMenuOpen(isOpen, restoreFocus = false) {
      sidebar.classList.toggle("is-open", isOpen);
      overlay.classList.toggle("is-visible", isOpen);
      menuButton.setAttribute("aria-expanded", isOpen.toString());
      menuButton.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
      menuButton.textContent = isOpen ? "Close" : "Menu";
      overlay.setAttribute("aria-hidden", (!isOpen).toString());
      document.body.classList.toggle("navigation-open", isOpen);
      if (isOpen) sidebar.querySelector("a")?.focus();
      else if (restoreFocus) menuButton.focus();
    }

    menuButton.addEventListener("click", () => {
      setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
    });
    overlay.addEventListener("click", () => setMenuOpen(false));
    sidebar.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setMenuOpen(false));
    });
    sidebar.querySelector(".sidebar-close")?.addEventListener("click", () => setMenuOpen(false, true));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
        setMenuOpen(false, true);
      }
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth >= 1024) setMenuOpen(false);
    });
  }

  document.querySelectorAll('a[href*="login.html"]').forEach((link) => {
    link.addEventListener("click", () => window.CapstoneApi.clearAuth());
  });
});
