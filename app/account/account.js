const usernameElement = document.getElementById("username");
const pfpElement = document.getElementById("pfp");
if (!usernameElement) throw "need an username element";
fetch("/_backend/account")
  .then((res) => res.json())
  .then((res) => {
    if (res.success) {
      usernameElement.textContent = res.data.username;
      pfpElement.src = "/_pfp/" + res.data.pfp;
    } else document.location.assign("/login");
  });
