window.CapstoneApi = (() => {
  const baseUrl = window.CAPSTONE_API_URL ||
    `${window.location.protocol === "file:" ? "http://localhost:3000" : `${window.location.protocol}//${window.location.hostname}:3000`}/api`;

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
  const menuButton = document.getElementById("menuButton");
  const sidebar = document.getElementById("dashboardSidebar");
  const overlay = document.getElementById("dashboardOverlay");

  if (menuButton && sidebar && overlay) {
    function setMenuOpen(isOpen) {
      sidebar.classList.toggle("is-open", isOpen);
      overlay.classList.toggle("is-visible", isOpen);
      menuButton.setAttribute("aria-expanded", isOpen.toString());
      menuButton.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
      menuButton.textContent = isOpen ? "Close" : "Menu";
      overlay.setAttribute("aria-hidden", (!isOpen).toString());
    }

    menuButton.addEventListener("click", () => {
      setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
    });
    overlay.addEventListener("click", () => setMenuOpen(false));
    sidebar.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setMenuOpen(false));
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    });
  }

  document.querySelectorAll('a[href*="login.html"]').forEach((link) => {
    link.addEventListener("click", () => window.CapstoneApi.clearAuth());
  });
});
