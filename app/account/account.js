const username = document.getElementById("username");
if (!username) throw 'need an username element';

fetch("/_backend/account")
  .then((res) => res.json())
  .then((res) => {
    alert(JSON.stringify(res));
    res.success
      ? (username.textContent = res.data.username)
      : document.location.assign("/login");
  });
