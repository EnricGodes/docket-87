const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 3000;
const PICTURES_DIR = path.join(__dirname, 'data', 'pictures');
const MAPPINGS_FILE = path.join(__dirname, 'data', 'mappings.json');

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const query = parsedUrl.query;

  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  // API: Get list of images
  if (pathname === '/api/images' && req.method === 'GET') {
    try {
      const files = fs.readdirSync(PICTURES_DIR).filter(f => {
        return /\.(jpg|jpeg|png|gif|webp)$/i.test(f);
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(files));
    } catch (error) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
    return;
  }

  // API: Get specific image
  if (pathname.startsWith('/api/image/') && req.method === 'GET') {
    const imageName = decodeURIComponent(pathname.replace('/api/image/', ''));
    const imagePath = path.join(PICTURES_DIR, imageName);

    // Validate path to prevent directory traversal
    if (!path.resolve(imagePath).startsWith(path.resolve(PICTURES_DIR))) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Access denied' }));
      return;
    }

    try {
      const data = fs.readFileSync(imagePath);
      const ext = path.extname(imageName).toLowerCase();
      const mimeTypes = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif',
        '.webp': 'image/webp',
      };
      const mimeType = mimeTypes[ext] || 'application/octet-stream';

      res.writeHead(200, { 'Content-Type': mimeType });
      res.end(data);
    } catch (error) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Image not found' }));
    }
    return;
  }

  // API: Upload image
  if (pathname === '/api/upload-image' && req.method === 'POST') {
    const boundary = req.headers['content-type'].split('boundary=')[1];
    let body = '';

    req.on('data', chunk => {
      body += chunk.toString('binary');
    });

    req.on('end', () => {
      try {
        const parts = body.split('--' + boundary);

        for (let part of parts) {
          if (part.includes('Content-Disposition: form-data')) {
            // Extract filename
            const filenameMatch = part.match(/filename="([^"]+)"/);
            if (!filenameMatch) continue;

            let filename = filenameMatch[1];
            // Add timestamp to avoid overwrites
            const ext = path.extname(filename);
            const nameWithoutExt = path.basename(filename, ext);
            filename = `${nameWithoutExt}_${Date.now()}${ext}`;

            // Extract file content
            const contentStart = part.indexOf('\r\n\r\n') + 4;
            const contentEnd = part.lastIndexOf('\r\n');
            const fileContent = Buffer.from(part.substring(contentStart, contentEnd), 'binary');

            const filePath = path.join(PICTURES_DIR, filename);
            fs.writeFileSync(filePath, fileContent);

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true, filename }));
            return;
          }
        }

        throw new Error('No file found in upload');
      } catch (error) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: error.message }));
      }
    });
    return;
  }

  // API: Save mappings
  if (pathname === '/api/save-mappings' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        fs.writeFileSync(MAPPINGS_FILE, JSON.stringify(data, null, 2));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, message: 'Mappings saved' }));
      } catch (error) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: error.message }));
      }
    });
    return;
  }

  // Serve static files
  let filePath = pathname === '/' ? 'index.html' : pathname.slice(1);
  filePath = path.join(__dirname, filePath);

  // Validate path to prevent directory traversal
  if (!path.resolve(filePath).startsWith(path.resolve(__dirname))) {
    res.writeHead(403);
    res.end('Access denied');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes = {
      '.html': 'text/html',
      '.css': 'text/css',
      '.js': 'text/javascript',
      '.json': 'application/json',
    };
    const mimeType = mimeTypes[ext] || 'text/plain';

    res.writeHead(200, { 'Content-Type': mimeType });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════════╗
║     Mapeador de Personajes - Servidor iniciado 🚀             ║
╚════════════════════════════════════════════════════════════════╝

  🌐 http://localhost:${PORT}

  📸 Directorio de imágenes: ${PICTURES_DIR}
  💾 Archivo de mappings: ${MAPPINGS_FILE}

  Presiona Ctrl+C para detener el servidor
  `);
});

process.on('SIGINT', () => {
  console.log('\nServidor detenido.');
  process.exit(0);
});
