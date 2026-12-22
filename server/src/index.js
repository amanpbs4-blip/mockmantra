// MockMantra backend entry point.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { router } from './routes.js';
import { startCurrentAffairsScheduler } from './currentAffairs.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Tiny .env loader (no extra dependency). server/.env overrides process env
// only for keys not already set.
for (const envPath of [path.join(__dirname, '..', '.env'), path.join(__dirname, '..', '..', '.env')]) {
  try {
    const lines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of lines) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch { /* no .env file — defaults apply */ }
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Minimal gzip for JSON API responses (low-data friendly, no extra dependency).
app.use((req, res, next) => {
  const accept = String(req.headers['accept-encoding'] || '');
  if (!accept.includes('gzip')) return next();
  const origJson = res.json.bind(res);
  res.json = (body) => {
    const raw = Buffer.from(JSON.stringify(body));
    if (raw.length < 1024) return origJson(body);
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Type', 'application/json');
    return res.end(zlib.gzipSync(raw));
  };
  next();
});

app.get('/api/health', (req, res) => res.json({ ok: true, app: 'MockMantra', time: new Date().toISOString() }));
app.use('/api', router);

// In production, serve the built frontend (client/dist) from this same server.
const distDir = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir, { maxAge: '1d', index: false }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
  console.log('[mockmantra] Serving frontend from', distDir);
}

const PORT = Number(process.env.PORT || 5000);
// Current affairs auto-add: fetch fresh items at boot, then periodically.
// Failures are logged inside and never block startup.
startCurrentAffairsScheduler();

app.listen(PORT, () => {
  console.log(`[mockmantra] API listening on http://localhost:${PORT}`);
  console.log(`[mockmantra] OTP mode: ${process.env.DEMO_OTP === 'false' ? 'REAL SMS' : 'DEMO (code shown on screen)'}`);
  console.log(`[mockmantra] Payments: ${process.env.RAZORPAY_KEY_ID ? 'Razorpay live' : 'DEMO (pass activates instantly)'}`);
});
