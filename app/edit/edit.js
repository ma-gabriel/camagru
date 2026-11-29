// ==========================================
// EDITOR INITIALIZATION
// ==========================================

const canvas = document.getElementById("editor-canvas");
const ctx = canvas.getContext("2d");

// ==========================================
// DOCUMENT & WORKSPACE
// ==========================================

// The entire editing area.
const WORKSPACE_WIDTH = 1600;
const WORKSPACE_HEIGHT = 1100;

// The actual final image area.
const documentArea = {
  x: 300,
  y: 175,
  width: 1000,
  height: 750,
};

// Workspace background.
const workspaceColor = "#e5e5e5";

const workspace = document.getElementById("editor-workspace");
const stage = document.getElementById("editor-stage");

// ==========================================
// DATABASE
// ==========================================

const dbPromise = new Promise((resolve, reject) => {
  const request = indexedDB.open("ImageEditorDB", 3);

  request.onsuccess = () => resolve(request.result);

  request.onerror = () => reject(request.error);
});

// ==========================================
// FILTER PRESETS
// ==========================================

const imageFilters = [
  {
    name: "Sunshine",
    css: "sepia(0.25) saturate(1.3) hue-rotate(350deg)",
  },
  {
    name: "Sunset",
    css: "sepia(0.35) saturate(1.5) hue-rotate(340deg)",
  },
  {
    name: "Cherry",
    css: "sepia(0.2) saturate(1.8) hue-rotate(315deg)",
  },
  {
    name: "Ocean",
    css: "sepia(0.15) saturate(1.5) hue-rotate(180deg)",
  },
  {
    name: "Dream",
    css: "blur(2px)",
  },
  {
    name: "Classic",
    css: "grayscale(1)",
  },
  {
    name: "Inverted",
    css: "invert(1)",
  },
  {
    name: "Original",
    css: "none",
  },
];

// ==========================================
// EDITOR STATE
// ==========================================

const editor = {
  objects: [],
  selectedObject: null,
  zoom: 1,
  fitScale: 1,
  dragging: false,
  dragOffset: {
    x: 0,
    y: 0,
  },
  transform: {
    active: false,
    type: null,
    handle: null,
    startX: 0,
    startY: 0,
    original: null,
  },
  hoveredHandle: null,
  history: [],
  historyIndex: -1,
  ready: false,
  toolMode: "select",
  cropMode: false,
  cropDraft: null,
  cropDrag: null,
  activeDrawing: null,
  exporting: false,
};

// ==========================================
// TRANSFORMATION SETTINGS
// ==========================================

const HANDLE_SIZE = 12;
const ROTATION_HANDLE_DISTANCE = 35;

const HANDLE_POSITIONS = {
  "top-left": [-1, -1],
  "top-right": [1, -1],
  "bottom-left": [-1, 1],
  "bottom-right": [1, 1],
};

// Keep the original Blob separately.

let imageBlob = null;

// ==========================================
// RESTORE EDITOR SESSION
// ==========================================

async function restoreEditorDraft() {
  const snapshot = await getEditorDraft();

  if (!snapshot || snapshot.version !== 1) {
    return false;
  }

  const restoredObjects = [];

  for (const object of snapshot.objects) {
    const restoredObject = { ...object };
    if (object.type === "image") {
      if (!(object.imageBlob instanceof Blob)) {
        throw new Error("Image data is missing.");
      }

      restoredObject.source = await createImageBitmap(object.imageBlob);
    }

    restoredObjects.push(restoredObject);
  }

  editor.objects = restoredObjects;

  editor.selectedObject =
    restoredObjects.find((object) => object.id === snapshot.selectedObjectId) ??
    null;

  Object.assign(documentArea, snapshot.documentArea);
  canvas.width = WORKSPACE_WIDTH;
  canvas.height = WORKSPACE_HEIGHT;
  editor.ready = true;

  return true;
}

async function loadOriginalImage() {
  try {
    const db = await dbPromise;

    const imageData = await new Promise((resolve, reject) => {
      const transaction = db.transaction("drafts", "readonly");
      const request = transaction.objectStore("drafts").get("current-image");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    if (!imageData) {
      window.location.replace("new");
      return;
    }

    // Support either a Blob directly or an object containing one.

    const blob = imageData instanceof Blob ? imageData : imageData.blob;

    if (!(blob instanceof Blob) || !blob.size) {
      throw new Error("Stored image is missing or invalid.");
    }

    imageBlob = blob;

    // Decode image.

    const bitmap = await createImageBitmap(imageBlob);

    // Create the first editable object.
    // ==========================================
    // INITIAL IMAGE OBJECT
    // ==========================================

    // Fit the original image inside the document.

    const scale = Math.min(
      documentArea.width / bitmap.width,
      documentArea.height / bitmap.height,
    );

    const imageWidth = bitmap.width * scale;
    const imageHeight = bitmap.height * scale;

    const imageObject = {
      id: crypto.randomUUID(),
      name: "Background",
      type: "image",
      filter: "none",
      filterIndex: imageFilters.length - 1,

      source: bitmap,

      imageBlob: imageBlob,

      x: documentArea.x + (documentArea.width - imageWidth) / 2,
      y: documentArea.y + (documentArea.height - imageHeight) / 2,

      width: imageWidth,
      height: imageHeight,

      rotation: 0,

      opacity: 1,

      visible: true,
      locked: false,
    };

    editor.objects.push(imageObject);

    editor.selectedObject = imageObject;

    // Canvas uses the original image resolution.

    canvas.width = WORKSPACE_WIDTH;
    canvas.height = WORKSPACE_HEIGHT;
    editor.ready = true;
    updateCanvasDisplay();
    renderCanvas();
    renderLayers();
    saveHistory();
  } catch (error) {
    alert(error);
    console.error("Image loading failed:", error);
    window.location.replace("new");
  }
}

async function getImageBlob(object) {
  if (object.imageBlob instanceof Blob) {
    return object.imageBlob;
  }

  if (object.image?.src) {
    const response = await fetch(object.image.src);

    if (!response.ok) {
      throw new Error("Could not recover image data.");
    }

    return await response.blob();
  }

  throw new Error("Image data is missing.");
}

// ==========================================
// CANVAS DISPLAY
// ==========================================

function updateCanvasDisplay() {
  if (!editor.ready) return;

  const availableWidth = workspace.clientWidth - 60;
  const availableHeight = workspace.clientHeight - 60;

  editor.fitScale = Math.min(
    availableWidth / canvas.width,
    availableHeight / canvas.height,
  );

  const displayScale = editor.fitScale * editor.zoom;

  const displayWidth = canvas.width * displayScale;
  const displayHeight = canvas.height * displayScale;

  canvas.style.width = `${displayWidth}px`;
  canvas.style.height = `${displayHeight}px`;

  stage.style.width = `${displayWidth}px`;
  stage.style.height = `${displayHeight}px`;
}

// Recalculate when the browser changes size.

window.addEventListener("resize", updateCanvasDisplay);
// ==========================================
// LAYER MANAGER
// ==========================================

const layersList = document.getElementById("layers-list");
const layerCount = document.getElementById("layer-count");

function renderLayers() {
  layersList.innerHTML = "";
  layerCount.textContent = editor.objects.length;
  if (editor.objects.length === 0) {
    layersList.innerHTML = `
            <div class="layer-empty">
                No layers yet
            </div>
        `;
    return;
  }
  // Topmost object first.
  [...editor.objects].reverse().forEach((object) => {
    const item = document.createElement("div");
    item.className = "layer-item";
    if (object.id === editor.selectedObject?.id) {
      item.classList.add("active");
    }
    if (object.locked) {
      item.classList.add("locked");
    }
    item.dataset.id = object.id;
    // Object name.
    const name = document.createElement("span");
    name.className = "layer-name";
    name.textContent = object.name;
    // Controls.
    const controls = document.createElement("div");
    controls.className = "layer-controls";
    controls.innerHTML = `
    <button
        type="button"
        class="layer-control"
        data-action="visibility"
        title="Show / hide"
    >
        ${object.visible ? "◉" : "○"}
    </button>
    <button
        type="button"
        class="layer-control"
        data-action="lock"
        title="Lock / unlock"
    >
        ${object.locked ? "🔒" : "🔓"}
    </button>
    <button
        type="button"
        class="layer-control"
        data-action="up"
        title="Bring forward"
    >
        ↑
    </button>
    <button
        type="button"
        class="layer-control"
        data-action="down"
        title="Send backward"
    >
        ↓
    </button>
    <button
        type="button"
        class="layer-control"
        data-action="rename"
        title="Rename"
    >
        ✎
    </button>
    <button
        type="button"
        class="layer-control"
        data-action="delete"
        title="Delete"
    >
        ×
    </button>
`;
    item.append(name, controls);
    layersList.appendChild(item);
  });
}
// ==========================================
// LAYER INTERACTIONS
// ==========================================

layersList.addEventListener("click", (event) => {
  const item = event.target.closest(".layer-item");
  if (!item) return;
  const object = editor.objects.find((layer) => layer.id === item.dataset.id);
  if (!object) return;
  const button = event.target.closest("[data-action]");
  // ======================================
  // SELECT
  // ======================================
  if (!button) {
    editor.selectedObject = object;
    renderProperties();
  } else {
    const action = button.dataset.action;
    const index = editor.objects.indexOf(object);
    // ==================================
    // VISIBILITY
    // ==================================
    if (action === "visibility") {
      object.visible = !object.visible;
      if (!object.visible && editor.selectedObject === object) {
        editor.selectedObject = null;
      }
    }
    // ==================================
    // LOCK
    // ==================================
    else if (action === "lock") {
      object.locked = !object.locked;
      if (object.locked && editor.selectedObject === object) {
        editor.selectedObject = null;
      }
    }
    // ==================================
    // BRING FORWARD
    // ==================================
    else if (action === "up") {
      if (index < editor.objects.length - 1) {
        [editor.objects[index], editor.objects[index + 1]] = [
          editor.objects[index + 1],
          editor.objects[index],
        ];
      }
    }
    // ==================================
    // SEND BACKWARD
    // ==================================
    else if (action === "down") {
      if (index > 0) {
        [editor.objects[index], editor.objects[index - 1]] = [
          editor.objects[index - 1],
          editor.objects[index],
        ];
      }
    }
    // ==================================
    // RENAME
    // ==================================
    else if (action === "rename") {
      const newName = prompt("Layer name:", object.name);
      if (newName !== null && newName.trim()) {
        object.name = newName.trim().slice(0, 60);
      } else {
        return;
      }
    }
    // ==================================
    // DELETE
    // ==================================
    else if (action === "delete") {
      deleteLayer(object);
      return;
    }
  }
  saveHistory();
  renderCanvas();
  renderLayers();
});
// ==========================================
// DELETE LAYER
// ==========================================

function deleteLayer(object) {
  const index = editor.objects.indexOf(object);
  if (index === -1) return;
  editor.objects.splice(index, 1);
  if (editor.selectedObject === object) {
    editor.selectedObject = null;
  }
  saveHistory();
  renderCanvas();
  renderLayers();
}

// ==========================================
// DELETE SELECTED OBJECT
// ==========================================

document.getElementById("tool-delete").addEventListener("click", async () => {
  const confirmed = confirm(
    "Are you sure? Your entire creation and its saved draft will be deleted.",
  );
  if (!confirmed) return;
  try {
    await clearAllDrafts();

    window.location.assign("/new");
  } catch (error) {
    console.error(error);
    alert("Could not clear your creation.");
  }
});

// ==========================================
// CANVAS RENDERING
// ==========================================
// ==========================================
// DOCUMENT BOUNDARY
// ==========================================

function drawDocumentBoundary() {
  ctx.save();

  // Dashed outline.

  ctx.strokeStyle = "#222222";
  ctx.lineWidth = 2;

  ctx.setLineDash([9, 6]);

  ctx.strokeRect(
    documentArea.x,
    documentArea.y,
    documentArea.width,
    documentArea.height,
  );

  ctx.setLineDash([]);

  // Corner scissors decorations.

  const corners = [
    [documentArea.x, documentArea.y],
    [documentArea.x + documentArea.width, documentArea.y + documentArea.height],
  ];

  ctx.font = "22px sans-serif";

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  corners.forEach(([x, y]) => {
    ctx.fillStyle = "#ffffff";

    ctx.beginPath();

    ctx.arc(x, y, 15, 0, Math.PI * 2);

    ctx.fill();

    ctx.strokeStyle = "#222222";
    ctx.lineWidth = 2;

    ctx.stroke();

    ctx.fillStyle = "#222222";

    ctx.fillText("✂", x, y);
  });

  ctx.restore();
}

function renderCanvas() {
  scheduleEditorSave();
  if (!editor.ready) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = workspaceColor;
  ctx.fillRect(0, 0, WORKSPACE_WIDTH, WORKSPACE_HEIGHT);
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.2)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 5;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(
    documentArea.x,
    documentArea.y,
    documentArea.width,
    documentArea.height,
  );
  ctx.restore();
  ctx.fillStyle = "#ffffff";

  ctx.fillRect(
    documentArea.x,
    documentArea.y,
    documentArea.width,
    documentArea.height,
  );
  if (!editor.cropMode && !editor.exporting) {
    drawDocumentBoundary();
  }
  for (const object of editor.objects) {
    if (!object.visible) continue;
    ctx.save();
    ctx.globalAlpha = object.opacity ?? 1;
    const centerX = object.x + object.width / 2;
    const centerY = object.y + object.height / 2;
    ctx.translate(centerX, centerY);
    ctx.rotate((object.rotation * Math.PI) / 180);
    if (object.type === "image") {
      ctx.save();
      ctx.filter = object.filter ?? "none";
      ctx.drawImage(
        object.source,
        -object.width / 2,
        -object.height / 2,
        object.width,
        object.height,
      );
      ctx.restore();
    } else if (object.type === "text") {
      ctx.save();

      const scaleX = object.width / object.baseWidth;
      const scaleY = object.height / object.baseHeight;

      ctx.scale(scaleX, scaleY);

      ctx.fillStyle = object.color;

      ctx.font = `
        ${object.fontStyle}
        ${object.fontWeight}
        ${object.fontSize}px
        "${object.fontFamily}"
    `;

      ctx.textAlign = object.textAlign;
      ctx.textBaseline = "middle";
      const lines = object.text.split("\n");
      const lineHeight = object.lineHeight;
      const startY = -((lines.length - 1) * lineHeight) / 2;
      lines.forEach((line, index) => {
        ctx.fillText(line, 0, startY + index * lineHeight);
      });

      ctx.restore();
    } else if (object.type === "drawing") {
      if (object.points.length === 0) return;
      ctx.strokeStyle = object.color;
      ctx.lineWidth = object.strokeWidth;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      object.points.forEach((point, index) => {
        const x = (point.x - 0.5) * object.width;
        const y = (point.y - 0.5) * object.height;
        if (index === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });
      if (object.points.length === 1) {
        ctx.lineTo(
          (object.points[0].x - 0.5) * object.width + 0.01,
          (object.points[0].y - 0.5) * object.height + 0.01,
        );
      }
      ctx.stroke();
    }

    ctx.restore();
  }
  // ==========================================
  // ACTIVE DRAWING PREVIEW
  // ==========================================

  if (editor.activeDrawing) {
    const stroke = editor.activeDrawing;

    ctx.save();

    ctx.strokeStyle = stroke.color;

    ctx.lineWidth = stroke.size;

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();

    stroke.points.forEach((point, index) => {
      if (index === 0) {
        ctx.moveTo(point.x, point.y);
      } else {
        ctx.lineTo(point.x, point.y);
      }
    });

    if (stroke.points.length === 1) {
      ctx.lineTo(stroke.points[0].x + 0.01, stroke.points[0].y + 0.01);
    }

    ctx.stroke();

    ctx.restore();
  }
  if (editor.cropMode && !editor.exporting) {
    drawCropOverlay();
  }
  // Selection is drawn last.
  if (!editor.exporting) drawSelection();
}
// ==========================================
// SELECTION HANDLES
// ==========================================

function getHandlePositions(object) {
  const halfWidth = object.width / 2;
  const halfHeight = object.height / 2;

  return {
    "top-left": getWorldPoint(object, {
      x: -halfWidth,
      y: -halfHeight,
    }),

    "top-right": getWorldPoint(object, {
      x: halfWidth,
      y: -halfHeight,
    }),

    "bottom-left": getWorldPoint(object, {
      x: -halfWidth,
      y: halfHeight,
    }),

    "bottom-right": getWorldPoint(object, {
      x: halfWidth,
      y: halfHeight,
    }),

    rotation: (() => {
      const rect = canvas.getBoundingClientRect();

      const scale = rect.width / canvas.width || 1;

      return getWorldPoint(object, {
        x: 0,
        y: -halfHeight - ROTATION_HANDLE_DISTANCE / scale,
      });
    })(),
  };
}
// ==========================================
// HANDLE DETECTION
// ==========================================

function isNearPoint(point, target, radius) {
  return Math.hypot(point.x - target.x, point.y - target.y) <= radius;
}

function getHandleAtPosition(object, point) {
  const positions = getHandlePositions(object);
  const rect = canvas.getBoundingClientRect();
  const scale = rect.width / canvas.width || 1;
  // Rotation handle first.
  if (isNearPoint(point, positions.rotation, 14 / scale)) {
    return "rotation";
  }
  // Corner handles.
  for (const handle of Object.keys(HANDLE_POSITIONS)) {
    if (isNearPoint(point, positions[handle], 14 / scale)) {
      return handle;
    }
  }
  return null;
}

// ==========================================
// DRAW SELECTION
// ==========================================

function drawSelection() {
  const object = editor.selectedObject;
  if (!object || !object.visible) return;
  ctx.save();
  const center = getObjectCenter(object);
  ctx.translate(center.x, center.y);
  ctx.rotate((object.rotation * Math.PI) / 180);
  // Calculate handle size in actual canvas pixels
  // so it stays visually consistent when zooming.
  const rect = canvas.getBoundingClientRect();
  const scale = rect.width / canvas.width || 1;
  const handleSize = HANDLE_SIZE / scale;
  // Selection outline.
  ctx.strokeStyle = "#5488ff";
  ctx.lineWidth = 2 / scale;
  ctx.setLineDash([7 / scale, 5 / scale]);
  ctx.strokeRect(
    -object.width / 2,
    -object.height / 2,
    object.width,
    object.height,
  );
  ctx.setLineDash([]);
  // Rotation handle connector.
  const rotationY = -object.height / 2 - ROTATION_HANDLE_DISTANCE / scale;
  ctx.beginPath();
  ctx.moveTo(0, -object.height / 2);
  ctx.lineTo(0, rotationY);
  ctx.strokeStyle = "#5488ff";
  ctx.lineWidth = 2 / scale;
  ctx.stroke();
  // Rotation handle.
  ctx.beginPath();
  ctx.arc(0, rotationY, handleSize / 2, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#5488ff";
  ctx.lineWidth = 2 / scale;
  ctx.stroke();
  // Corner handles.
  const corners = [
    [-object.width / 2, -object.height / 2],
    [object.width / 2, -object.height / 2],
    [-object.width / 2, object.height / 2],
    [object.width / 2, object.height / 2],
  ];
  corners.forEach(([x, y]) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(
      x - handleSize / 2,
      y - handleSize / 2,
      handleSize,
      handleSize,
    );
    ctx.strokeStyle = "#5488ff";
    ctx.lineWidth = 2 / scale;
    ctx.strokeRect(
      x - handleSize / 2,
      y - handleSize / 2,
      handleSize,
      handleSize,
    );
  });
  ctx.restore();
}

// ==========================================
// POINTER COORDINATES
// ==========================================

function getCanvasPosition(event) {
  const rect = canvas.getBoundingClientRect();

  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),

    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

// ==========================================
// OBJECT COORDINATES
// ==========================================

function getObjectCenter(object) {
  return {
    x: object.x + object.width / 2,
    y: object.y + object.height / 2,
  };
}

function rotatePoint(point, angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: point.x * cos - point.y * sin,
    y: point.x * sin + point.y * cos,
  };
}

function getLocalPoint(object, point) {
  const center = getObjectCenter(object);
  const angle = (-object.rotation * Math.PI) / 180;
  return rotatePoint(
    {
      x: point.x - center.x,
      y: point.y - center.y,
    },
    angle,
  );
}

function getWorldPoint(object, localPoint) {
  const center = getObjectCenter(object);
  const angle = (object.rotation * Math.PI) / 180;
  const rotated = rotatePoint(localPoint, angle);
  return {
    x: center.x + rotated.x,
    y: center.y + rotated.y,
  };
}

// ==========================================
// OBJECT DETECTION
// ==========================================

function isInsideObject(object, point) {
  const centerX = object.x + object.width / 2;
  const centerY = object.y + object.height / 2;

  const angle = (-object.rotation * Math.PI) / 180;

  const dx = point.x - centerX;
  const dy = point.y - centerY;

  // Convert pointer coordinates into object coordinates.

  const localX = dx * Math.cos(angle) - dy * Math.sin(angle);

  const localY = dx * Math.sin(angle) + dy * Math.cos(angle);

  return (
    Math.abs(localX) <= object.width / 2 &&
    Math.abs(localY) <= object.height / 2
  );
}

function findObjectAtPosition(point) {
  // Search backwards because the last object is on top.

  for (let i = editor.objects.length - 1; i >= 0; i--) {
    const object = editor.objects[i];

    if (!object.visible || object.locked) continue;

    if (isInsideObject(object, point)) {
      return object;
    }
  }

  return null;
}
// ==========================================
// DRAGGING
// ==========================================
// ==========================================
// POINTER DOWN
// ==========================================

canvas.addEventListener("pointerdown", (event) => {
  if (!editor.ready) return;

  const point = getCanvasPosition(event);
  if (editor.cropMode) {
    if (startCropDrag(point)) {
      canvas.setPointerCapture(event.pointerId);
    }

    return;
  }

  if (editor.toolMode === "draw") {
    startDrawing(point);

    canvas.setPointerCapture(event.pointerId);

    return;
  }

  const selected = editor.selectedObject;

  // First, check whether we're clicking a handle
  // on the currently selected object.

  if (selected) {
    const handle = getHandleAtPosition(selected, point);

    if (handle) {
      editor.transform.active = true;

      editor.transform.handle = handle;

      editor.transform.original = {
        x: selected.x,
        y: selected.y,

        width: selected.width,
        height: selected.height,

        rotation: selected.rotation,
      };

      editor.transform.startX = point.x;
      editor.transform.startY = point.y;

      if (handle === "rotation") {
        const center = getObjectCenter(selected);

        editor.transform.startAngle = Math.atan2(
          point.y - center.y,
          point.x - center.x,
        );

        editor.transform.type = "rotation";
      } else {
        editor.transform.type = "resize";
      }

      canvas.setPointerCapture(event.pointerId);

      return;
    }
  }

  // Otherwise, check whether an object was clicked.

  const object = findObjectAtPosition(point);
  editor.selectedObject = object;

  renderCanvas();
  renderLayers();
  renderProperties();

  if (object) {
    editor.dragging = true;

    editor.dragOffset.x = point.x - object.x;
    editor.dragOffset.y = point.y - object.y;

    canvas.classList.add("dragging");

    canvas.setPointerCapture(event.pointerId);
  }

  renderCanvas();
});

// ==========================================
// POINTER MOVE
// ==========================================

canvas.addEventListener("pointermove", (event) => {
  if (!editor.ready) return;

  const point = getCanvasPosition(event);
  if (editor.cropDrag) {
    updateCropDrag(point);

    return;
  }

  if (editor.activeDrawing) {
    continueDrawing(point);

    renderCanvas();

    return;
  }

  const object = editor.selectedObject;

  // ======================================
  // TRANSFORMING
  // ======================================

  if (editor.transform.active && object) {
    if (editor.transform.type === "resize") {
      resizeObject(object, point, editor.transform.handle, event.shiftKey);
    } else if (editor.transform.type === "rotation") {
      rotateObject(object, point);
    }

    renderCanvas();

    return;
  }

  // ======================================
  // DRAGGING
  // ======================================

  if (editor.dragging && object) {
    object.x = point.x - editor.dragOffset.x;
    object.y = point.y - editor.dragOffset.y;

    renderCanvas();

    return;
  }

  // ======================================
  // HOVER CURSOR
  // ======================================

  if (object) {
    const handle = getHandleAtPosition(object, point);

    if (handle === "rotation") {
      canvas.style.cursor = "grab";
    } else if (handle) {
      const cursors = {
        "top-left": "nwse-resize",
        "bottom-right": "nwse-resize",

        "top-right": "nesw-resize",
        "bottom-left": "nesw-resize",
      };

      canvas.style.cursor = cursors[handle];
    } else if (isInsideObject(object, point)) {
      canvas.style.cursor = "grab";
    } else {
      canvas.style.cursor = "default";
    }
  } else {
    canvas.style.cursor = "default";
  }
});

// ==========================================
// POINTER UP
// ==========================================

canvas.addEventListener("pointerup", (event) => {
  const wasDragging = editor.dragging;
  const wasTransforming = editor.transform.active;

  editor.dragging = false;

  editor.transform.active = false;
  editor.transform.type = null;
  editor.transform.handle = null;
  editor.transform.original = null;

  canvas.classList.remove("dragging");

  if (canvas.hasPointerCapture(event.pointerId)) {
    canvas.releasePointerCapture(event.pointerId);
  }
  if (editor.cropDrag) {
    editor.cropDrag = null;

    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }

    return;
  }

  // Only create a history entry if something changed.
  if (editor.activeDrawing) {
    finishDrawing();

    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }

    renderCanvas();

    return;
  }

  if (wasDragging || wasTransforming) {
    saveHistory();
  }

  renderCanvas();
});

// ==========================================
// POINTER CANCEL
// ==========================================

canvas.addEventListener("pointercancel", () => {
  editor.dragging = false;

  editor.transform.active = false;

  editor.transform.type = null;

  editor.transform.handle = null;

  editor.transform.original = null;

  canvas.classList.remove("dragging");

  renderCanvas();
});

// ==========================================
// DOCUMENT HISTORY
// ==========================================

const MAX_HISTORY = 50;

function createSnapshot() {
  return {
    objects: editor.objects.map((object) => ({
      // Keep the actual object reference.
      // This preserves its decoded image source.
      reference: object,
      id: object.id,
      name: object.name,
      type: object.type,
      imageBlob: object.imageBlob,
      x: object.x,
      y: object.y,
      width: object.width,
      height: object.height,
      rotation: object.rotation,
      opacity: object.opacity,
      visible: object.visible,
      locked: object.locked,
    })),
    documentArea: {
      x: documentArea.x,
      y: documentArea.y,
      width: documentArea.width,
      height: documentArea.height,
    },
    selectedId: editor.selectedObject?.id ?? null,
  };
}
// ==========================================
// CREATE EDITOR SNAPSHOT
// ==========================================
async function createEditorSnapshot() {
  const objects = [];

  for (const object of editor.objects) {
    const savedObject = { ...object };

    if (object.type === "image") {
      // Preserve the original image data.
      savedObject.imageBlob = await getImageBlob(object);

      // ImageBitmap cannot be stored in IndexedDB.
      delete savedObject.source;

      // HTMLImageElement cannot be stored either.
      delete savedObject.image;

      // Object URLs should not be persisted.
      delete savedObject.imageURL;
    }

    objects.push(savedObject);
  }

  return {
    version: 1,

    objects,

    selectedObjectId: editor.selectedObject?.id ?? null,

    documentArea: { ...documentArea },

    savedAt: Date.now(),
  };
}

async function persistEditor() {
  try {
    const snapshot = await createEditorSnapshot();

    await saveEditorDraft(snapshot);
  } catch (error) {
    console.error("Could not save editor:", error);
  }
}
let saveTimer;

function scheduleEditorSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    persistEditor();
  }, 500);
}

function saveHistory() {
  // Remove future states after undoing.
  editor.history = editor.history.slice(0, editor.historyIndex + 1);
  editor.history.push(createSnapshot());
  // Limit memory usage.
  if (editor.history.length > MAX_HISTORY) {
    editor.history.shift();
  }
  editor.historyIndex = editor.history.length - 1;
  updateHistoryButtons();
}
async function restoreImageObject(saved) {
  const object = { ...saved };

  if (object.type === "image") {
    if (!(object.imageBlob instanceof Blob)) {
      throw new Error(`Missing image data for ${object.name}`);
    }

    object.source = await createImageBitmap(object.imageBlob);
  }

  return object;
}

async function restoreHistory(index) {
  if (index < 0 || index >= editor.history.length) {
    return;
  }
  const snapshot = editor.history[index];
  // Restore objects and their properties.
  const restoredObjects = [];

  for (const saved of snapshot.objects) {
    const object = await restoreImageObject(saved);
    restoredObjects.push(object);
  }

  editor.objects = restoredObjects;

  // Restore selection.
  editor.selectedObject =
    editor.objects.find((object) => object.id === snapshot.selectedId) ?? null;
  editor.historyIndex = index;
  renderCanvas();
  renderLayers();
  updateHistoryButtons();
}

function updateHistoryButtons() {
  const undoButton = document.getElementById("undo-button");
  const redoButton = document.getElementById("redo-button");
  undoButton.disabled = editor.historyIndex <= 0;
  redoButton.disabled = editor.historyIndex >= editor.history.length - 1;
}

document.getElementById("undo-button").addEventListener("click", async () => {
  Object.assign(documentArea, snapshot.documentArea);
  await restoreHistory(editor.historyIndex - 1);
});

document.getElementById("redo-button").addEventListener("click", async () => {
  Object.assign(documentArea, snapshot.documentArea);
  await restoreHistory(editor.historyIndex + 1);
});

// // ==========================================
// // START EDITOR
// // ==========================================
async function initializeEditor() {
  const restored = await restoreEditorDraft();
  if (!restored) {
    loadOriginalImage();
  }
  renderCanvas();
  renderLayers();
  renderProperties();
}

initializeEditor();

// ==========================================
// EXPORT DOCUMENT
// ==========================================

function exportDocument() {
  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = documentArea.width;
  exportCanvas.height = documentArea.height;
  const exportCtx = exportCanvas.getContext("2d");
  // White document background.
  exportCtx.fillStyle = "#ffffff";
  exportCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
  // Clip everything to document boundaries.
  exportCtx.save();
  exportCtx.beginPath();
  exportCtx.rect(0, 0, documentArea.width, documentArea.height);
  exportCtx.clip();
  // Render objects relative to the document.
  for (const object of editor.objects) {
    if (!object.visible) continue;
    exportCtx.save();
    exportCtx.globalAlpha = object.opacity;
    const centerX = object.x - documentArea.x + object.width / 2;
    const centerY = object.y - documentArea.y + object.height / 2;
    exportCtx.translate(centerX, centerY);
    exportCtx.rotate((object.rotation * Math.PI) / 180);
    if (object.type === "image") {
      exportCtx.drawImage(
        object.source,
        -object.width / 2,
        -object.height / 2,
        object.width,
        object.height,
      );
    }
    exportCtx.restore();
  }
  exportCtx.restore();
  return new Promise((resolve, reject) => {
    exportCanvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Image export failed."));
        return;
      }

      resolve(blob);
    }, "image/png");
  });
}

// ==========================================
// RESIZE OBJECT
// ==========================================

function resizeObject(object, point, handle, freeResize) {
  const original = editor.transform.original;
  const sx = HANDLE_POSITIONS[handle][0];
  const sy = HANDLE_POSITIONS[handle][1];
  const angle = (original.rotation * Math.PI) / 180;
  // Original center.
  const originalCenter = {
    x: original.x + original.width / 2,
    y: original.y + original.height / 2,
  };
  // Convert pointer to the object's original
  // unrotated coordinate system.
  const pointer = rotatePoint(
    {
      x: point.x - originalCenter.x,
      y: point.y - originalCenter.y,
    },
    -angle,
  );
  // Opposite corner remains anchored.
  const anchor = {
    x: (-sx * original.width) / 2,
    y: (-sy * original.height) / 2,
  };
  // Calculate dimensions.
  let newWidth = sx * (pointer.x - anchor.x);
  let newHeight = sy * (pointer.y - anchor.y);
  // Prevent negative or zero dimensions.
  const minSize = 10;
  newWidth = Math.max(minSize, newWidth);
  newHeight = Math.max(minSize, newHeight);
  // Preserve original aspect ratio unless Shift is held.
  if (!freeResize) {
    const ratio = original.width / original.height;
    const widthDifference =
      Math.abs(newWidth - original.width) / original.width;
    const heightDifference =
      Math.abs(newHeight - original.height) / original.height;
    if (widthDifference > heightDifference) {
      newHeight = newWidth / ratio;
    } else {
      newWidth = newHeight * ratio;
    }
  }
  // Calculate the new center relative to the anchor.
  const newLocalCenter = {
    x: anchor.x + (sx * newWidth) / 2,
    y: anchor.y + (sy * newHeight) / 2,
  };
  // Convert the center back into workspace coordinates.
  const worldOffset = rotatePoint(newLocalCenter, angle);
  const newCenter = {
    x: originalCenter.x + worldOffset.x,
    y: originalCenter.y + worldOffset.y,
  };
  // Apply transformations.
  object.width = newWidth;
  object.height = newHeight;
  object.x = newCenter.x - newWidth / 2;
  object.y = newCenter.y - newHeight / 2;
}

// ==========================================
// ROTATE OBJECT
// ==========================================

function rotateObject(object, point) {
  const original = editor.transform.original;
  const center = {
    x: original.x + original.width / 2,
    y: original.y + original.height / 2,
  };
  const currentAngle = Math.atan2(point.y - center.y, point.x - center.x);
  object.rotation =
    original.rotation +
    ((currentAngle - editor.transform.startAngle) * 180) / Math.PI;
}

// ==========================================
// ADD IMAGE
// ==========================================

const addImageInput = document.getElementById("add-image-input");

document.getElementById("tool-add-image").addEventListener("click", () => {
  addImageInput.click();
});

addImageInput.addEventListener("change", async () => {
  const file = addImageInput.files[0];

  // Allow choosing the same file again later.

  addImageInput.value = "";

  if (!file) return;

  try {
    // ==================================
    // BASIC VALIDATION
    // ==================================
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
    ];
    if (!allowedTypes.includes(file.type)) {
      throw new Error("Unsupported image format.");
    }
    if (file.size === 0) {
      throw new Error("The selected file is empty.");
    }
    // 20 MB limit for now.
    if (file.size > 20 * 1024 * 1024) {
      throw new Error("Image exceeds the 25 MB limit.");
    }
    // ==================================
    // DECODE IMAGE
    // ==================================
    const bitmap = await createImageBitmap(file);
    if (!bitmap.width || !bitmap.height) {
      bitmap.close();
      throw new Error("Invalid image dimensions.");
    }
    // ==================================
    // INITIAL SIZE
    // ==================================
    const maxWidth = documentArea.width * 0.65;
    const maxHeight = documentArea.height * 0.65;
    const scale = Math.min(
      maxWidth / bitmap.width,
      maxHeight / bitmap.height,
      1,
    );
    const width = bitmap.width * scale;
    const height = bitmap.height * scale;
    // ==================================
    // CREATE OBJECT
    // ==================================
    const object = {
      id: crypto.randomUUID(),
      name: file.name.replace(/\.[^.]+$/, "") || "Image",
      type: "image",
      source: bitmap,
      imageBlob: file,
      x: documentArea.x + (documentArea.width - width) / 2,
      y: documentArea.y + (documentArea.height - height) / 2,
      width: width,
      height: height,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
    };
    // Add on top of existing layers.
    editor.objects.push(object);
    editor.selectedObject = object;

    saveHistory();
    renderCanvas();
    renderProperties();
    renderLayers();
  } catch (error) {
    console.error("Image import failed:", error);
    alert(error.message || "Unable to load this image.");
  }
});
// ==========================================
// CREATE TEXT
// ==========================================

document.getElementById("tool-text").addEventListener("click", () => {
  const fontSize = 48;

  const object = {
    id: crypto.randomUUID(),

    name: "New text",

    type: "text",

    text: "Your text",

    fontFamily: "Arial",

    fontSize: fontSize,

    fontWeight: "normal",

    fontStyle: "normal",

    color: "#222222",

    lineHeight: fontSize * 1.25,

    textAlign: "center",

    x: documentArea.x + documentArea.width / 2 - 100,

    y: documentArea.y + documentArea.height / 2 - 30,

    width: 200,

    height: 60,

    baseWidth: 200,

    baseHeight: 60,

    rotation: 0,

    opacity: 1,

    visible: true,

    locked: false,
  };

  editor.objects.push(object);

  editor.selectedObject = object;

  saveHistory();

  renderCanvas();

  renderLayers();

  renderProperties();
});

// ==========================================
// DRAWING SETTINGS
// ==========================================

const drawingSettings = {
  color: "#222222",

  size: 5,
};
// ==========================================
// DRAW TOOL
// ==========================================

document.getElementById("tool-draw").addEventListener("click", () => {
  editor.toolMode = editor.toolMode === "draw" ? "select" : "draw";

  canvas.classList.toggle("drawing", editor.toolMode === "draw");

  document
    .getElementById("tool-draw")
    .classList.toggle("active-tool", editor.toolMode === "draw");

  editor.selectedObject = null;

  renderCanvas();

  renderLayers();

  renderProperties();
});

// ==========================================
// DRAWING
// ==========================================

function startDrawing(point) {
  editor.activeDrawing = {
    points: [point],

    color: drawingSettings.color,

    size: drawingSettings.size,
  };
}

function continueDrawing(point) {
  if (!editor.activeDrawing) return;

  const points = editor.activeDrawing.points;

  const previous = points[points.length - 1];

  // Avoid unnecessary points.

  if (Math.hypot(point.x - previous.x, point.y - previous.y) < 1) {
    return;
  }

  points.push(point);
}

function finishDrawing() {
  const stroke = editor.activeDrawing;

  if (!stroke) return;

  editor.activeDrawing = null;

  const points = stroke.points;

  const padding = stroke.size / 2;

  const minX = Math.min(...points.map((p) => p.x)) - padding;
  const minY = Math.min(...points.map((p) => p.y)) - padding;

  const maxX = Math.max(...points.map((p) => p.x)) + padding;
  const maxY = Math.max(...points.map((p) => p.y)) + padding;

  const width = Math.max(maxX - minX, 1);
  const height = Math.max(maxY - minY, 1);

  // Store points as normalized coordinates.
  // This allows the drawing to be resized later.

  const normalizedPoints = points.map((point) => ({
    x: (point.x - minX) / width,

    y: (point.y - minY) / height,
  }));

  const object = {
    id: crypto.randomUUID(),

    name: "Drawing",

    type: "drawing",

    points: normalizedPoints,

    color: stroke.color,

    strokeWidth: stroke.size,

    x: minX,

    y: minY,

    width: width,

    height: height,

    rotation: 0,

    opacity: 1,

    visible: true,

    locked: false,
  };

  editor.objects.push(object);

  editor.selectedObject = object;

  renderProperties();

  saveHistory();

  renderLayers();
}

// ==========================================
// PROPERTIES PANEL
// ==========================================

const propertiesContent = document.getElementById("properties-content");

function escapeHTML(value) {
  return String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
}

function renderProperties() {
  updateToolAvailability();
  if (editor.cropMode) {
    renderCropProperties();
    return;
  }

  const object = editor.selectedObject;

  if (!object) {
    propertiesContent.innerHTML = `
            <p class="properties-empty">
                Select an object to edit its properties.
            </p>
        `;

    return;
  }

  // ======================================
  // COMMON PROPERTIES
  // ======================================
  let html = `

        <div class="property-group full-width">

            <label>Layer name</label>

            <input
                type="text"
                data-prop="name"
                value="${escapeHTML(object.name)}"
                maxlength="60"
            >

        </div>

        <div class="property-group full-width">

            <label>
                Opacity
                <span class="property-value" id="opacity-value">
                    ${Math.round(object.opacity * 100)}%
                </span>
            </label>

            <input
                type="range"
                data-prop="opacity"
                min="0"
                max="1"
                step="0.01"
                value="${object.opacity}"
            >

        </div>

    `;

  // ======================================
  // TEXT PROPERTIES
  // ======================================

  if (object.type === "text") {
    const fonts = [
      "Arial",
      "Georgia",
      "Verdana",
      "Times New Roman",
      "Courier New",
      "Trebuchet MS",
    ];

    html += `

            <div class="property-group full-width">

                <label>Text content</label>

                <textarea
                    data-prop="text"
                    maxlength="2000"
                >${escapeHTML(object.text)}</textarea>

            </div>

            <div class="property-group full-width">

                <label>Font family</label>

                <select data-prop="fontFamily">

                    ${fonts
                      .map(
                        (font) => `
                        <option
                            value="${escapeHTML(font)}"
                            ${object.fontFamily === font ? "selected" : ""}
                        >
                            ${escapeHTML(font)}
                        </option>
                    `,
                      )
                      .join("")}

                </select>

            </div>

            <div class="property-row">

                <div class="property-group">

                    <label>Font size</label>

                    <input
                        type="number"
                        data-prop="fontSize"
                        min="8"
                        max="300"
                        value="${object.fontSize}"
                    >

                </div>

                <div class="property-group">

                    <label>Color</label>

                    <input
                        type="color"
                        data-prop="color"
                        value="${object.color}"
                    >

                </div>

            </div>

            <div class="property-group full-width">

                <label>Style</label>

                <div class="property-toggle">

                    <label>
                        <input
                            type="checkbox"
                            data-prop="fontWeight"
                            ${object.fontWeight === "bold" ? "checked" : ""}
                        >
                        Bold
                    </label>

                    <label>
                        <input
                            type="checkbox"
                            data-prop="fontStyle"
                            ${object.fontStyle === "italic" ? "checked" : ""}
                        >
                        Italic
                    </label>

                </div>

            </div>

            <div class="property-group full-width">

                <label>Alignment</label>

                <select data-prop="textAlign">

                    <option value="left" ${object.textAlign === "left" ? "selected" : ""}>
                        Left
                    </option>

                    <option value="center" ${object.textAlign === "center" ? "selected" : ""}>
                        Center
                    </option>

                    <option value="right" ${object.textAlign === "right" ? "selected" : ""}>
                        Right
                    </option>

                </select>

            </div>

        `;
  }

  // ======================================
  // DRAWING PROPERTIES
  // ======================================
  else if (object.type === "drawing") {
    html += `

            <div class="property-group full-width">

                <label>Brush color</label>

                <input
                    type="color"
                    data-prop="color"
                    value="${object.color}"
                >

            </div>

            <div class="property-group full-width">

                <label>Brush thickness</label>

                <input
                    type="range"
                    data-prop="strokeWidth"
                    min="1"
                    max="100"
                    value="${object.strokeWidth}"
                >

                <span id="thickness-value" class="property-value">
                    ${object.strokeWidth}px
                </span>

            </div>

        `;
  }

  // ======================================
  // IMAGE PROPERTIES
  // ======================================
  else if (object.type === "image") {
    html += `

            <p class="properties-empty">
                Select the image on the canvas to move,
                resize or rotate it.
            </p>

        `;
  }

  propertiesContent.innerHTML = html;
}

// ==========================================
// RECALCULATE TEXT DIMENSIONS
// ==========================================

function updateTextDimensions(object) {
  const centerX = object.x + object.width / 2;
  const centerY = object.y + object.height / 2;

  const scaleX = object.baseWidth ? object.width / object.baseWidth : 1;

  const scaleY = object.baseHeight ? object.height / object.baseHeight : 1;

  ctx.save();

  ctx.font = `
        ${object.fontStyle}
        ${object.fontWeight}
        ${object.fontSize}px
        "${object.fontFamily}"
    `;

  const lines = object.text.split("\n");

  const measuredWidth = Math.max(
    20,
    ...lines.map((line) => ctx.measureText(line || " ").width),
  );

  const lineHeight = object.fontSize * 1.25;

  const measuredHeight = Math.max(20, lines.length * lineHeight);

  ctx.restore();

  object.baseWidth = measuredWidth;
  object.baseHeight = measuredHeight;

  object.lineHeight = lineHeight;

  object.width = measuredWidth * scaleX;
  object.height = measuredHeight * scaleY;

  object.x = centerX - object.width / 2;
  object.y = centerY - object.height / 2;
}

// ==========================================
// PROPERTY CHANGES
// ==========================================

function updateProperty(input) {
  const object = editor.selectedObject;

  if (!object) return;

  const property = input.dataset.prop;

  let value;

  if (input.type === "checkbox") {
    value = input.checked;
  } else if (input.type === "number" || input.type === "range") {
    value = Number(input.value);
  } else {
    value = input.value;
  }

  // ======================================
  // VALIDATION
  // ======================================

  if (property === "opacity") {
    value = Math.max(0, Math.min(1, value));
  }

  if (property === "fontSize") {
    value = Math.max(8, Math.min(300, value));
  }

  if (property === "strokeWidth") {
    value = Math.max(1, Math.min(100, value));
  }

  if (property === "name") {
    value = value.trim().slice(0, 60);

    if (!value) return;
  }

  // ======================================
  // APPLY VALUE
  // ======================================

  if (property === "fontWeight") {
    object.fontWeight = value ? "bold" : "normal";
  } else if (property === "fontStyle") {
    object.fontStyle = value ? "italic" : "normal";
  } else {
    object[property] = value;
  }

  // ======================================
  // UPDATE TEXT DIMENSIONS
  // ======================================

  if (
    object.type === "text" &&
    ["text", "fontSize", "fontFamily", "fontWeight", "fontStyle"].includes(
      property,
    )
  ) {
    updateTextDimensions(object);
  }
  renderCanvas();

  const opacityValue = document.getElementById("opacity-value");

  if (opacityValue && property === "opacity") {
    opacityValue.textContent = `${Math.round(value * 100)}%`;
  }

  if (property === "strokeWidth") {
    const span = document.getElementById("thickness-value");
    if (span) {
      span.textContent = `${value}px`;
    }
  }
}

// Live updates.
// ==========================================
// PROPERTY INPUT
// ==========================================

propertiesContent.addEventListener("input", (event) => {
  const input = event.target;

  if (!input.dataset.prop) return;

  updateProperty(input);
});

// ==========================================
// PROPERTY CHANGE
// ==========================================

propertiesContent.addEventListener("change", (event) => {
  const input = event.target;

  if (!input.dataset.prop) return;

  // Save once the user finishes editing.

  saveHistory();

  // Only rebuild the layer list when its name changes.
  // Never rebuild the properties panel here.

  if (input.dataset.prop === "name") {
    renderLayers();
  }
});

// ==========================================
// CROP TOOL
// ==========================================

document.getElementById("tool-crop").addEventListener("click", () => {
  if (editor.cropMode) {
    cancelCrop();
    return;
  }

  editor.toolMode = "select";

  editor.selectedObject = null;

  editor.cropMode = true;

  editor.cropDraft = {
    x: documentArea.x,
    y: documentArea.y,
    width: documentArea.width,
    height: documentArea.height,
  };

  canvas.classList.remove("drawing");

  document.getElementById("tool-draw").classList.remove("active-tool");

  document.getElementById("tool-crop").classList.add("active-tool");

  renderCanvas();
  renderLayers();
  renderProperties();
});

// ==========================================
// CROP PROPERTIES
// ==========================================

function renderCropProperties() {
  propertiesContent.innerHTML = `

        <p class="properties-empty">
            Adjust the crop boundary by dragging
            its corners or edges.
        </p>

        <div class="property-group">

            <label>Width</label>

            <span id="crop-width">
                ${Math.round(editor.cropDraft.width)} px
            </span>

        </div>

        <div class="property-group">

            <label>Height</label>

            <span id="crop-height">
                ${Math.round(editor.cropDraft.height)} px
            </span>

        </div>

        <button
            type="button"
            class="crop-apply-button"
            data-crop-action="apply"
        >
            ✓ Apply crop
        </button>

        <button
            type="button"
            class="crop-cancel-button"
            data-crop-action="cancel"
        >
            ✕ Cancel
        </button>

    `;
}

propertiesContent.addEventListener("click", (event) => {
  const action = event.target.dataset.cropAction;

  if (action === "apply") {
    applyCrop();
  }

  if (action === "cancel") {
    cancelCrop();
  }
});

// ==========================================
// CROP OPERATIONS
// ==========================================

function cancelCrop() {
  editor.cropMode = false;

  editor.cropDraft = null;

  editor.cropDrag = null;

  document.getElementById("tool-crop").classList.remove("active-tool");

  renderCanvas();
  renderProperties();
}

function applyCrop() {
  if (!editor.cropDraft) return;

  // Preserve the existing document object.
  // This avoids breaking references elsewhere.

  Object.assign(documentArea, editor.cropDraft);

  editor.cropMode = false;

  editor.cropDraft = null;

  editor.cropDrag = null;

  document.getElementById("tool-crop").classList.remove("active-tool");

  saveHistory();

  renderCanvas();
  renderProperties();
}

// ==========================================
// DRAW CROP OVERLAY
// ==========================================

function drawCropOverlay() {
  const crop = editor.cropDraft;

  if (!crop) return;

  ctx.save();

  const right = crop.x + crop.width;
  const bottom = crop.y + crop.height;

  // Darken everything outside the crop.

  ctx.fillStyle = "rgba(0, 0, 0, 0.48)";

  // Top
  ctx.fillRect(0, 0, canvas.width, crop.y);

  // Bottom
  ctx.fillRect(0, bottom, canvas.width, canvas.height - bottom);

  // Left
  ctx.fillRect(0, crop.y, crop.x, crop.height);

  // Right
  ctx.fillRect(right, crop.y, canvas.width - right, crop.height);

  // Crop outline.

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;

  ctx.setLineDash([10, 6]);

  ctx.strokeRect(crop.x, crop.y, crop.width, crop.height);

  ctx.setLineDash([]);

  // Inner solid outline.

  ctx.strokeStyle = "#222222";
  ctx.lineWidth = 1;

  ctx.strokeRect(crop.x, crop.y, crop.width, crop.height);

  // Handles.

  const handles = getCropHandles(crop);

  handles.forEach((handle) => {
    ctx.fillStyle = "#ffffff";

    ctx.strokeStyle = "#222222";

    ctx.lineWidth = 2;

    ctx.fillRect(handle.x - 6, handle.y - 6, 12, 12);

    ctx.strokeRect(handle.x - 6, handle.y - 6, 12, 12);
  });

  // Small label.

  ctx.fillStyle = "#ffffff";

  ctx.font = "bold 13px Arial";

  ctx.textAlign = "left";

  ctx.textBaseline = "bottom";

  ctx.fillText("FINAL IMAGE AREA", crop.x + 8, crop.y - 10);

  ctx.restore();
}

// ==========================================
// CROP HANDLES
// ==========================================

function getCropHandles(crop) {
  const centerX = crop.x + crop.width / 2;
  const centerY = crop.y + crop.height / 2;

  return [
    { name: "nw", x: crop.x, y: crop.y },
    { name: "n", x: centerX, y: crop.y },
    { name: "ne", x: crop.x + crop.width, y: crop.y },

    { name: "e", x: crop.x + crop.width, y: centerY },

    { name: "se", x: crop.x + crop.width, y: crop.y + crop.height },
    { name: "s", x: centerX, y: crop.y + crop.height },
    { name: "sw", x: crop.x, y: crop.y + crop.height },

    { name: "w", x: crop.x, y: centerY },
  ];
}

// ==========================================
// FIND CROP HANDLE
// ==========================================

function findCropHandle(point) {
  const handles = getCropHandles(editor.cropDraft);

  return handles.find((handle) => {
    return Math.hypot(point.x - handle.x, point.y - handle.y) < 16;
  });
}

// ==========================================
// START CROP DRAG
// ==========================================

function startCropDrag(point) {
  const crop = editor.cropDraft;

  const handle = findCropHandle(point);

  const inside =
    point.x >= crop.x &&
    point.x <= crop.x + crop.width &&
    point.y >= crop.y &&
    point.y <= crop.y + crop.height;

  if (!handle && !inside) return false;

  editor.cropDrag = {
    handle: handle ? handle.name : "move",

    startX: point.x,
    startY: point.y,

    original: { ...crop },
  };

  return true;
}

// ==========================================
// UPDATE CROP DRAG
// ==========================================

function updateCropDrag(point) {
  const drag = editor.cropDrag;

  if (!drag) return;

  const crop = editor.cropDraft;
  const original = drag.original;

  const dx = point.x - drag.startX;
  const dy = point.y - drag.startY;

  const minSize = 40;

  // ======================================
  // MOVE WHOLE RECTANGLE
  // ======================================

  if (drag.handle === "move") {
    crop.x = Math.max(
      0,
      Math.min(canvas.width - original.width, original.x + dx),
    );

    crop.y = Math.max(
      0,
      Math.min(canvas.height - original.height, original.y + dy),
    );
  } else {
    let left = original.x;
    let top = original.y;

    let right = original.x + original.width;
    let bottom = original.y + original.height;

    // Horizontal movement.

    if (drag.handle.includes("w")) {
      left = Math.max(0, Math.min(right - minSize, original.x + dx));
    }

    if (drag.handle.includes("e")) {
      right = Math.min(
        canvas.width,
        Math.max(left + minSize, original.x + original.width + dx),
      );
    }

    // Vertical movement.

    if (drag.handle.includes("n")) {
      top = Math.max(0, Math.min(bottom - minSize, original.y + dy));
    }

    if (drag.handle.includes("s")) {
      bottom = Math.min(
        canvas.height,
        Math.max(top + minSize, original.y + original.height + dy),
      );
    }

    crop.x = left;
    crop.y = top;

    crop.width = right - left;
    crop.height = bottom - top;
  }

  // Update dimensions displayed in the panel.

  const widthLabel = document.getElementById("crop-width");
  const heightLabel = document.getElementById("crop-height");

  if (widthLabel) {
    widthLabel.textContent = `${Math.round(crop.width)} px`;
  }

  if (heightLabel) {
    heightLabel.textContent = `${Math.round(crop.height)} px`;
  }

  renderCanvas();
}

// ==========================================
// FILTER TOOL
// ==========================================

document.getElementById("tool-filter").addEventListener("click", () => {
  const object = editor.selectedObject;

  // Filters only work on images.
  if (!object || object.type !== "image") return;

  // Start at the first filter if none exists.
  if (object.filterIndex === undefined) {
    object.filterIndex = 0;
  } else {
    object.filterIndex = (object.filterIndex + 1) % imageFilters.length;
  }

  object.filter = imageFilters[object.filterIndex].css;

  saveHistory();

  renderCanvas();
  renderProperties();
});

// ==========================================
// UPDATE TOOL AVAILABILITY
// ==========================================

function updateToolAvailability() {
  const filterButton = document.getElementById("tool-filter");

  const object = editor.selectedObject;

  const canFilter = object && object.type === "image";

  filterButton.disabled = !canFilter;
}

// ==========================================
// EXPORT FINAL IMAGE
// ==========================================

async function exportFinalImage() {
  if (editor.cropMode) {
    throw new Error("Please apply or cancel your crop first.");
  }

  const canvas = document.getElementById("editor-canvas");

  editor.exporting = true;

  try {
    // Render a clean composition.

    renderCanvas();

    // Get the final document boundaries.

    const crop = documentArea;

    const x = Math.round(crop.x);
    const y = Math.round(crop.y);

    const width = Math.round(crop.width);
    const height = Math.round(crop.height);

    if (
      width <= 0 ||
      height <= 0 ||
      x < 0 ||
      y < 0 ||
      x + width > canvas.width ||
      y + height > canvas.height
    ) {
      throw new Error("Invalid document dimensions.");
    }

    // Create a separate canvas containing
    // only the final document.

    const output = document.createElement("canvas");

    output.width = width;
    output.height = height;

    const outputContext = output.getContext("2d");

    if (!outputContext) {
      throw new Error("Could not create export canvas.");
    }

    outputContext.drawImage(canvas, x, y, width, height, 0, 0, width, height);

    // Convert to PNG Blob.

    const blob = await new Promise((resolve, reject) => {
      output.toBlob((result) => {
        if (!result) {
          reject(new Error("Image export failed."));
          return;
        }

        resolve(result);
      }, "image/png");
    });

    return blob;
  } finally {
    editor.exporting = false;

    renderCanvas();
  }
}

// ==========================================
// CONTINUE TO PUBLISH
// ==========================================

document
  .getElementById("continue-to-publish")
  .addEventListener("click", async () => {
    const button = document.getElementById("continue-to-publish");
    button.disabled = true;
    try {
      const blob = await exportFinalImage();
      await saveDraftImage(blob);
      window.location.replace("/publish");
    } catch (error) {
      console.error(error);
      alert("Unable to prepare your image: " + error.message);
      button.disabled = false;
    }
  });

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
