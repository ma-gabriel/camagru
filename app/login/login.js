import { showNotification } from "/notification.js";

document.getElementById("login-form")?.addEventListener("submit", (event) => {
  event.preventDefault();

  const email = document.getElementById("email");
  const password = document.getElementById("password");
  if (!email || !password) return;

  const formData = new FormData();

  formData.append("email", email.value);
  formData.append("password", password.value);

  fetch("/_backend/Plogin", {
    method: "POST",
    body: formData,
  })
    .then((res) => res.json())
    .then((res) => {
      if (res.success) document.location.assign("/account");
      else showNotification(res.error);
    });
});
