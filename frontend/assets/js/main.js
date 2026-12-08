const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const rememberInput = document.getElementById("rememberMe");
const togglePasswordButton = document.getElementById("togglePassword");
const formStatus = document.getElementById("formStatus");
const currentYear = document.getElementById("currentYear");
if (currentYear) currentYear.textContent = new Date().getFullYear();
const savedEmail = localStorage.getItem("rememberedEmail");
if (savedEmail) { emailInput.value = savedEmail; rememberInput.checked = true; }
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
  if (!email) { setFieldError(emailInput, "emailError", "Email address is required."); isValid = false; }
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setFieldError(emailInput, "emailError", "Enter a valid email address."); isValid = false; }
  if (!password) { setFieldError(passwordInput, "passwordError", "Password is required."); isValid = false; }
  else if (password.length < 6) { setFieldError(passwordInput, "passwordError", "Password must be at least 6 characters."); isValid = false; }
  return isValid;
}
togglePasswordButton.addEventListener("click", () => {
  const show = passwordInput.type === "password";
  passwordInput.type = show ? "text" : "password";
  togglePasswordButton.textContent = show ? "Hide" : "Show";
  togglePasswordButton.setAttribute("aria-pressed", show.toString());
});
[emailInput, passwordInput].forEach(input => input.addEventListener("input", () => input.classList.remove("is-invalid")));
loginForm.addEventListener("submit", event => {
  event.preventDefault();
  if (!validateLoginForm()) {
    formStatus.className = "mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700";
    formStatus.textContent = "Please correct the highlighted fields.";
    formStatus.classList.remove("hidden");
    return;
  }
  if (rememberInput.checked) localStorage.setItem("rememberedEmail", emailInput.value.trim());
  else localStorage.removeItem("rememberedEmail");
  formStatus.className = "mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700";
  formStatus.textContent = "Frontend validation passed. Authentication is not implemented yet.";
  formStatus.classList.remove("hidden");
  setTimeout(() => { window.location.href = "pages/dashboard.html"; }, 700);
});
