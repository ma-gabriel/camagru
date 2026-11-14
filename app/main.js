const logoutButton = document.getElementById("logout-button");
if (!logoutButton) throw "need an username element";

logoutButton.addEventListener("click", () => {
  fetch("/_backend/Plogout", {
    method: "POST",
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.success) {
        window.location.href = "/login";
      }
    });
});
