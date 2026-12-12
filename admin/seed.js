const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_FILE = path.join(ROOT_DIR, 'data', 'artworks.json');
const WEB_DIR = path.join(ROOT_DIR, 'assets', 'artworks', 'web');
const UHD_DIR = path.join(ROOT_DIR, 'assets', 'artworks', '4k');
const ARTIFACT_DIR = 'C:\\Users\\DELL\\.gemini\\antigravity\\brain\\facb08ac-1a5f-4fdf-a735-ea416e9b1195';

fs.mkdirSync(WEB_DIR, { recursive: true });
fs.mkdirSync(UHD_DIR, { recursive: true });

function makePencilSvg(title, anime, idx) {
  const shade = 20 + (idx * 7) % 35;
  return Buffer.from(`
  <svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
    <defs>
      <radialGradient id="paper" cx="50%" cy="45%" r="70%">
        <stop offset="0%" stop-color="#f5f2eb"/>
        <stop offset="100%" stop-color="#dcd6c8"/>
      </radialGradient>
      <pattern id="hatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(${25 + idx * 11})">
        <line x1="0" y1="0" x2="0" y2="12" stroke="#2b2b2b" stroke-opacity="0.12" stroke-width="1.2"/>
      </pattern>
    </defs>
    <rect width="900" height="1200" fill="url(#paper)"/>
    <rect x="42" y="42" width="816" height="1116" fill="url(#hatch)" stroke="#222" stroke-width="2" stroke-opacity="0.35"/>
    <circle cx="450" cy="460" r="${190 + (idx % 3) * 20}" fill="none" stroke="#1f1f1f" stroke-width="3.5" stroke-dasharray="14 6"/>
    <path d="M270 760 Q450 ${520 + shade} 630 760 L660 1040 L240 1040 Z" fill="#1d1d1d" fill-opacity="0.14" stroke="#181818" stroke-width="3"/>
    <path d="M350 430 Q450 310 550 430 Q540 590 450 620 Q360 590 350 430 Z" fill="#f2efe8" stroke="#141414" stroke-width="4"/>
    <path d="M385 455 Q412 442 432 455 M468 455 Q488 442 515 455" fill="none" stroke="#111" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M415 545 Q450 562 485 545" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round"/>
    <text x="450" y="1095" text-anchor="middle" font-family="Georgia, serif" font-size="30" fill="#1a1a1a" font-weight="bold">${title}</text>
    <text x="450" y="1135" text-anchor="middle" font-family="sans-serif" font-size="20" fill="#555">${anime} • Graphite Study #${idx + 1}</text>
  </svg>`);
}

async function processBuffer(buf, id, title, anime, tags) {
  const webFilename = `${id}.webp`;
  const uhdFilename = `${id}-4k.webp`;
  const webPath = path.join(WEB_DIR, webFilename);
  const uhdPath = path.join(UHD_DIR, uhdFilename);

  const meta = await sharp(buf).metadata();
  const isLandscape = (meta.width || 900) >= (meta.height || 1200);

  const webInfo = await sharp(buf)
    .rotate()
    .resize({ ...(isLandscape ? { width: 1200 } : { height: 1200 }), withoutEnlargement: true, kernel: sharp.kernel.lanczos3 })
    .webp({ quality: 84, effort: 5 })
    .toFile(webPath);

  const uhdInfo = await sharp(buf)
    .rotate()
    .resize({ ...(isLandscape ? { width: 3840 } : { height: 3840 }), kernel: sharp.kernel.lanczos3 })
    .sharpen({ sigma: 0.9, m1: 1.0, m2: 2.0 })
    .webp({ quality: 92, effort: 5 })
    .toFile(uhdPath);

  return {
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
}

async function run() {
  const entries = [];
  const files = fs.existsSync(ARTIFACT_DIR) ? fs.readdirSync(ARTIFACT_DIR) : [];
  const samuraiFile = files.find((f) => f.startsWith('seed_samurai'));
  const girlFile = files.find((f) => f.startsWith('seed_girl'));

  if (samuraiFile) {
    const buf = fs.readFileSync(path.join(ARTIFACT_DIR, samuraiFile));
    entries.push(await processBuffer(buf, 'ronin-samurai-graphite', 'Ronin Samurai Over-Shoulder', 'Original Samurai', ['samurai', 'pencil', 'crosshatch', '4k']));
  }
  if (girlFile) {
    const buf = fs.readFileSync(path.join(ARTIFACT_DIR, girlFile));
    entries.push(await processBuffer(buf, 'wind-scarf-anime-girl', 'Wind-Swept Scarf Portrait', 'Original Anime', ['portrait', 'pencil', 'girl', '4k']));
  }

  const samples = [
    ['Crimson Blade Sketch', 'Demon Slayer', ['katana', 'pencil', 'action']],
    ['Hollow Mask Study', 'Bleach', ['mask', 'graphite', 'shading']],
    ['Moonlit Shinobi', 'Naruto', ['shinobi', 'sketch', 'monochrome']],
    ['Infinite Void Gaze', 'Jujutsu Kaisen', ['eyes', 'pencil', 'portrait']],
    ['Titan Wall Silhouette', 'Attack on Titan', ['charcoal', 'dramatic']],
    ['Alchemy Circle Hand', 'Fullmetal Alchemist', ['lineart', 'pencil']],
    ['Straw Hat Horizon', 'One Piece', ['hat', 'sketch', 'adventure']],
    ['Cyberpunk Netrunner', 'Edgerunners', ['neon-pencil', 'portrait']],
    ['Chainsaw Devil Lineart', 'Chainsaw Man', ['ink-pencil', 'intense']],
    ['Spirit Fox Whisper', 'Natsume Yuujinchou', ['soft-shading', 'fox']],
  ];

  for (let i = 0; i < samples.length; i++) {
    const [title, anime, tags] = samples[i];
    const id = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const svgBuf = makePencilSvg(title, anime, i);
    entries.push(await processBuffer(svgBuf, id, title, anime, tags));
  }

  fs.writeFileSync(DATA_FILE, JSON.stringify(entries, null, 2), 'utf8');
  console.log(`Seeded ${entries.length} artworks in WebP + 4K!`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
