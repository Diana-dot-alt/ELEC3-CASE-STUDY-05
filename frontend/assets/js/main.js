const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const rememberInput = document.getElementById("rememberMe");
const togglePasswordButton = document.getElementById("togglePassword");
const formStatus = document.getElementById("formStatus");
const currentYear = document.getElementById("currentYear");

if (currentYear) currentYear.textContent = new Date().getFullYear();

const savedEmail = localStorage.getItem("rememberedEmail");
if (savedEmail) {
  emailInput.value = savedEmail;
  rememberInput.checked = true;
}

function setFieldError(input, id, message) {
  input.classList.toggle("is-invalid", Boolean(message));
  input.setAttribute("aria-invalid", Boolean(message).toString());
  document.getElementById(id).textContent = message;
}

function validateLoginForm() {
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  let isValid = true;

  setFieldError(emailInput, "emailError", "");
  setFieldError(passwordInput, "passwordError", "");

  if (!email) {
    setFieldError(emailInput, "emailError", "Email address is required.");
    isValid = false;
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    setFieldError(emailInput, "emailError", "Enter a valid email address.");
    isValid = false;
  }

  if (!password) {
    setFieldError(passwordInput, "passwordError", "Password is required.");
    isValid = false;
  }

  return isValid;
}

function showStatus(message, isSuccess) {
  formStatus.className = `login-status ${isSuccess ? "is-success" : "is-error"}`;
  formStatus.textContent = message;
  formStatus.classList.remove("hidden");
}

togglePasswordButton.addEventListener("click", () => {
  const show = passwordInput.type === "password";
  passwordInput.type = show ? "text" : "password";
  togglePasswordButton.textContent = show ? "Hide" : "Show";
  togglePasswordButton.setAttribute("aria-pressed", show.toString());
});

[emailInput, passwordInput].forEach((input) =>
  input.addEventListener("input", () => {
    const errorId = input === emailInput ? "emailError" : "passwordError";
    setFieldError(input, errorId, "");
    formStatus.classList.add("hidden");
  })
);

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!validateLoginForm()) {
    showStatus("Please correct the highlighted fields.", false);
    (emailInput.classList.contains("is-invalid") ? emailInput : passwordInput).focus();
    return;
  }

  const submitButton = loginForm.querySelector('button[type="submit"]');
  const submitLabel = submitButton.querySelector("span");
  submitButton.disabled = true;
  submitButton.setAttribute("aria-busy", "true");
  submitLabel.textContent = "Signing you in...";
  formStatus.classList.add("hidden");

  if (rememberInput.checked) {
    localStorage.setItem("rememberedEmail", emailInput.value.trim());
  } else {
    localStorage.removeItem("rememberedEmail");
  }

  try {
    const data = await window.CapstoneApi.request("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: emailInput.value.trim(),
        password: passwordInput.value,
      }),
    });

    window.CapstoneApi.saveAuth(data.token, data.user);
    showStatus("Login successful. Redirecting...", true);

    const destination = {
      coordinator: "pages/dashboard.html",
      panelist: "pages/panelist-dashboard.html",
      student: "pages/student-schedule.html",
    }[data.user.role];

    setTimeout(() => {
      window.location.href = destination || "pages/dashboard.html";
    }, 500);
  } catch (error) {
    showStatus(error.message, false);
    submitButton.disabled = false;
    submitButton.removeAttribute("aria-busy");
    submitLabel.textContent = "Sign in";
  }
});
