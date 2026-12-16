const fs = require('fs');
const path = require('path');

const SITE_URL = 'https://pencilart.quantamnetpro.com';
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_FILE = path.join(ROOT_DIR, 'data', 'artworks.json');
const SITEMAP_FILE = path.join(ROOT_DIR, 'sitemap.xml');
const INDEX_FILE = path.join(ROOT_DIR, 'index.html');
const LLMS_FILE = path.join(ROOT_DIR, 'llms.txt');

function escapeXml(str) {
  return String(str || '').replace(/[<>&'"]/g, (c) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    "'": '&apos;',
    '"': '&quot;',
  }[c]));
}

function escapeHtml(str) {
  return String(str || '').replace(/[<>&"]/g, (c) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    '"': '&quot;',
  }[c]));
}

function syncSeoFiles() {
  let artworks = [];
  try {
    artworks = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    artworks = [];
  }

  const today = new Date().toISOString().slice(0, 10);

  // 1. Regenerate Image Sitemap (sitemap.xml) for Google Search & Google Images
  const imageTags = artworks.map((art) => {
    const loc = `${SITE_URL}/${art.webUrl}`;
    const title = `${art.title} - ${art.anime} Pencil Art 4K`;
    const caption = `Download ${art.title} (${art.anime}) high-detail anime pencil sketch in 4K WebP (${art.uhdWidth || 3840}x${art.uhdHeight || 2160}).`;
    return `    <image:image>
      <image:loc>${escapeXml(loc)}</image:loc>
      <image:title>${escapeXml(title)}</image:title>
      <image:caption>${escapeXml(caption)}</image:caption>
    </image:image>`;
  }).join('\n');

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${SITE_URL}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
${imageTags}
  </url>
</urlset>
`;
  fs.writeFileSync(SITEMAP_FILE, sitemap, 'utf8');

  // 2. Build dynamic keywords from all uploaded artworks
  const baseKeywords = [
    'anime pencil art',
    'anime pencil drawing',
    'anime sketch 4k',
    'graphite anime art',
    'charcoal anime sketch',
    'anime lineart',
    '4k anime wallpaper sketch',
  ];
  const dynamicSet = new Set(baseKeywords);
  for (const art of artworks) {
    if (art.title) {
      dynamicSet.add(art.title.toLowerCase());
      dynamicSet.add(`${art.title.toLowerCase()} pencil art`);
      dynamicSet.add(`${art.title.toLowerCase()} sketch 4k`);
    }
    if (art.anime && art.anime.toLowerCase() !== 'original sketch') {
      dynamicSet.add(art.anime.toLowerCase());
      dynamicSet.add(`${art.anime.toLowerCase()} pencil drawing`);
    }
    if (Array.isArray(art.tags)) {
      art.tags.forEach((t) => dynamicSet.add(String(t).toLowerCase()));
    }
  }
  const keywordsStr = Array.from(dynamicSet).slice(0, 40).join(', ');

  // 3. Build JSON-LD Schema with ImageGallery + ImageObjects
  const schemaObj = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#publisher`,
        name: 'QuantamNetPro',
        url: 'https://quantamnetpro.com/',
      },
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#org`,
        name: 'AnimeSketch',
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/assets/logo.webp`,
        parentOrganization: { '@id': `${SITE_URL}/#publisher` },
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: 'AnimeSketch — Anime Pencil Art 4K',
        publisher: { '@id': `${SITE_URL}/#publisher` },
        description: 'Curated anime pencil art and graphite sketch collection in WebP & 4K upscaled resolution. Powered by QuantamNetPro.',
      },
      {
        '@type': 'CollectionPage',
        '@id': `${SITE_URL}/#collection`,
        url: `${SITE_URL}/`,
        name: 'Anime Pencil Art 4K Collection',
        isPartOf: { '@id': `${SITE_URL}/#website` },
        about: ['Anime Pencil Art', 'Graphite Sketch', 'Charcoal Drawing', '4K Anime Art'],
        mainEntity: {
          '@type': 'ImageGallery',
          name: 'AnimeSketch 4K Pencil Art Gallery',
          associatedMedia: artworks.map((art) => ({
            '@type': 'ImageObject',
            name: `${art.title} — ${art.anime} Pencil Art`,
            caption: `${art.title} (${art.anime}) anime pencil drawing in 4K upscaled WebP`,
            contentUrl: `${SITE_URL}/${art.download4kUrl || art.webUrl}`,
            thumbnailUrl: `${SITE_URL}/${art.webUrl}`,
            encodingFormat: 'image/webp',
            width: art.uhdWidth || 3840,
            height: art.uhdHeight || 2160,
            keywords: [art.title, art.anime, ...(art.tags || []), 'anime pencil art', '4k sketch'].filter(Boolean).join(', '),
          })),
        },
      },
    ],
  };

  // 4. Build <noscript> crawler-friendly HTML snapshot
  const noscriptItems = artworks.map((art) =>
    `      <figure><img src="${escapeHtml(art.webUrl)}" alt="${escapeHtml(`${art.title} ${art.anime} anime pencil art 4k sketch`)}" width="${art.webWidth || 800}" height="${art.webHeight || 1000}" /><figcaption>${escapeHtml(art.title)} — ${escapeHtml(art.anime)} (4K Upscaled WebP)</figcaption></figure>`
  ).join('\n');

  // 5. Update index.html markers
  let html = fs.readFileSync(INDEX_FILE, 'utf8');
  html = html.replace(
    /<!-- SEO_KEYWORDS_START -->[\s\S]*?<!-- SEO_KEYWORDS_END -->/,
    `<!-- SEO_KEYWORDS_START -->\n  <meta name="keywords" content="${escapeHtml(keywordsStr)}" />\n  <!-- SEO_KEYWORDS_END -->`
  );
  html = html.replace(
    /<!-- SEO_SCHEMA_START -->[\s\S]*?<!-- SEO_SCHEMA_END -->/,
    `<!-- SEO_SCHEMA_START -->\n  <script type="application/ld+json">\n${JSON.stringify(schemaObj, null, 2)}\n  </script>\n  <!-- SEO_SCHEMA_END -->`
  );
  html = html.replace(
    /<!-- SEO_NOSCRIPT_START -->[\s\S]*?<!-- SEO_NOSCRIPT_END -->/,
    `<!-- SEO_NOSCRIPT_START -->\n    <noscript>\n      <section aria-label="Anime Pencil Art Index">\n${noscriptItems}\n      </section>\n    </noscript>\n    <!-- SEO_NOSCRIPT_END -->`
  );
  fs.writeFileSync(INDEX_FILE, html, 'utf8');

  // 6. Update llms.txt with current artworks list
  const artLines = artworks.map((a) => `- ${a.title} (${a.anime}) — ${SITE_URL}/${a.webUrl}`).join('\n');
  const llms = `# AnimeSketch — Anime Pencil Art 4K Collection

> A curated collection of traditional anime graphite and charcoal pencil art sketches, served in fast WebP format with 4K (3840px) upscaled downloads. Powered by QuantamNetPro.

## Website
- Main Gallery: ${SITE_URL}/
- Sitemap: ${SITE_URL}/sitemap.xml
- Artwork Manifest (JSON): ${SITE_URL}/data/artworks.json
- Powered by: QuantamNetPro (https://quantamnetpro.com/)

## Featured Artworks (${artworks.length})
${artLines}

## Content & Features
- **Theme**: Anime pencil drawings, graphite character sketches, charcoal lineart, and cross-hatching studies.
- **Image Format**: WebP for fast web viewing with lazy loading; 4K (3840px) upscaled WebP for free downloads.
- **Viewer**: Blurred lightbox viewer supporting 2-finger pinch-to-zoom and 1-finger pan/swipe.
- **Keywords**: ${keywordsStr}
- **Powered by**: QuantamNetPro
`;
  fs.writeFileSync(LLMS_FILE, llms, 'utf8');
}

module.exports = { syncSeoFiles };

if (require.main === module) {
  syncSeoFiles();
  console.log('SEO files (sitemap.xml, index.html schema/keywords/noscript, llms.txt) synced!');
}
