const logoutButton = document.getElementById("logout-button");
const topRightPfpImg = document.getElementById("top-right-pfp");
const topRightButtonAccount = document.getElementById("account-button-top-right");
const collectionFromHeader = document.getElementById("collections-header");
const postFromHeader = document.getElementById("post-header");
const topRightButtonLikes = document.getElementById("button-top-right-likes");

import { hideNotification } from "./notification.js";
window["hideNotification"] = hideNotification;

if (!logoutButton) throw "need an username element";

logoutButton.addEventListener("click", () => {
  fetch("/_backend/logout", {
    method: "POST",
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.success) {
        sessionStorage.removeItem("connected");
        sessionStorage.removeItem("pfp");
        window.location.href = "/login";
      }
    });
});

if (!topRightPfpImg) throw "need the top right pfp element";
export function changePfp() {
  let pfp = sessionStorage.getItem("pfp");
  if (pfp !== null) {
    topRightPfpImg.src = "/_pfp/" + pfp;
    return;
  }

  fetch("/_backend/account")
    .then((res) => res.json())
    .then((res) => {
      if (res.success) {
        topRightPfpImg.src = "/_pfp/" + res.data.pfp;
        sessionStorage.setItem("pfp", res.data.pfp);
      } else {
        sessionStorage.removeItem("connected");
      }
    });
}

if (sessionStorage.getItem("connected")) changePfp();

topRightButtonAccount.removeAttribute("href");
topRightButtonAccount.addEventListener("click", () => {
  if (sessionStorage.getItem("connected")) location.href = "/account"
  else location.href = "/login";
})

postFromHeader.removeAttribute("href");
postFromHeader.addEventListener("click", () => {
  if (sessionStorage.getItem("connected")) location.href = "/edit"
  else location.href = "/login";
})

collectionFromHeader.removeAttribute("href");
collectionFromHeader.addEventListener("click", () => {
  if (sessionStorage.getItem("connected")) location.href = "/collections"
  else location.href = "/login";
})

topRightButtonLikes.removeAttribute("href");
topRightButtonLikes.addEventListener("click", () => {
  if (sessionStorage.getItem("connected")) location.href = "/likes"
  else location.href = "/login";
})