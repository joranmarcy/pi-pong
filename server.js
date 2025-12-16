import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public'), {
  extensions: ['html']
}));

app.get('/healthz', (_req, res) => res.type('text').send('ok'));

app.listen(port, '0.0.0.0', () => {
  // Bind to all interfaces so it works from other devices on the LAN
  console.log(`pi-pong running on http://0.0.0.0:${port}`);
});
