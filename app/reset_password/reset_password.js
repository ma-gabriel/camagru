const resetForm = document.getElementById("reset-password-form");

const passwordInput = document.getElementById("password");
const confirmInput = document.getElementById("confirm-password");

const tokenInput = document.getElementById("reset-token");

const message = document.getElementById("reset-message");
const submitButton = resetForm.querySelector('button[type="submit"]');

// Retrieve token from URL
const params = new URLSearchParams(window.location.search);

const token = params.get("token");

if (!token) {
  message.textContent = "Invalid or missing reset link.";
  message.classList.add("error");
  submitButton.disabled = true;
} else {
  tokenInput.value = token;
}

// Display messages
function showMessage(text, type) {
  message.textContent = text;
  message.className = "reset-message " + type;
}

// Submit form
resetForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const password = passwordInput.value;
  const confirmPassword = confirmInput.value;

  if (!token) {
    showMessage("Invalid reset link.", "error");
    return;
  }

  if (password !== confirmPassword) {
    showMessage("Passwords do not match.", "error");
    return;
  }

  if (password.length < 8) {
    showMessage("Password must contain at least 8 characters.", "error");
    return;
  }
  // Password strength validation (frontend only)
  const passwordRules = [
    {
      test: /.{8,}/,
      message: "Password must contain at least 8 characters.",
    },
    {
      test: /[A-Z]/,
      message: "Password must contain at least one uppercase letter.",
    },
    {
      test: /[a-z]/,
      message: "Password must contain at least one lowercase letter.",
    },
    {
      test: /[0-9]/,
      message: "Password must contain at least one number.",
    },
    {
      test: /[^A-Za-z0-9]/,
      message: "Password must contain at least one special character.",
    },
  ];

  for (const rule of passwordRules) {
    if (!rule.test.test(password.value)) {
      showNotification(rule.message);
      return;
    }
  }

  submitButton.disabled = true;

  showMessage("Updating your password...", "success");

  try {
    const formData = new FormData();
    formData.append("password", password);

    const response = await fetch("/_backend/reset_password", {
      method: "POST",
      body: formData,
    });

    const result = await response.json();

    if (result.success) {
      showMessage("Password changed successfully! Redirecting...", "success");

      resetForm.reset();

      setTimeout(() => {
        window.location.href = "/login";
      }, 2000);
    } else {
      showMessage(
        result.error === "invalid_or_expired_token"
          ? "This reset link is invalid or has expired."
          : "Something went wrong. Please try again.",
        "error",
      );

      submitButton.disabled = false;
    }
  } catch (error) {
    showMessage("Unable to contact the server. Please try again.", "error");

    submitButton.disabled = false;
  }
});
