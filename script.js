// Global state
const state = {
  currentImage: null,
  currentImageFile: null,
  images: [],
  personajes: [],
  mappings: { mappings: [] },
  drawingMode: false,
  isDrawing: false,
  startX: 0,
  startY: 0,
  currentPersonajeId: null,
};

// DOM elements
const imageSelect = document.getElementById('imageSelect');
const personajeSelect = document.getElementById('personajeSelect');
const drawModeBtn = document.getElementById('drawMode');
const clearSelectionBtn = document.getElementById('clearSelection');
const saveDataBtn = document.getElementById('saveData');
const downloadDataBtn = document.getElementById('downloadData');
const imageUpload = document.getElementById('imageUpload');
const uploadStatus = document.getElementById('uploadStatus');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const recuadrosList = document.getElementById('recuadrosList');
const tooltip = document.getElementById('tooltip');

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
  await loadImages();
  await loadPersonajes();
  await loadMappings();
  setupEventListeners();
});

async function loadImages() {
  try {
    const response = await fetch('/api/images');
    state.images = await response.json();
    populateImageSelect();
  } catch (error) {
    console.error('Error loading images:', error);
    status.textContent = 'Error al cargar imágenes';
  }
}

async function loadPersonajes() {
  try {
    const response = await fetch('data/personajes.json');
    state.personajes = await response.json();
    populatePersonajeSelect();
  } catch (error) {
    console.error('Error loading personajes:', error);
    status.textContent = 'Error al cargar personajes';
  }
}

async function loadMappings() {
  try {
    const response = await fetch('data/mappings.json');
    state.mappings = await response.json();
  } catch (error) {
    console.warn('No mappings found, creating new:', error);
  }
}

async function onImageUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  uploadStatus.textContent = 'Subiendo...';
  uploadStatus.style.color = '#007bff';

  const formData = new FormData();
  formData.append('file', file);

  try {
    const response = await fetch('/api/upload-image', {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) throw new Error('Error al subir imagen');

    const result = await response.json();
    uploadStatus.textContent = '✓ Imagen subida';
    uploadStatus.style.color = '#28a745';

    // Recargar lista de imágenes
    await loadImages();

    // Seleccionar la imagen recién subida
    imageSelect.value = result.filename;
    imageSelect.dispatchEvent(new Event('change'));

    // Limpiar input
    imageUpload.value = '';

    // Limpiar mensaje después de 3 segundos
    setTimeout(() => {
      uploadStatus.textContent = '';
    }, 3000);
  } catch (error) {
    console.error('Error uploading image:', error);
    uploadStatus.textContent = '✗ Error al subir';
    uploadStatus.style.color = '#dc3545';
    setTimeout(() => {
      uploadStatus.textContent = '';
    }, 3000);
  }
}

function populateImageSelect() {
  imageSelect.innerHTML = '<option value="">-- Carga una imagen --</option>';
  state.images.forEach(img => {
    const option = document.createElement('option');
    option.value = img;
    option.textContent = img;
    imageSelect.appendChild(option);
  });
}

function populatePersonajeSelect() {
  personajeSelect.innerHTML = '<option value="">-- Selecciona personaje --</option>';
  state.personajes.forEach(p => {
    const option = document.createElement('option');
    option.value = p.id;
    option.textContent = `${p.nombre} (${p.descripcion})`;
    personajeSelect.appendChild(option);
  });
}

function setupEventListeners() {
  imageSelect.addEventListener('change', onImageSelected);
  personajeSelect.addEventListener('change', onPersonajeSelected);
  drawModeBtn.addEventListener('click', toggleDrawMode);
  clearSelectionBtn.addEventListener('click', cancelDrawing);
  saveDataBtn.addEventListener('click', saveMappings);
  downloadDataBtn.addEventListener('click', downloadMappings);
  imageUpload.addEventListener('change', onImageUpload);

  canvas.addEventListener('mousedown', onCanvasMouseDown);
  canvas.addEventListener('mousemove', onCanvasMouseMove);
  canvas.addEventListener('mouseup', onCanvasMouseUp);
  canvas.addEventListener('mouseout', onCanvasMouseOut);
}

async function onImageSelected(e) {
  const imageName = e.target.value;
  if (!imageName) {
    canvas.style.display = 'none';
    state.currentImage = null;
    state.currentImageFile = null;
    updateStatus('Selecciona una imagen');
    return;
  }

  try {
    const response = await fetch(`/api/image/${imageName}`);
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);

    const img = new Image();
    img.onload = () => {
      state.currentImage = img;
      state.currentImageFile = imageName;
      canvas.width = img.width;
      canvas.height = img.height;

      // Draw image on canvas
      ctx.drawImage(img, 0, 0);

      // Draw existing recuadros for this image
      drawExistingRecuadros();

      canvas.classList.add('active');
      drawModeBtn.disabled = false;
      updateStatus(`Imagen cargada: ${imageName} (${img.width}x${img.height}px)`);
      updateRecuadrosList();
    };
    img.src = url;
  } catch (error) {
    console.error('Error loading image:', error);
    updateStatus('Error al cargar la imagen');
  }
}

function onPersonajeSelected(e) {
  state.currentPersonajeId = e.target.value ? parseInt(e.target.value) : null;
}

function toggleDrawMode() {
  if (!state.currentImage) {
    updateStatus('Primero selecciona una imagen');
    return;
  }

  if (!state.currentPersonajeId) {
    updateStatus('Primero selecciona un personaje');
    return;
  }

  state.drawingMode = !state.drawingMode;
  drawModeBtn.classList.toggle('active');

  if (state.drawingMode) {
    updateStatus('Dibuja un recuadro en la imagen (haz clic y arrastra)');
    drawModeBtn.textContent = 'Cancelar dibujo';
  } else {
    updateStatus('Modo dibujo desactivado');
    drawModeBtn.textContent = 'Activar dibujo de recuadro';
  }
}

function cancelDrawing() {
  state.drawingMode = false;
  state.isDrawing = false;
  drawModeBtn.classList.remove('active');
  drawModeBtn.textContent = 'Activar dibujo de recuadro';
  clearSelectionBtn.disabled = true;
  updateStatus('Selección cancelada');
  redrawCanvas();
}

function onCanvasMouseDown(e) {
  if (!state.drawingMode) return;

  state.isDrawing = true;
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  state.startX = (e.clientX - rect.left) * scaleX;
  state.startY = (e.clientY - rect.top) * scaleY;

  clearSelectionBtn.disabled = false;
}

function onCanvasMouseMove(e) {
  if (!state.isDrawing) {
    updateTooltip(null);
    return;
  }

  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  const currentX = (e.clientX - rect.left) * scaleX;
  const currentY = (e.clientY - rect.top) * scaleY;

  redrawCanvas();

  // Draw preview rectangle
  const width = currentX - state.startX;
  const height = currentY - state.startY;

  ctx.strokeStyle = '#007bff';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.strokeRect(state.startX, state.startY, width, height);
  ctx.setLineDash([]);

  // Show tooltip with dimensions
  const displayWidth = Math.abs(width);
  const displayHeight = Math.abs(height);
  updateTooltip(`${Math.round(displayWidth)}x${Math.round(displayHeight)}px`, e);
}

function onCanvasMouseUp(e) {
  if (!state.isDrawing) return;

  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  const endX = (e.clientX - rect.left) * scaleX;
  const endY = (e.clientY - rect.top) * scaleY;

  const width = endX - state.startX;
  const height = endY - state.startY;

  if (Math.abs(width) > 10 && Math.abs(height) > 10) {
    saveRecuadro(
      Math.min(state.startX, endX),
      Math.min(state.startY, endY),
      Math.abs(width),
      Math.abs(height)
    );

    state.drawingMode = false;
    drawModeBtn.classList.remove('active');
    drawModeBtn.textContent = 'Activar dibujo de recuadro';
    clearSelectionBtn.disabled = true;
    updateStatus('Recuadro guardado');
  }

  state.isDrawing = false;
  redrawCanvas();
  updateTooltip(null);
}

function onCanvasMouseOut() {
  updateTooltip(null);
}

function saveRecuadro(x, y, width, height) {
  const imageWidth = state.currentImage.width;
  const imageHeight = state.currentImage.height;

  // Normalize coordinates
  const normalized = {
    x: x / imageWidth,
    y: y / imageHeight,
    width: width / imageWidth,
    height: height / imageHeight,
  };

  // Find or create mapping for this image
  let imageMapping = state.mappings.mappings.find(m => m.foto === state.currentImageFile);

  if (!imageMapping) {
    imageMapping = {
      id: generateUUID(),
      foto: state.currentImageFile,
      dimensions: {
        width: imageWidth,
        height: imageHeight,
      },
      recuadros: [],
    };
    state.mappings.mappings.push(imageMapping);
  }

  const personaje = state.personajes.find(p => p.id === state.currentPersonajeId);

  imageMapping.recuadros.push({
    id: generateUUID(),
    personaje_id: state.currentPersonajeId,
    personaje_nombre: personaje.nombre,
    x: normalized.x,
    y: normalized.y,
    width: normalized.width,
    height: normalized.height,
  });

  saveDataBtn.disabled = false;
  updateRecuadrosList();
  redrawCanvas();
}

function drawExistingRecuadros() {
  const imageMapping = state.mappings.mappings.find(m => m.foto === state.currentImageFile);
  if (!imageMapping || !imageMapping.recuadros) return;

  const imageWidth = state.currentImage.width;
  const imageHeight = state.currentImage.height;

  imageMapping.recuadros.forEach((rect, index) => {
    const x = rect.x * imageWidth;
    const y = rect.y * imageHeight;
    const w = rect.width * imageWidth;
    const h = rect.height * imageHeight;

    // Draw rectangle with number
    ctx.strokeStyle = '#28a745';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    // Draw label background
    ctx.fillStyle = 'rgba(40, 167, 69, 0.9)';
    ctx.fillRect(x, y - 25, 150, 25);

    // Draw label text
    ctx.fillStyle = 'white';
    ctx.font = 'bold 12px Arial';
    ctx.fillText(`${index + 1}. ${rect.personaje_nombre}`, x + 5, y - 8);
  });
}

function redrawCanvas() {
  if (!state.currentImage) return;

  ctx.drawImage(state.currentImage, 0, 0);
  drawExistingRecuadros();
}

function updateRecuadrosList() {
  const imageMapping = state.mappings.mappings.find(m => m.foto === state.currentImageFile);

  recuadrosList.innerHTML = '';

  // Habilitar botón de descargar si hay cualquier mapeo
  downloadDataBtn.disabled = state.mappings.mappings.length === 0;

  if (!imageMapping || !imageMapping.recuadros || imageMapping.recuadros.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty-message';
    li.textContent = 'No hay recuadros aún';
    recuadrosList.appendChild(li);
    return;
  }

  imageMapping.recuadros.forEach((rect, index) => {
    const li = document.createElement('li');
    li.innerHTML = `
      <span>${index + 1}. ${rect.personaje_nombre} - (${Math.round(rect.x * 100)}%, ${Math.round(rect.y * 100)}%) - ${Math.round(rect.width * 100)}%x${Math.round(rect.height * 100)}%</span>
      <button class="delete-btn" onclick="deleteRecuadro('${state.currentImageFile}', '${rect.id}')">Eliminar</button>
    `;
    recuadrosList.appendChild(li);
  });
}

function deleteRecuadro(foto, rectId) {
  const imageMapping = state.mappings.mappings.find(m => m.foto === foto);
  if (!imageMapping) return;

  imageMapping.recuadros = imageMapping.recuadros.filter(r => r.id !== rectId);

  if (imageMapping.recuadros.length === 0) {
    state.mappings.mappings = state.mappings.mappings.filter(m => m.foto !== foto);
  }

  updateRecuadrosList();
  redrawCanvas();
}

async function saveMappings() {
  try {
    const response = await fetch('/api/save-mappings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(state.mappings),
    });

    if (response.ok) {
      updateStatus('✓ Datos guardados correctamente');
      saveDataBtn.disabled = true;
    } else {
      updateStatus('✗ Error al guardar los datos');
    }
  } catch (error) {
    console.error('Error saving mappings:', error);
    updateStatus('✗ Error al guardar los datos');
  }
}

function downloadMappings() {
  const dataStr = JSON.stringify(state.mappings, null, 2);
  const dataBlob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(dataBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `mappings_${new Date().toISOString().split('T')[0]}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function updateStatus(message) {
  status.textContent = message;
}

function updateTooltip(text, event) {
  if (!text) {
    tooltip.classList.remove('show');
    return;
  }

  tooltip.textContent = text;
  tooltip.classList.add('show');

  const rect = canvas.getBoundingClientRect();
  tooltip.style.left = (event.clientX - rect.left + 10) + 'px';
  tooltip.style.top = (event.clientY - rect.top - 30) + 'px';
}

function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}
