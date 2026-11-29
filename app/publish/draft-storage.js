// ==========================================
// DRAFT IMAGE STORAGE
// ==========================================

const DB_NAME = "PhotoEditorDB";
const DB_VERSION = 3;
const STORE_NAME = "drafts";

// ==========================================
// OPEN DATABASE
// ==========================================

function openDraftDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);

    request.onerror = () => reject(request.error);
  });
}

// ==========================================
// SAVE IMAGE
// ==========================================

async function saveDraftImage(blob) {
  const db = await openDraftDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");

    transaction.objectStore(STORE_NAME).put(blob, "current");

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}
// ==========================================
// SAVE EDITOR SESSION
// ==========================================

async function saveEditorDraft(state) {
  const db = await openDraftDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");

    transaction.objectStore(STORE_NAME).put(state, "editor-session");

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

// ==========================================
// LOAD EDITOR SESSION
// ==========================================

async function getEditorDraft() {
  const db = await openDraftDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");

    const request = transaction.objectStore(STORE_NAME).get("editor-session");

    request.onsuccess = () => {
      db.close();
      resolve(request.result);
    };

    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

// ==========================================
// GET IMAGE
// ==========================================

async function getDraftImage() {
  const db = await openDraftDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");

    const request = transaction.objectStore(STORE_NAME).get("current");

    request.onsuccess = () => {
      db.close();
      resolve(request.result);
    };

    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

// ==========================================
// DELETE IMAGE
// ==========================================

async function deleteDraftImage() {
  const db = await openDraftDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");

    transaction.objectStore(STORE_NAME).delete("current");

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

async function deleteEditorDraft() {
  const db = await openDraftDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");

    transaction.objectStore(STORE_NAME).delete("editor-session");

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

async function checkIfDraftPresent() {
  try {
    const draft = await getEditorDraft();

    return !!(draft && draft.version === 1 && Array.isArray(draft.objects));
  } catch (error) {
    console.error("Could not check draft:", error);

    return false;
  }
}

async function clearAllDrafts() {
  await deleteDraftImage();
  await deleteEditorDraft();
}
