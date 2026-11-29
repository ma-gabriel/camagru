// ==========================================
// PUBLISH PAGE INITIALIZATION
// ==========================================

let previewURL = null;

async function initializePublishPage() {
  const preview = document.getElementById("publish-preview-image");

  const fileInput = document.getElementById("final-image");

  try {
    const blob = await getDraftImage();

    if (!blob || blob.type !== "image/png" || blob.size === 0) {
      location.href = "/new";
      return;
    }

    // Create a temporary URL for the preview.

    previewURL = URL.createObjectURL(blob);

    preview.src = previewURL;

    // Convert Blob into a File.

    const file = new File([blob], "creation.png", {
      type: "image/png",
      lastModified: Date.now(),
    });

    // Put the File into the native file input.

    const transfer = new DataTransfer();

    transfer.items.add(file);

    fileInput.files = transfer.files;
  } catch (error) {
    console.error("Could not load draft:", error);
    location.href = "/new";
  }
}

// ==========================================
// CLEANUP
// ==========================================

window.addEventListener("pagehide", () => {
  if (previewURL) {
    URL.revokeObjectURL(previewURL);
  }
});

initializePublishPage();

// ==========================================
// PUBLISH FORM
// ==========================================

const publishForm = document.getElementById("publish-form");

publishForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const button = publishForm.querySelector("button");

  const formData = new FormData(publishForm);

  button.disabled = true;

  try {
    const response = await fetch("_backend/publish", {
      method: "POST",
      body: formData,
    });

    const data = await response.json();

    if (data.success) {
      alert("Your creation has been published!");

      // Remove temporary drafts.
      await deleteDraftImage();

      // Remove the saved editor session too.
      await deleteEditorDraft();

      // Navigate wherever your backend tells us.
      window.location.assign(data.redirect || "/posts");
    } else {
      alert(data.error || "Could not publish your creation.");
    }
  } catch (error) {
    console.error(error);

    alert("Something went wrong while publishing.");
  } finally {
    button.disabled = false;
  }
});
