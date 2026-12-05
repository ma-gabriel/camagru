const usernameElement = document.getElementById("username");
const usernameForm = document.getElementById("profile-form");
const pfpElement = document.getElementById("pfp");
const emailForm = document.getElementById("email-change-form");
const deleteButton = document.getElementById("delete-button");
const changePictureButton = document.getElementById("change-picture-button");
const pictureInput = document.getElementById("profile-picture-input");
const commentNotifications = document.getElementById("comment-notifications");

import { showNotification } from "/notification.js";
import { changePfp } from "/main.js";

// Load account information
fetch("/_backend/account")
  .then((res) => res.json())
  .then((res) => {
    if (res.success) {
      sessionStorage.setItem("pfp", res.data.pfp);
      sessionStorage.setItem("connected", "true");

      commentNotifications.toggleAttribute("checked", res.data.mail_comments);
      usernameElement.textContent = res.data.username;
      pfpElement.src = "/_pfp/" + encodeURIComponent(res.data.pfp);
    } else {
      sessionStorage.removeItem("connected");
      document.location.assign("/login");
    }
  })
  .catch(console.error);

// Open file picker
changePictureButton.addEventListener("click", () => {
  pictureInput.click();
});

// Handle selected image
pictureInput.addEventListener("change", async () => {
  const file = pictureInput.files[0];

  if (!file) return;

  // Basic validation
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
    "image/avif",
  ];

  if (!allowedTypes.includes(file.type)) {
    showNotification(
      "Unsupported image format. Please use JPEG, PNG, GIF, WebP or AVIF.",
    );
    pictureInput.value = "";
    return;
  }

  // Preview image
  const previewURL = URL.createObjectURL(file);
  const previousPicture = pfpElement.src;

  pfpElement.src = previewURL;

  // Prepare upload
  const formData = new FormData();
  formData.append("pfp", file);

  try {
    changePictureButton.disabled = true;
    changePictureButton.textContent = "Uploading...";

    const response = await fetch("/_backend/pfp", {
      method: "POST",
      body: formData,
    });

    let result;
    try {
      result = await response.json();
    } catch {
      throw new Error(response.statusText);
    }

    if (!response.ok || !result.success) {
      throw new Error(result.error || "Upload failed.");
    }

    // Update stored profile picture
    sessionStorage.setItem("pfp", result.data.pfp);

    // Update actual image
    pfpElement.src = "/_pfp/" + encodeURIComponent(result.data.pfp);
    changePfp();
  } catch (error) {
    console.error(error);

    showNotification(error.message);

    // Restore previous picture
    pfpElement.src = previousPicture;
  } finally {
    changePictureButton.disabled = false;
    changePictureButton.textContent = "Change picture";

    pictureInput.value = "";
    URL.revokeObjectURL(previewURL);
  }
});

document.addEventListener("DOMContentLoaded", () => {
  const usernameInput = document.getElementById("nickname");
  const saveButton = usernameForm.querySelector(".save-profile-button");

  usernameForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const nickname = usernameInput.value.trim();

    if (!nickname) {
      alert("Please enter a nickname.");
      return;
    }

    if (nickname.length > 30) {
      alert("Your nickname cannot exceed 30 characters.");
      return;
    }

    saveButton.disabled = true;

    try {
      const response = await fetch("_backend/username", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          nickname: nickname,
        }),
      });

      const data = await response.json();

      if (!data.success) {
        showNotification(data.error || "Something went wrong.");
        return;
      }

      showNotification("now called " + nickname, "success", "username updated");
      usernameElement.innerText = nickname;
    } catch (error) {
      console.error(error);
      showNotification("A server error occurred. Please try again.");
    } finally {
      saveButton.disabled = false;
    }
  });
});

emailForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const button = emailForm.querySelector("button");
  const formData = new FormData(emailForm);
  button.disabled = true;

  try {
    const response = await fetch("_backend/request_email_change", {
      method: "POST",
      body: formData,
    });

    const data = await response.json();

    if (data.success) {
      showNotification(
        "Confirmation links have been sent to both email addresses.",
        "success",
      );
      emailForm.reset();
    } else {
      showNotification(data.error);
    }
  } catch (error) {
    showNotification("something went wrong");
  } finally {
    button.disabled = false;
  }
});

deleteButton.addEventListener("click", () => {
  fetch("_backend/request_account_delete", { method: "POST" })
    .then((res) => res.json())
    .then((res) => {
      if (res.success) {
        showNotification("you should have received a mail", "success");
        return;
      }
      showNotification(res.error ?? "something failed, try again please");
      console.error(err.message);
    })
    .catch((err) => {
      showNotification("Something failed, try again please");
      console.error(err.message);
    });
});

commentNotifications.addEventListener("change", async () => {
  const previousValue = !commentNotifications.checked;

  commentNotifications.disabled = true;

  try {
    const response = await fetch("/_backend/update_comment_notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        enabled: commentNotifications.checked ? 1 : 0,
      }),
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || "Could not update preference");
    }
  } catch (error) {
    console.error(error);

    commentNotifications.checked = previousValue;

    showNotification(error);
  } finally {
    commentNotifications.disabled = false;
  }
});
