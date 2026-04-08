# Mapeador de Personajes

App web para mapear personajes en imágenes con coordenadas normalizadas.

## Instalación

### 1. Coloca las imágenes en `data/pictures/`

Las imágenes deben estar en formato `.png`, `.jpg`, `.gif` o `.webp`.

### 2. Inicia el servidor

```bash
node server.js
```

El servidor se ejecutará en `http://localhost:3000`

## Uso

1. **Selecciona una imagen** del dropdown
2. **Selecciona un personaje** de la lista
3. **Activa el modo dibujo** y crea recuadros en la imagen (haz clic y arrastra)
4. **Repite** para agregar más recuadros a la misma imagen o a diferentes imágenes
5. **Guarda los datos** con el botón "Guardar datos"

Los datos se guardarán en `data/mappings.json`

## Formato de datos

Las coordenadas se almacenan **normalizadas** (0-1) para ser escalables a cualquier resolución:

```json
{
  "_info": "Las coordenadas (x, y, width, height) son normalizadas (0-1)...",
  "mappings": [
    {
      "id": "uuid-1",
      "foto": "nombre_archivo.png",
      "dimensions": {
        "width": 1920,
        "height": 1080
      },
      "recuadros": [
        {
          "id": "rect-1",
          "personaje_id": 1,
          "personaje_nombre": "Bruna",
          "x": 0.25,
          "y": 0.30,
          "width": 0.15,
          "height": 0.20
        }
      ]
    }
  ]
}
```

### Cómo usar las coordenadas en otra app

Si la imagen se redimensiona, calcula las coordenadas reales así:

```javascript
const actualX = normalized.x * newImageWidth;
const actualY = normalized.y * newImageHeight;
const actualWidth = normalized.width * newImageWidth;
const actualHeight = normalized.height * newImageHeight;
```

## Estructura del proyecto

```
├── server.js              # Backend Node.js
├── index.html             # Interfaz web
├── script.js              # Lógica de la app
├── styles.css             # Estilos
├── package.json
├── data/
│   ├── pictures/          # Imágenes a mapear
│   ├── personajes.json    # Lista de personajes
│   └── mappings.json      # Datos de recuadros (generado)
└── README.md              # Este archivo
```

## Características

✅ Carga imágenes desde el sistema de archivos  
✅ Dibuja recuadros interactivamente  
✅ Asigna personajes a cada recuadro  
✅ Coordenadas normalizadas (escalables)  
✅ Múltiples recuadros por imagen  
✅ Elimina recuadros  
✅ Guarda en JSON  

## Requisitos

- Node.js 12+

## Notas

- Las coordenadas normalizadas funcionan sin importar el tamaño de la imagen
- Cada recuadro tiene un UUID único para identificarlo
- Las dimensiones originales se guardan para detectar cambios de escala
