
// need html at the end of that file to be used inside the body + CSS imported too

let notificationTimeout;

export function showNotification(message, type = "error", title = null) {

  const notification = document.getElementById("notification");
  const icon = document.getElementById("notification-icon");
  const notificationTitle = document.getElementById("notification-title");
  const notificationMessage = document.getElementById("notification-message");

  // Clear previous timeout
  clearTimeout(notificationTimeout);

  // Configure notification
  notification.className = "notification " + type;

  notificationMessage.textContent = message;

  // Set title and icon depending on type
  const settings = {
    error: {
      title: "Nope",
      icon: "!"
    },
    success: {
      title: "Awesome",
      icon: "✓"
    },
    warning: {
      title: "Careful !",
      icon: "⚠"
    },
    info: {
      title: "Hey !",
      icon: "i"
    }
  };

  notificationTitle.textContent =
    title || settings[type].title;

  icon.textContent = settings[type].icon;

  // Show notification
  requestAnimationFrame(() => {
    notification.classList.add("show");
  });

  // Automatically hide after 4 seconds
  notificationTimeout = setTimeout(() => {
    hideNotification();
  }, 4000);
}

export function hideNotification() {
  const notification = document.getElementById("notification");
  notification.classList.remove("show");
}

/*
    <!-- Notification Container -->
    <div id="notification-container" aria-live="polite" aria-atomic="true">
      <div id="notification" class="notification">
        <div class="notification-icon" id="notification-icon">!</div>

        <div class="notification-content">
          <h3 id="notification-title">Oops!</h3>
          <p id="notification-message">Something went wrong.</p>
        </div>

        <button class="notification-close" onclick="hideNotification()">
          &times;
        </button>
      </div>
    </div>
*/