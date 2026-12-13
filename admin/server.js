const express = require('express');
const multer = require('multer');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { syncSeoFiles } = require('./seo-sync');

const app = express();
const PORT = 4000;

const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_FILE = path.join(ROOT_DIR, 'data', 'artworks.json');
const ADS_CONFIG_FILE = path.join(ROOT_DIR, 'js', 'ads-config.js');
const WEB_DIR = path.join(ROOT_DIR, 'assets', 'artworks', 'web');
const UHD_DIR = path.join(ROOT_DIR, 'assets', 'artworks', '4k');

fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
fs.mkdirSync(WEB_DIR, { recursive: true });
fs.mkdirSync(UHD_DIR, { recursive: true });

if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2), 'utf8');
}

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/assets', express.static(path.join(ROOT_DIR, 'assets')));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024 }, // 30 MB max upload
  fileFilter: (_req, file, cb) => {
    if (/^image\/(png|jpe?g|webp|avif|tiff)$/i.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PNG, JPG, WebP, AVIF, or TIFF images are allowed.'));
    }
  },
});

function readArtworks() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function writeArtworks(items) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(items, null, 2), 'utf8');
}

function slugify(text) {
  return String(text || 'anime-sketch')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'anime-sketch';
}

app.get('/api/artworks', (_req, res) => {
  res.json(readArtworks());
});

app.post('/api/upload', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided.' });
    }

    const fallbackName = path.basename(req.file.originalname || 'anime-sketch', path.extname(req.file.originalname || ''))
      .replace(/[-_]+/g, ' ')
      .trim();
    const title = (req.body.title || '').trim() || fallbackName || 'Anime Pencil Art';
    const anime = (req.body.anime || '').trim() || 'Original Sketch';
    const tags = (req.body.tags || '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const id = `${slugify(title)}-${Date.now().toString(36)}`;
    const webFilename = `${id}.webp`;
    const uhdFilename = `${id}-4k.webp`;
    const webPath = path.join(WEB_DIR, webFilename);
    const uhdPath = path.join(UHD_DIR, uhdFilename);

    const inputMeta = await sharp(req.file.buffer).metadata();
    const origW = inputMeta.width || 1200;
    const origH = inputMeta.height || 1200;
    const isLandscape = origW >= origH;

    // 1. Web-optimized WebP (max 1200px on longest edge)
    const webResizeOpts = isLandscape
      ? { width: 1200, withoutEnlargement: true }
      : { height: 1200, withoutEnlargement: true };

    const webInfo = await sharp(req.file.buffer)
      .rotate()
      .resize({ ...webResizeOpts, kernel: sharp.kernel.lanczos3 })
      .webp({ quality: 84, effort: 5 })
      .toFile(webPath);

    // 2. 4K Upscaled WebP (3840px on longest edge + crisp pencil sharpening)
    const uhdResizeOpts = isLandscape ? { width: 3840 } : { height: 3840 };

    const uhdInfo = await sharp(req.file.buffer)
      .rotate()
      .resize({ ...uhdResizeOpts, kernel: sharp.kernel.lanczos3 })
      .sharpen({ sigma: 0.9, m1: 1.0, m2: 2.0 })
      .webp({ quality: 92, effort: 5 })
      .toFile(uhdPath);

    const entry = {
      id,
      title,
      anime,
      tags,
      webUrl: `assets/artworks/web/${webFilename}`,
      download4kUrl: `assets/artworks/4k/${uhdFilename}`,
      webWidth: webInfo.width,
      webHeight: webInfo.height,
      uhdWidth: uhdInfo.width,
      uhdHeight: uhdInfo.height,
      uhdSizeKB: Math.round(uhdInfo.size / 1024),
      upscaled: true,
      createdAt: new Date().toISOString(),
    };

    const list = readArtworks();
    list.unshift(entry);
    writeArtworks(list);
    syncSeoFiles();

    res.json({ ok: true, artwork: entry });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: err.message || 'Failed to process image.' });
  }
});

app.delete('/api/artworks/:id', (req, res) => {
  const { id } = req.params;
  const list = readArtworks();
  const target = list.find((item) => item.id === id);
  if (!target) {
    return res.status(404).json({ error: 'Artwork not found.' });
  }

  const webFile = path.join(ROOT_DIR, target.webUrl);
  const uhdFile = path.join(ROOT_DIR, target.download4kUrl);
  if (fs.existsSync(webFile)) fs.unlinkSync(webFile);
  if (fs.existsSync(uhdFile)) fs.unlinkSync(uhdFile);

  const updated = list.filter((item) => item.id !== id);
  writeArtworks(updated);
  syncSeoFiles();
  res.json({ ok: true });
});

app.get('/api/ads-config', (_req, res) => {
  try {
    const raw = fs.readFileSync(ADS_CONFIG_FILE, 'utf8');
    const match = raw.match(/window\.ADSTERRA_CONFIG\s*=\s*(\{[\s\S]*?\});/);
    if (!match) return res.json({});
    const cfg = Function(`"use strict"; return (${match[1]});`)();
    res.json(cfg);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ads-config', (req, res) => {
  try {
    const cfg = req.body || {};
    const content = `/**
 * Adsterra Configuration
 * ----------------------
 * Configured via Localhost Admin Panel (http://localhost:4000).
 */
window.ADSTERRA_CONFIG = ${JSON.stringify(cfg, null, 2)};
`;
    fs.writeFileSync(ADS_CONFIG_FILE, content, 'utf8');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PUBLISH_PATHS = 'assets data js/ads-config.js index.html sitemap.xml llms.txt';

function getGitChanges() {
  return new Promise((resolve) => {
    exec(`git status --porcelain ${PUBLISH_PATHS}`, { cwd: ROOT_DIR }, (_err, stdout) => {
      const lines = String(stdout || '')
        .split(/\r?\n/)
        .map((l) => l.trimEnd())
        .filter(Boolean);
      let added = 0;
      let modified = 0;
      let deleted = 0;
      for (const l of lines) {
        const code = l.slice(0, 2);
        if (code.includes('D')) deleted++;
        else if (code.includes('?') || code.includes('A')) added++;
        else modified++;
      }
      resolve({ pendingCount: lines.length, added, modified, deleted });
    });
  });
}

app.get('/api/sync-status', async (_req, res) => {
  const status = await getGitChanges();
  res.json(status);
});

app.post('/api/publish', async (_req, res) => {
  const hookFile = path.join(__dirname, '.deploy-hook');
  const status = await getGitChanges();
  if (status.pendingCount === 0) {
    return res.json({
      ok: true,
      skipped: true,
      message: 'Already published! No new uploads, edits, or deletions to push.',
    });
  }

  const cmd = `git add -A ${PUBLISH_PATHS} && git commit -m "Sync artworks, deletions & SEO (${status.added} added, ${status.modified} updated, ${status.deleted} removed)" && git push`;

  const triggerCloudflareHook = async () => {
    if (!fs.existsSync(hookFile)) return false;
    const hookUrl = fs.readFileSync(hookFile, 'utf8').trim();
    if (!hookUrl) return false;
    const resp = await fetch(hookUrl, { method: 'POST' });
    return resp.ok;
  };

  exec(cmd, { cwd: ROOT_DIR }, async (error, stdout, stderr) => {
    if (error) {
      const combined = `${stdout}\n${stderr}`.trim();
      return res.status(500).json({ error: combined || error.message });
    }
    const hooked = await triggerCloudflareHook().catch(() => false);
    res.json({
      ok: true,
      message: hooked
        ? `Synced (${status.added} added, ${status.modified} updated, ${status.deleted} removed) & Cloudflare auto-deploy triggered!`
        : `Synced to GitHub (${status.added} added, ${status.modified} updated, ${status.deleted} removed)!`,
    });
  });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  [Standalone Local Admin Panel]`);
  console.log(`  Running at: http://localhost:${PORT}`);
  console.log(`  Not connected to any public website user/route.\n`);
});
