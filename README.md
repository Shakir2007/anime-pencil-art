# AnimeSketch — Anime Pencil Art 4K Collection

A fast, static WebP anime pencil art gallery designed for **GitHub + Cloudflare Pages**, paired with a **completely standalone localhost admin panel** for uploading, converting to WebP, and 4K-upscaling designs.

## Features
- **WebP + Lazy Loading**: All gallery images are served as optimized `.webp` with `IntersectionObserver` lazy loading.
- **4K Upscaled Downloads**: Every uploaded artwork is automatically upscaled to `3840px` (4K) using Lanczos3 + pencil-line sharpening (`sharp`).
- **Blurred Lightbox with Touch Gestures**:
  - Clicking an artwork blurs the background (`backdrop-filter: blur(20px)`).
  - **2-finger pinch-to-zoom** (plus mouse wheel & zoom buttons).
  - **1-finger pan** left/right/up/down when zoomed in, or **1-finger swipe** left/right at 1× zoom to switch artworks.
- **Pagination**: 10 designs per page with Prev / Page Numbers / Next.
- **Scroll-to-Top on Reload**: Reloading from any scroll position automatically returns to the top.
- **Adsterra Ready**: Configure your Direct Link (on 4K Download), Banner ads, and Popunder/Social Bar in `js/ads-config.js`.

## Standalone Localhost Admin Panel
The admin panel is completely separate from the public website and only runs on your computer (`http://localhost:4000`).

1. Double-click `start-admin.bat` (or run `cd admin && node server.js`).
2. Upload any PNG/JPG/WebP pencil art — it automatically creates both the WebP gallery image and the 4K upscaled WebP download.
3. Click **Publish to GitHub** in the admin panel to commit and push your new artworks.

## Cloudflare Pages Setup
Connect this GitHub repository (`Shakir2007/anime-pencil-art`) to **Cloudflare Pages**:
- **Framework preset**: None
- **Build command**: *(leave empty)*
- **Build output directory**: `/` (or `.`)
