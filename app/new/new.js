// ==========================================
// ELEMENTS
// ==========================================

checkIfDraftPresent().then((hasDraft) => {
  if (hasDraft) location.replace("/edit");
});

const imageInput = document.getElementById("image-input");
const dropZone = document.getElementById("drop-zone");

const previewContainer = document.getElementById("image-preview-container");
const imagePreview = document.getElementById("image-preview");

const nextButton = document.getElementById("next-button");
const removeButton = document.getElementById("remove-image");
const errorMessage = document.getElementById("upload-error");
const createPage = document.getElementById("create-page");
const imageDetails = document.getElementById("image-details");
const changeButton = document.getElementById("change-image");

// CAMERA ELEMENTS
const cameraVideo = document.getElementById("camera-video");
const cameraPlaceholder = document.getElementById("camera-placeholder");
const cameraButton = document.getElementById("camera-button");
const cameraError = document.getElementById("camera-error");
const webcamPreview = document.querySelector(".webcam-preview");
// CAMERA STATE
let cameraStream = null;
let cameraReady = false;

// ==========================================
// CONFIGURATION
// ==========================================

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

const ALLOWED_TYPES = {
  "image/jpeg": "jpg",
  "image/avif": "avif",
  "image/png": "png",
  "image/webp": "webp",
};

let selectedImage = null;
let previewURL = null;

// ==========================================
// INDEXEDDB
// ==========================================

function getDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("IndexedDB is not supported."));
      return;
    }

    const request = indexedDB.open("ImageEditorDB", 3);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains("drafts")) {
        db.createObjectStore("drafts");
      }
    };

    request.onsuccess = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains("drafts")) {
        db.close();
        reject(
          new Error(
            "Database exists but the 'drafts' object store is missing.",
          ),
        );
        return;
      }

      db.onversionchange = () => {
        db.close();
      };

      resolve(db);
    };

    request.onerror = () => {
      reject(request.error);
    };

    request.onblocked = () => {
      console.warn("IndexedDB upgrade blocked by another connection.");
    };
  });
}

async function saveImage(imageData) {
  const db = await getDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction("drafts", "readwrite");

    transaction.objectStore("drafts").put(imageData, "current-image");

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };

    transaction.onabort = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

async function clearStoredImage() {
  const db = await getDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction("drafts", "readwrite");

    transaction.objectStore("drafts").delete("current-image");

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };

    transaction.onabort = () => {
      db.close();
      reject(transaction.error);
    };
  });
}
// ==========================================
// IMAGE VALIDATION
// ==========================================

// Check the actual file signature (magic bytes).
// Never trust file extensions or MIME types alone.
async function detectImageType(file) {
  // Read enough bytes to inspect PNG chunks and AVIF brands
  const buffer = await file
    .slice(0, Math.min(file.size, 1024 * 1024))
    .arrayBuffer();

  const bytes = new Uint8Array(buffer);

  const ascii = (offset, length) =>
    String.fromCharCode(...bytes.slice(offset, offset + length));

  // JPEG
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // GIF
  if (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a") {
    return "image/gif";
  }

  // PNG / APNG
  if (
    bytes[0] === 0x89 &&
    ascii(1, 3) === "PNG" &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    // APNG is a PNG containing an animation control chunk (acTL)

    let offset = 8;

    while (offset + 12 <= bytes.length) {
      const length =
        bytes[offset] * 0x1000000 +
        (bytes[offset + 1] << 16) +
        (bytes[offset + 2] << 8) +
        bytes[offset + 3];

      const chunk = ascii(offset + 4, 4);

      if (chunk === "acTL") {
        return "image/apng";
      }

      if (chunk === "IDAT") {
        break;
      }

      offset += length + 12;
    }

    return "image/png";
  }

  // WEBP
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") {
    return "image/webp";
  }

  // AVIF
  if (ascii(4, 4) === "ftyp") {
    const brands = [ascii(8, 4)];

    for (let i = 16; i + 4 <= bytes.length; i += 4) {
      brands.push(ascii(i, 4));
    }

    if (brands.includes("avif") || brands.includes("avis")) {
      return "image/avif";
    }
  }

  return null;
}

// ==========================================
// IMAGE PROCESSING
// ==========================================

async function validateImage(file) {
  if (!file) {
    throw new Error("No file selected.");
  }

  // Check size

  if (file.size === 0) {
    throw new Error("This file is empty.");
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error("Image is too large. Maximum size is 25 MB.");
  }

  // Check actual format

  const detectedType = await detectImageType(file);

  if (!detectedType || !ALLOWED_TYPES[detectedType]) {
    throw new Error("Unsupported image format. Use PNG, JPG or WEBP.");
  }

  // Create a clean Blob with the verified MIME type

  const blob = new Blob([file], {
    type: detectedType,
  });

  // Actually decode the image.
  // This catches corrupted or invalid image files.

  let bitmap;

  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    throw new Error("This image is corrupted or cannot be decoded.");
  }

  const width = bitmap.width;
  const height = bitmap.height;

  bitmap.close();

  if (width === 0 || height === 0) {
    throw new Error("Invalid image dimensions.");
  }

  return {
    blob,
    type: detectedType,
    name: file.name,
    width,
    height,
  };
}

// ==========================================
// IMAGE SELECTION
// ==========================================

async function handleImage(file) {
  errorMessage.textContent = "";
  nextButton.disabled = true;

  try {
    if (cameraReady) {
      stopCamera();
    }

    const imageData = await validateImage(file);

    // Keep the original image data available.

    selectedImage = imageData;

    // Generate a preview URL

    if (previewURL) {
      URL.revokeObjectURL(previewURL);
    }

    previewURL = URL.createObjectURL(imageData.blob);

    imagePreview.src = previewURL;

    previewContainer.hidden = false;

    // Save image for the next page

    await saveImage(imageData);

    // Everything is valid!

    nextButton.disabled = false;
    // Switch to preview mode
    createPage.classList.add("has-image");

    // Display image information
    imageDetails.textContent = `${imageData.name} · ${imageData.width} × ${imageData.height}`;
  } catch (error) {
    selectedImage = null;

    previewContainer.hidden = true;

    errorMessage.textContent = error.message;
    createPage.classList.remove("has-image");

    await clearStoredImage();
  }
}

// ==========================================
// FILE INPUT
// ==========================================

imageInput.addEventListener("change", (event) => {
  const file = event.target.files[0];
  // Allows selecting the same file again later
  imageInput.value = "";
  if (file) {
    handleImage(file);
  }
});

// ==========================================
// DRAG & DROP
// ==========================================

dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();

  dropZone.classList.add("dragging");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("dragging");
});

dropZone.addEventListener("drop", (event) => {
  event.preventDefault();

  dropZone.classList.remove("dragging");

  const file = event.dataTransfer.files[0];

  if (file) {
    handleImage(file);
  }
});

// ==========================================
// REMOVE IMAGE
// ==========================================
removeButton.addEventListener("click", async () => {
  stopCamera();
  await resetImage();
});

changeButton.addEventListener("click", () => {
  imageInput.click();
});

nextButton.addEventListener("click", () => {
  if (!selectedImage) return;

  window.location.href = "/edit";
});

// ==========================================
// CAMERA MANAGEMENT
// ==========================================

async function startCamera() {
  cameraError.textContent = "";

  if (!navigator.mediaDevices?.getUserMedia) {
    cameraError.textContent =
      "Your browser does not support webcam access. Use HTTPS or localhost.";

    return;
  }

  cameraButton.disabled = true;
  cameraButton.textContent = "Starting camera...";

  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: false,
    });

    cameraVideo.srcObject = cameraStream;

    await cameraVideo.play();

    cameraReady = true;

    webcamPreview.classList.add("camera-active");

    cameraButton.innerHTML =
      '<span class="camera-button-icon">●</span> Take picture';
  } catch (error) {
    console.error("Camera error:", error);

    if (error.name === "NotAllowedError") {
      cameraError.textContent =
        "Camera permission denied. Please allow camera access in your browser.";
    } else if (error.name === "NotFoundError") {
      cameraError.textContent = "No camera was found on your device.";
    } else if (error.name === "NotReadableError") {
      cameraError.textContent =
        "Your camera is already being used by another application.";
    } else {
      cameraError.textContent = "Unable to access your camera.";
    }

    stopCamera();
  } finally {
    cameraButton.disabled = false;

    if (!cameraReady) {
      cameraButton.innerHTML =
        '<span class="camera-button-icon">●</span> Take picture';
    }
  }
}

// ==========================================
// STOP CAMERA
// ==========================================

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => {
      track.stop();
    });
    cameraStream = null;
  }
  cameraVideo.srcObject = null;
  cameraReady = false;
  webcamPreview.classList.remove("camera-active");
  cameraButton.disabled = false;
  cameraButton.innerHTML =
    '<span class="camera-button-icon">●</span> Enable camera';
}
window.addEventListener("pagehide", stopCamera);

// ==========================================
// TAKE PICTURE
// ==========================================

async function takePicture() {
  if (!cameraReady) return;

  if (!cameraVideo.videoWidth || !cameraVideo.videoHeight) {
    cameraError.textContent = "Camera is not ready yet.";
    return;
  }

  cameraButton.disabled = true;
  cameraButton.textContent = "Capturing...";

  try {
    // Create a canvas with the camera's native resolution

    const canvas = document.createElement("canvas");

    canvas.width = cameraVideo.videoWidth;
    canvas.height = cameraVideo.videoHeight;

    const context = canvas.getContext("2d");

    // Mirror the image to match the webcam preview

    context.translate(canvas.width, 0);
    context.scale(-1, 1);

    context.drawImage(cameraVideo, 0, 0, canvas.width, canvas.height);

    // Convert canvas into a JPEG Blob

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error("Could not capture image."));
        },
        "image/jpeg",
        0.95,
      );
    });

    // Stop camera once the picture is captured

    stopCamera();

    // Pass the picture through our EXISTING validation pipeline

    const file = new File([blob], `webcam-${Date.now()}.jpg`, {
      type: "image/jpeg",
    });

    await handleImage(file);
  } catch (error) {
    console.error("Capture error:", error);

    cameraError.textContent = "Something went wrong while taking the picture.";

    cameraButton.disabled = false;
  }
}
cameraButton.addEventListener("click", async () => {
  if (!cameraReady) {
    await startCamera();
  } else {
    await takePicture();
  }
});
const tryAgainButton = document.getElementById("try-again");

async function resetImage() {
  selectedImage = null;

  previewContainer.hidden = true;

  createPage.classList.remove("has-image");

  nextButton.disabled = true;

  imageInput.value = "";

  if (previewURL) {
    URL.revokeObjectURL(previewURL);
    previewURL = null;
  }

  imagePreview.removeAttribute("src");

  await clearStoredImage();
}

tryAgainButton.addEventListener("click", async () => {
  await resetImage();

  await startCamera();
});
