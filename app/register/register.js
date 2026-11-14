import { showNotification } from "/notification.js";

document
  .getElementById("register-form")
  ?.addEventListener("submit", (event) => {
    event.preventDefault();

    const email = document.getElementById("email");
    const username = document.getElementById("username");
    const password = document.getElementById("password");
    const conf_password = document.getElementById("password-confirmation");
    if (!email || !password || !password || !conf_password) return;

    if (conf_password.value && conf_password.value !== password.value) return;

    const formData = new FormData();

    formData.append("email", email.value);
    formData.append("username", username.value);
    formData.append("password", password.value);

    fetch("/_backend/Pregister", {
      method: "POST",
      body: formData,
    })
    .then((res) => res.json())
    .then((res) => {
      if (res.success) document.location.assign("/account");
      else showNotification(res.error);
    });
  });
