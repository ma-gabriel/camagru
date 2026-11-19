import { showNotification } from "/notification.js";

document
  .getElementById("register-form")
  ?.addEventListener("submit", (event) => {
    event.preventDefault();
    const email = document.getElementById("email");
    const username = document.getElementById("username");
    const password = document.getElementById("password");
    const conf_password = document.getElementById("password-confirmation");

    if (!email || !username || !password || !conf_password) return;

    // Password confirmation
    if (conf_password.value !== password.value) {
      showNotification("Passwords do not match.");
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

    const formData = new FormData();

    formData.append("email", email.value);
    formData.append("username", username.value);
    formData.append("password", password.value);

    fetch("/_backend/register", {
      method: "POST",
      body: formData,
    })
      .then((res) => res.json())
      .then((res) => {
        if (res.success) {
          showNotification("go see your mails, you have 10 minutes", "success");
        } else {
          showNotification(res.error);
        }
      })
      .catch(() => {
        showNotification("Something went wrong. Please try again.");
      });
  });
