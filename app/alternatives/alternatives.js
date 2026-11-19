import { showNotification } from "/notification.js";

document.addEventListener("DOMContentLoaded", () => {
  /* ===================================== ACCORDION ===================================== */

  const helpOptions = document.querySelectorAll(".help-option");

  helpOptions.forEach((option) => {
    option.addEventListener("toggle", () => {
      if (!option.open) return;

      helpOptions.forEach((other) => {
        if (other !== option) {
          other.open = false;
        }
      });
    });
  });

  /* ===================================== FORM CONFIGURATION ===================================== */

  const forms = {
    "resend-form": {
      endpoint: "/_backend/resend_mail",
      loading: "Sending...",
      success:
        "If your account needs verification, you'll receive an email shortly.",
    },

    "password-reset-form": {
      endpoint: "/_backend/forgot_password",
      loading: "Sending...",
      success:
        "If an account matches that email address, you'll receive a reset link shortly.",
    },

    "username-recovery-form": {
      endpoint: "/_backend/forgot-username",
      loading: "Sending...",
      success:
        "If an account matches that email address, you'll receive an email shortly.",
    },
  };

  /* ===================================== FORM SUBMISSIONS ===================================== */

  Object.entries(forms).forEach(([formId, config]) => {
    const form = document.getElementById(formId);

    if (!form) return;

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const button = form.querySelector("button[type='submit']");

      if (!button || button.disabled) return;

      const originalText = button.textContent;

      button.disabled = true;

      button.textContent = config.loading;

      try {
        const response = await fetch(config.endpoint, {
          method: "POST",
          body: new FormData(form),
          headers: {
            Accept: "application/json",
          },
        });

        let result;

        try {
          result = await response.json();
        } catch {
          throw new Error("Invalid server response.");
        }

        if (!response.ok || !result.success) {
          throw new Error(result.error || "Request failed.");
        }

        showNotification(result.message, "success");

        form.reset();
      } catch (error) {
        console.error("Account assistance error:", error);
        showNotification(error);
      } finally {
        button.disabled = false;

        button.textContent = originalText;
      }
    });
  });
});
