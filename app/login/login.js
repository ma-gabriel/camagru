import { showNotification } from "/notification.js";

document.getElementById("login-form")?.addEventListener("submit", (event) => {
  event.preventDefault();

  const username = document.getElementById("username");
  const password = document.getElementById("password");
  if (!username || !password) return;

  const formData = new FormData();

  formData.append("username", username.value);
  formData.append("password", password.value);

  fetch("/_backend/login", {
    method: "POST",
    body: formData,
  })
    .then((res) => res.json())
    .then((res) => {
      if (res.success) {
        sessionStorage.setItem("connected", "true");
        document.location.assign("/account");
      } else showNotification(res.error);
    });
});
