const usernameElement = document.getElementById("username");
if (!usernameElement) throw 'need an username element';

fetch("/_backend/account")
  .then((res) => res.json())
  .then((res) => {
    alert(JSON.stringify(res))
    res.success
      ? (usernameElement.textContent = res.data.username)
      : document.location.assign("/login");
  });
