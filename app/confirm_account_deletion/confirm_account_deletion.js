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

  // Remove token from browser address bar
  history.replaceState(null, "", window.location.pathname);

  // Validate URL parameters
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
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
    await new Promise((r) => setTimeout(r, 250));
    if (
      !confirm("ARE YOU SURE to want to delete your account, no take backs")
    ) {
      location.assign("/");
      return;
    }
    const response = await fetch("/_backend/confirm_account_deletion", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        token: token
      }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.error || "confirmation failed");
    }
    if (data.success) {
      showResult(
        "success",
        "Account deleted!",
        "Your account is now deleted.",
        "The good news is, you can create a new account from that mail address :D",
        "✓",
      );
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
      "We could not complete your account deletion.",
      errorMessage,
      "✕",
    );

    console.error("Email confirmation error:", error);
  }
});
