const canvas = document.getElementById('memeCanvas');
const ctx = canvas.getContext('2d');

const imageUpload = document.getElementById('imageUpload');
const downloadBtn = document.getElementById('downloadBtn');
const statusEl = document.getElementById('status');
const addLayerBtn = document.getElementById('addLayerBtn');
const layerListEl = document.getElementById('layerList');

const layerTextInput = document.getElementById('layerText');
const layerFontSizeInput = document.getElementById('layerFontSize');
const layerAlignSelect = document.getElementById('layerAlign');
const layerFillInput = document.getElementById('layerFill');
const layerStrokeInput = document.getElementById('layerStroke');
const layerStrokeWidthInput = document.getElementById('layerStrokeWidth');
const bringForwardBtn = document.getElementById('bringForwardBtn');
const sendBackBtn = document.getElementById('sendBackBtn');
const deleteLayerBtn = document.getElementById('deleteLayerBtn');

const MAX_CANVAS_W = 900;
const MAX_CANVAS_H = 600;

let baseImage = null;
let isDrawing = false;
let layers = [];
let selectedLayerId = null;
let dragState = null;

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function nextLayerId() {
  return `layer_${Math.random().toString(16).slice(2)}_${Date.now().toString(16)}`;
}

function getSelectedLayer() {
  if (!selectedLayerId) return null;
  return layers.find((l) => l.id === selectedLayerId) || null;
}

function ensureSelection() {
  if (layers.length === 0) {
    selectedLayerId = null;
    return;
  }
  const stillExists = layers.some((l) => l.id === selectedLayerId);
  if (!stillExists) selectedLayerId = layers[layers.length - 1].id;
}

function getCanvasPointFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top) * scaleY,
  };
}

function setStatus(message) {
  statusEl.textContent = message;
}

function fitImageToCanvas(img) {
  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  if (!naturalW || !naturalH) return;

  const scale = Math.min(MAX_CANVAS_W / naturalW, MAX_CANVAS_H / naturalH);
  const nextW = Math.max(1, Math.round(naturalW * scale));
  const nextH = Math.max(1, Math.round(naturalH * scale));

  canvas.width = nextW;
  canvas.height = nextH;
}

function getLayerFont(layer) {
  const weight = layer.fontWeight || 700;
  const size = Math.max(1, Math.round(layer.fontSize || 48));
  const family = layer.fontFamily || 'Impact, "Arial Black", Arial, Helvetica, sans-serif';
  return `${weight} ${size}px ${family}`;
}

function normalizeLayerText(text) {
  return (text || '').toString().trim().toUpperCase();
}

function measureLayer(layer) {
  const text = normalizeLayerText(layer.text);
  ctx.save();
  ctx.font = getLayerFont(layer);
  ctx.textAlign = layer.align || 'center';
  ctx.textBaseline = 'top';
  const metrics = ctx.measureText(text || ' ');
  const width = metrics.width;
  const height = Math.max(1, Math.round((layer.fontSize || 48) * 1.05));
  ctx.restore();
  return { text, width, height };
}

function getLayerBounds(layer) {
  const { width, height } = measureLayer(layer);
  const align = layer.align || 'center';
  const x = layer.x || 0;
  const y = layer.y || 0;

  let left = x;
  if (align === 'center') left = x - width / 2;
  if (align === 'right') left = x - width;

  return {
    left,
    top: y,
    right: left + width,
    bottom: y + height,
    width,
    height,
  };
}

function drawLayer(layer) {
  const { text } = measureLayer(layer);
  if (!text) return;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.font = getLayerFont(layer);
  ctx.textAlign = layer.align || 'center';
  ctx.textBaseline = 'top';

  const strokeWidth = Math.max(0, Number(layer.strokeWidth ?? 4));
  const x = layer.x ?? canvas.width / 2;
  const y = layer.y ?? Math.round(canvas.height * 0.05);

  if (strokeWidth > 0) {
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = layer.stroke || '#000000';
    ctx.strokeText(text, x, y);
  }

  ctx.fillStyle = layer.fill || '#ffffff';
  ctx.fillText(text, x, y);

  if (layer.id === selectedLayerId) {
    const b = getLayerBounds(layer);
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(17, 24, 39, 0.55)';
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(b.left - 6, b.top - 6, b.width + 12, b.height + 12);
  }

  ctx.restore();
}

function createDefaultLayers() {
  const paddingY = Math.max(8, Math.round(canvas.height * 0.03));
  const defaultSize = clamp(Math.round(canvas.height * 0.12), 24, 64);
  const strokeWidth = clamp(Math.round(defaultSize * 0.1), 3, 8);
  layers = [
    {
      id: nextLayerId(),
      name: 'Top',
      text: 'TOP TEXT',
      x: canvas.width / 2,
      y: paddingY,
      align: 'center',
      fontSize: defaultSize,
      fontWeight: 800,
      fill: '#ffffff',
      stroke: '#000000',
      strokeWidth,
    },
    {
      id: nextLayerId(),
      name: 'Bottom',
      text: 'BOTTOM TEXT',
      x: canvas.width / 2,
      y: Math.max(paddingY, canvas.height - paddingY - Math.round(defaultSize * 1.1)),
      align: 'center',
      fontSize: defaultSize,
      fontWeight: 800,
      fill: '#ffffff',
      stroke: '#000000',
      strokeWidth,
    },
  ];
  selectedLayerId = layers[0].id;
}

function addNewLayer() {
  const base = {
    id: nextLayerId(),
    name: `Text ${layers.length + 1}`,
    text: 'NEW TEXT',
    x: canvas.width / 2,
    y: canvas.height / 2,
    align: 'center',
    fontSize: clamp(Math.round(canvas.height * 0.1), 18, 60),
    fontWeight: 800,
    fill: '#ffffff',
    stroke: '#000000',
    strokeWidth: 4,
  };
  layers = [...layers, base];
  selectedLayerId = base.id;
}

function renderLayerList() {
  if (!layerListEl) return;
  layerListEl.innerHTML = '';

  layers.forEach((layer, idx) => {
    const item = document.createElement('div');
    item.className = 'layerItem';
    item.setAttribute('role', 'listitem');
    item.setAttribute('tabindex', '0');
    item.setAttribute('aria-selected', layer.id === selectedLayerId ? 'true' : 'false');

    const left = document.createElement('div');
    left.className = 'layerName';

    const label = document.createElement('div');
    label.className = 'layerLabel';
    label.textContent = layer.name || `Layer ${idx + 1}`;

    const sub = document.createElement('div');
    sub.className = 'layerSub';
    sub.textContent = normalizeLayerText(layer.text) || '(empty)';

    left.appendChild(label);
    left.appendChild(sub);

    const badge = document.createElement('div');
    badge.className = 'layerBadge';
    badge.textContent = `${idx + 1}/${layers.length}`;

    item.appendChild(left);
    item.appendChild(badge);

    const onSelect = () => {
      selectedLayerId = layer.id;
      syncLayerEditorFromSelection();
      draw();
    };

    item.addEventListener('click', onSelect);
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') onSelect();
    });

    layerListEl.appendChild(item);
  });
}

function setEditorEnabled(enabled) {
  addLayerBtn.disabled = !enabled;
  layerTextInput.disabled = !enabled;
  layerFontSizeInput.disabled = !enabled;
  layerAlignSelect.disabled = !enabled;
  layerFillInput.disabled = !enabled;
  layerStrokeInput.disabled = !enabled;
  layerStrokeWidthInput.disabled = !enabled;
  bringForwardBtn.disabled = !enabled;
  sendBackBtn.disabled = !enabled;
  deleteLayerBtn.disabled = !enabled;
}

function syncLayerEditorFromSelection() {
  ensureSelection();
  const layer = getSelectedLayer();
  const enabled = !!(baseImage && layer);
  setEditorEnabled(enabled);
  if (!enabled) {
    if (layerListEl) layerListEl.innerHTML = '';
    return;
  }

  layerTextInput.value = layer.text || '';
  layerFontSizeInput.value = String(Math.round(layer.fontSize || 48));
  layerAlignSelect.value = layer.align || 'center';
  layerFillInput.value = layer.fill || '#ffffff';
  layerStrokeInput.value = layer.stroke || '#000000';
  layerStrokeWidthInput.value = String(Math.round(layer.strokeWidth ?? 4));

  renderLayerList();
}

function draw() {
  if (!baseImage) return;
  if (isDrawing) return;
  isDrawing = true;

  try {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(baseImage, 0, 0, canvas.width, canvas.height);
    layers.forEach((layer) => drawLayer(layer));

    downloadBtn.disabled = false;
    setStatus('Ready. Adjust text or download your meme.');
  } finally {
    isDrawing = false;
  }
}

imageUpload.addEventListener('change', () => {
  const file = imageUpload.files && imageUpload.files[0];
  if (!file) return;

  downloadBtn.disabled = true;
  setStatus('Loading image...');
  baseImage = new Image();
  baseImage.onload = () => {
    fitImageToCanvas(baseImage);
    createDefaultLayers();
    syncLayerEditorFromSelection();
    draw();
  };
  baseImage.onerror = () => {
    baseImage = null;
    layers = [];
    selectedLayerId = null;
    syncLayerEditorFromSelection();
    downloadBtn.disabled = true;
    setStatus('Could not load that image. Try another file.');
  };

  // Client-side only: safe for local files.
  baseImage.src = URL.createObjectURL(file);
});

addLayerBtn.addEventListener('click', () => {
  if (!baseImage) return;
  addNewLayer();
  syncLayerEditorFromSelection();
  draw();
});

layerTextInput.addEventListener('input', () => {
  const layer = getSelectedLayer();
  if (!layer) return;
  layer.text = layerTextInput.value;
  renderLayerList();
  draw();
});

layerFontSizeInput.addEventListener('input', () => {
  const layer = getSelectedLayer();
  if (!layer) return;
  layer.fontSize = Number(layerFontSizeInput.value);
  renderLayerList();
  draw();
});

layerAlignSelect.addEventListener('change', () => {
  const layer = getSelectedLayer();
  if (!layer) return;
  layer.align = layerAlignSelect.value;
  renderLayerList();
  draw();
});

layerFillInput.addEventListener('input', () => {
  const layer = getSelectedLayer();
  if (!layer) return;
  layer.fill = layerFillInput.value;
  draw();
});

layerStrokeInput.addEventListener('input', () => {
  const layer = getSelectedLayer();
  if (!layer) return;
  layer.stroke = layerStrokeInput.value;
  draw();
});

layerStrokeWidthInput.addEventListener('input', () => {
  const layer = getSelectedLayer();
  if (!layer) return;
  layer.strokeWidth = Number(layerStrokeWidthInput.value);
  draw();
});

bringForwardBtn.addEventListener('click', () => {
  const idx = layers.findIndex((l) => l.id === selectedLayerId);
  if (idx < 0 || idx === layers.length - 1) return;
  const next = layers.slice();
  const [item] = next.splice(idx, 1);
  next.splice(idx + 1, 0, item);
  layers = next;
  syncLayerEditorFromSelection();
  draw();
});

sendBackBtn.addEventListener('click', () => {
  const idx = layers.findIndex((l) => l.id === selectedLayerId);
  if (idx <= 0) return;
  const next = layers.slice();
  const [item] = next.splice(idx, 1);
  next.splice(idx - 1, 0, item);
  layers = next;
  syncLayerEditorFromSelection();
  draw();
});

deleteLayerBtn.addEventListener('click', () => {
  if (!selectedLayerId) return;
  layers = layers.filter((l) => l.id !== selectedLayerId);
  ensureSelection();
  syncLayerEditorFromSelection();
  draw();
});

canvas.addEventListener('pointerdown', (e) => {
  if (!baseImage) return;
  const p = getCanvasPointFromEvent(e);

  // Pick top-most layer first.
  let picked = null;
  for (let i = layers.length - 1; i >= 0; i -= 1) {
    const layer = layers[i];
    const b = getLayerBounds(layer);
    const hitPad = Math.max(10, Math.round((layer.fontSize || 48) * 0.25));
    if (
      p.x >= b.left - hitPad &&
      p.x <= b.right + hitPad &&
      p.y >= b.top - hitPad &&
      p.y <= b.bottom + hitPad
    ) {
      picked = layer;
      break;
    }
  }

  if (!picked) return;
  selectedLayerId = picked.id;
  syncLayerEditorFromSelection();

  const b = getLayerBounds(picked);
  const anchorX = picked.x ?? canvas.width / 2;
  const anchorY = picked.y ?? 0;
  const offsetX = p.x - anchorX;
  const offsetY = p.y - anchorY;

  dragState = {
    pointerId: e.pointerId,
    offsetX,
    offsetY,
    bounds: b,
  };

  canvas.setPointerCapture(e.pointerId);
  draw();
});

canvas.addEventListener('pointermove', (e) => {
  if (!baseImage) return;
  if (!dragState) return;
  if (dragState.pointerId !== e.pointerId) return;
  const layer = getSelectedLayer();
  if (!layer) return;

  const p = getCanvasPointFromEvent(e);
  layer.x = p.x - dragState.offsetX;
  layer.y = p.y - dragState.offsetY;

  // Keep the layer roughly on-canvas.
  const b = getLayerBounds(layer);
  const pad = 6;
  const dxLeft = pad - b.left;
  const dxRight = (canvas.width - pad) - b.right;
  const dyTop = pad - b.top;
  const dyBottom = (canvas.height - pad) - b.bottom;
  if (dxLeft > 0) layer.x += dxLeft;
  if (dxRight < 0) layer.x += dxRight;
  if (dyTop > 0) layer.y += dyTop;
  if (dyBottom < 0) layer.y += dyBottom;

  draw();
});

function endDrag(e) {
  if (!dragState) return;
  if (dragState.pointerId !== e.pointerId) return;
  dragState = null;
  draw();
}

canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

async function canvasToPngBlob(canvasEl) {
  const blob = await new Promise((resolve) => canvasEl.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Export failed');
  return blob;
}

async function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function shareBlobIfPossible(blob, filename) {
  if (!navigator.share || !window.File) return false;
  const file = new File([blob], filename, { type: 'image/png' });
  const canShareFiles = navigator.canShare && navigator.canShare({ files: [file] });
  if (!canShareFiles) return false;

  await navigator.share({
    title: 'Meme',
    text: 'Made with Meme Caption Studio',
    files: [file],
  });
  return true;
}

downloadBtn.addEventListener('click', async () => {
  if (!baseImage) return;

  try {
    const blob = await canvasToPngBlob(canvas);
    const filename = `meme-${Date.now()}.png`;
    const shared = await shareBlobIfPossible(blob, filename);
    if (!shared) await downloadBlob(blob, filename);
  } catch (e) {
    setStatus('Export failed. Try again.');
  }
});

setStatus('Upload an image to begin.');
syncLayerEditorFromSelection();

