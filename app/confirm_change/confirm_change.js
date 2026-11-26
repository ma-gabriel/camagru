document.addEventListener("DOMContentLoaded", async () => {
  const title = document.getElementById("confirmation-title");
  const description = document.getElementById("confirmation-description");
  const label = document.getElementById("confirmation-label");
  const icon = document.getElementById("confirmation-icon");
  const message = document.getElementById("confirmation-message");
  const button = document.getElementById("confirmation-button");

  function showResult(type, heading, text, details, symbol) {
    title.textContent = heading;
    description.textContent = text;
    message.textContent = details;
    icon.textContent = symbol;

    label.textContent =
      type === "success" ? "ALL DONE!" : "SOMETHING WENT WRONG";

    icon.className = "confirmation-icon " + type;

    button.hidden = false;
  }

  let params = new URLSearchParams(document.location.search);
  // Retrieve token from URL fragment

  const token = params.get("token");
  const type = params.get("type");

  // Remove token from browser address bar
  history.replaceState(null, "", window.location.pathname);

  // Validate URL parameters
  if (
    !token ||
    !/^[a-f0-9]{64}$/.test(token) ||
    !["old", "new"].includes(type)
  ) {
    showResult(
      "error",
      "Invalid link!",
      "We could not verify your confirmation link.",
      "Please check the link in your email or request a new email change.",
      "✕",
    );

    return;
  }

  try {
    const response = await fetch("/_backend/confirm_email_change", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        token: token,
        type: type,
      }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.error || "confirmation failed");
    }
    // Both email addresses have been confirmed
    if (data.message === "email successfully changed") {
      showResult(
        "success",
        "Email changed!",
        "Your email address has been successfully updated.",
        "Both email addresses have been verified.",
        "✓",
      );
    } else if (data.message === "email confirmation received") {
      showResult(
        "success",
        "Almost there!",
        "One more step to go.",
        data.remaining_confirmation === "old"
          ? "We are still waiting for confirmation from your old email address."
          : "We are still waiting for confirmation from your new email address.",
        "✉",
      );

      button.textContent = "Back to account →";
    } else {
      throw new Error("unexpected_response");
    }
  } catch (error) {
    let errorMessage = "Something went wrong. Please try again.";

    if (error.message === "invalid or expired token") {
      errorMessage =
        "This confirmation link is invalid or has expired. Please request a new email change.";
    }

    showResult(
      "error",
      "Confirmation failed!",
      "We could not complete your email change.",
      errorMessage,
      "✕",
    );

    console.error("Email confirmation error:", error);
  }
});
