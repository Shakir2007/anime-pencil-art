(() => {
  'use strict';

  // Ensure reload always returns to the top of the page from anywhere
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }
  window.addEventListener('beforeunload', () => window.scrollTo(0, 0));
  window.addEventListener('pageshow', () => window.scrollTo(0, 0));
  window.scrollTo(0, 0);

  const PAGE_SIZE = 10;
  let allArtworks = [];
  let filteredArtworks = [];
  let currentPage = 1;
  let currentLightboxIndex = 0;

  // DOM elements
  const galleryGrid = document.getElementById('galleryGrid');
  const paginationEl = document.getElementById('pagination');
  const popularBarEl = document.getElementById('popularBar');
  const searchInput = document.getElementById('searchInput');
  const totalBadge = document.getElementById('totalBadge');

  // Lightbox elements
  const lightbox = document.getElementById('lightbox');
  const lbStage = document.getElementById('lbStage');
  const lbImage = document.getElementById('lbImage');
  const lbTitle = document.getElementById('lbTitle');
  const lbSub = document.getElementById('lbSub');
  const zoomLevelEl = document.getElementById('zoomLevel');
  const zoomInBtn = document.getElementById('zoomInBtn');
  const zoomOutBtn = document.getElementById('zoomOutBtn');
  const zoomResetBtn = document.getElementById('zoomResetBtn');
  const lbDownloadBtn = document.getElementById('lbDownloadBtn');
  const lbCloseBtn = document.getElementById('lbCloseBtn');
  const lbPrevBtn = document.getElementById('lbPrevBtn');
  const lbNextBtn = document.getElementById('lbNextBtn');

  // Transform state for lightbox zoom & pan
  let scale = 1;
  let translateX = 0;
  let translateY = 0;

  // --- Adsterra Ads Initialization ---
  function initAdsterra() {
    const cfg = window.ADSTERRA_CONFIG || {};

    if (cfg.popunderScriptUrl) {
      const s = document.createElement('script');
      s.src = cfg.popunderScriptUrl;
      s.async = true;
      document.head.appendChild(s);
    }

    if (cfg.socialBarScriptUrl) {
      const s = document.createElement('script');
      s.src = cfg.socialBarScriptUrl;
      s.async = true;
      document.body.appendChild(s);
    }

    // Top Banner
    const topSlot = document.getElementById('topBannerSlot');
    if (cfg.topBanner) {
      const isMobile = window.innerWidth < 768;
      const key = isMobile ? cfg.topBanner.mobileKey : cfg.topBanner.desktopKey;
      const url = isMobile ? cfg.topBanner.mobileScriptUrl : cfg.topBanner.desktopScriptUrl;
      if (key && url) {
        injectBanner(topSlot, key, isMobile ? 320 : 728, isMobile ? 50 : 90, url);
      }
    }

    // Bottom Banner
    const bottomSlot = document.getElementById('bottomBannerSlot');
    if (cfg.bottomBanner && cfg.bottomBanner.key && cfg.bottomBanner.scriptUrl) {
      injectBanner(
        bottomSlot,
        cfg.bottomBanner.key,
        cfg.bottomBanner.width || 300,
        cfg.bottomBanner.height || 250,
        cfg.bottomBanner.scriptUrl
      );
    }
  }

  function injectBanner(container, key, width, height, scriptUrl) {
    container.innerHTML = '';
    container.classList.add('active');
    const optScript = document.createElement('script');
    optScript.textContent = `atOptions = { 'key': '${key}', 'format': 'iframe', 'height': ${height}, 'width': ${width}, 'params': {} };`;
    const invokeScript = document.createElement('script');
    invokeScript.src = scriptUrl;
    container.appendChild(optScript);
    container.appendChild(invokeScript);
  }

  // --- 4K Download with Adsterra Direct Link ---
  let toastTimer = null;
  function showDownloadToast(msg) {
    let toast = document.getElementById('downloadToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'downloadToast';
      toast.className = 'download-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }

  function startFileDownload(artwork) {
    const link = document.createElement('a');
    link.href = artwork.download4kUrl || artwork.webUrl;
    const safeName = (artwork.title || 'anime-pencil-art')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    link.download = `${safeName}-4k.webp`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  // --- Popular Tracking (Supabase) ---
  let lastTrackedSearch = '';
  let searchTrackTimer = null;

  function getSupabaseHeaders() {
    const cfg = window.SUPABASE_CONFIG || {};
    if (!cfg.url || !cfg.publishableKey) return null;
    return {
      'Content-Type': 'application/json',
      apikey: cfg.publishableKey,
      Authorization: `Bearer ${cfg.publishableKey}`,
    };
  }

  async function trackPopular(term, kind) {
    const cfg = window.SUPABASE_CONFIG || {};
    const headers = getSupabaseHeaders();
    const clean = String(term || '').trim().replace(/\s+/g, ' ');
    if (!headers || clean.length < 2 || clean.length > 40) return;
    try {
      await fetch(`${cfg.url}/rest/v1/rpc/track_popular`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ p_term: clean, p_kind: kind }),
        keepalive: true,
      });
    } catch (_) {
      // Never break user actions if tracking request fails
    }
  }

  async function loadPopularTerms() {
    if (!popularBarEl) return;
    const cfg = window.SUPABASE_CONFIG || {};
    const headers = getSupabaseHeaders();
    if (!headers) return;
    try {
      const url = `${cfg.url}/rest/v1/popular_stats?select=term,display_name,search_count,download_count&order=download_count.desc,search_count.desc,updated_at.desc&limit=8`;
      const res = await fetch(url, { headers });
      if (!res.ok) return;
      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        popularBarEl.hidden = true;
        return;
      }
      renderPopularBar(rows);
    } catch (_) {
      popularBarEl.hidden = true;
    }
  }

  function renderPopularBar(rows) {
    if (!popularBarEl) return;
    const activeQ = (searchInput.value || '').trim().toLowerCase();
    popularBarEl.innerHTML = `<span class="popular-label">🔥 Popular:</span>`;
    rows.forEach((row) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `popular-chip${activeQ && activeQ === (row.term || '').toLowerCase() ? ' active' : ''}`;
      btn.textContent = row.display_name || row.term;
      btn.addEventListener('click', () => {
        const nextVal = row.display_name || row.term;
        searchInput.value = nextVal;
        applySearchFilter(true);
        trackPopular(nextVal, 'search');
        galleryGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      popularBarEl.appendChild(btn);
    });
    popularBarEl.hidden = false;
  }

  function scheduleSearchTrack(raw) {
    clearTimeout(searchTrackTimer);
    const clean = raw.trim().replace(/\s+/g, ' ');
    if (clean.length < 2 || filteredArtworks.length === 0) return;
    const normalized = clean.toLowerCase();
    if (normalized === lastTrackedSearch) return;
    searchTrackTimer = setTimeout(() => {
      if (searchInput.value.trim().toLowerCase() === normalized && filteredArtworks.length > 0) {
        lastTrackedSearch = normalized;
        trackPopular(clean, 'search');
      }
    }, 1500);
  }

  function trigger4KDownload(artwork) {
    const cfg = window.ADSTERRA_CONFIG || {};
    showDownloadToast('Downloading 4K Upscaled WebP...');
    startFileDownload(artwork);
    trackPopular(artwork.anime || artwork.title, 'download');
    if (cfg.directLinkUrl) {
      window.open(cfg.directLinkUrl, '_blank', 'noopener');
      window.focus();
    }
  }

  // --- Lazy Loader ---
  const lazyObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const img = entry.target;
        const src = img.dataset.src;
        if (src) {
          img.src = src;
          img.removeAttribute('data-src');
        }
        observer.unobserve(img);
      });
    },
    { rootMargin: '200px 0px' }
  );

  // --- Render Gallery (10 per page) ---
  function renderPage(page) {
    const totalPages = Math.max(1, Math.ceil(filteredArtworks.length / PAGE_SIZE));
    currentPage = Math.min(Math.max(1, page), totalPages);

    const start = (currentPage - 1) * PAGE_SIZE;
    const pageItems = filteredArtworks.slice(start, start + PAGE_SIZE);

    totalBadge.textContent = `${filteredArtworks.length} Design${filteredArtworks.length === 1 ? '' : 's'}`;

    if (!pageItems.length) {
      galleryGrid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:#9ca3af;padding:48px 0;">No anime pencil designs found.</p>';
      paginationEl.innerHTML = '';
      return;
    }

    galleryGrid.innerHTML = '';
    pageItems.forEach((art, idx) => {
      const globalIndex = start + idx;
      const card = document.createElement('article');
      card.className = 'art-card';
      card.innerHTML = `
        <div class="thumb-wrap" data-index="${globalIndex}">
          <span class="badge-4k">4K UPSCALED</span>
          <img data-src="${art.webUrl}" alt="${escapeHtml(art.title)}" loading="lazy" decoding="async" />
        </div>
        <div class="card-body">
          <div class="card-title">${escapeHtml(art.title)}</div>
          <div class="card-sub">${escapeHtml(art.anime)} • ${art.uhdWidth || 3840}×${art.uhdHeight || 2160}</div>
          <button class="download-btn" type="button">⬇ Download 4K</button>
        </div>
      `;

      const thumbWrap = card.querySelector('.thumb-wrap');
      const img = card.querySelector('img');
      img.addEventListener('load', () => thumbWrap.classList.add('loaded'));
      lazyObserver.observe(img);

      thumbWrap.addEventListener('click', () => openLightbox(globalIndex));
      card.querySelector('.download-btn').addEventListener('click', () => trigger4KDownload(art));

      galleryGrid.appendChild(card);

      // Insert In-Grid Adsterra Native Banner after 5th card (only when configured)
      if (idx === 4 && pageItems.length > 5) {
        const cfg = window.ADSTERRA_CONFIG || {};
        if (cfg.nativeBanner && cfg.nativeBanner.containerId && cfg.nativeBanner.scriptUrl) {
          const nativeSlot = document.createElement('div');
          nativeSlot.className = 'ad-native-card';
          const inner = document.createElement('div');
          inner.id = cfg.nativeBanner.containerId;
          const s = document.createElement('script');
          s.async = true;
          s.setAttribute('data-cfasync', 'false');
          s.src = cfg.nativeBanner.scriptUrl;
          nativeSlot.appendChild(s);
          nativeSlot.appendChild(inner);
          galleryGrid.appendChild(nativeSlot);
        }
      }
    });

    renderPagination(totalPages);
  }

  function renderPagination(totalPages) {
    paginationEl.innerHTML = '';
    if (totalPages <= 1) return;

    const addBtn = (label, targetPage, disabled = false, active = false) => {
      const btn = document.createElement('button');
      btn.className = `page-btn${active ? ' active' : ''}`;
      btn.textContent = label;
      btn.disabled = disabled;
      btn.addEventListener('click', () => {
        renderPage(targetPage);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      paginationEl.appendChild(btn);
    };

    const addDots = () => {
      const span = document.createElement('span');
      span.className = 'page-ellipsis';
      span.textContent = '...';
      span.setAttribute('aria-hidden', 'true');
      paginationEl.appendChild(span);
    };

    const getVisiblePages = () => {
      if (totalPages <= 5) {
        return Array.from({ length: totalPages }, (_, i) => i + 1);
      }
      if (currentPage <= 3) {
        return [1, 2, 3, 4, '...', totalPages];
      }
      if (currentPage >= totalPages - 2) {
        return [1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
      }
      return [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
    };

    addBtn('← Prev', currentPage - 1, currentPage === 1);
    getVisiblePages().forEach((item) => {
      if (item === '...') addDots();
      else addBtn(String(item), item, false, item === currentPage);
    });
    addBtn('Next →', currentPage + 1, currentPage === totalPages);
  }

  // --- Lightbox & Touch Gestures (2-finger zoom, 1-finger pan/swipe) ---
  function applyTransform() {
    lbImage.style.transform = `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`;
    zoomLevelEl.textContent = `${Math.round(scale * 100)}%`;
  }

  function resetTransform() {
    scale = 1;
    translateX = 0;
    translateY = 0;
    applyTransform();
  }

  function openLightbox(index) {
    currentLightboxIndex = index;
    const art = filteredArtworks[currentLightboxIndex];
    if (!art) return;

    resetTransform();
    lbImage.src = art.webUrl;
    lbImage.alt = art.title;
    lbTitle.textContent = art.title;
    lbSub.textContent = `${art.anime} • 4K Upscaled (${art.uhdWidth || 3840}×${art.uhdHeight || 2160})`;

    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function stepLightbox(delta) {
    if (!filteredArtworks.length) return;
    const next = (currentLightboxIndex + delta + filteredArtworks.length) % filteredArtworks.length;
    openLightbox(next);
  }

  zoomInBtn.addEventListener('click', () => {
    scale = Math.min(5, +(scale + 0.5).toFixed(2));
    applyTransform();
  });

  zoomOutBtn.addEventListener('click', () => {
    scale = Math.max(1, +(scale - 0.5).toFixed(2));
    if (scale === 1) {
      translateX = 0;
      translateY = 0;
    }
    applyTransform();
  });

  zoomResetBtn.addEventListener('click', resetTransform);
  lbCloseBtn.addEventListener('click', closeLightbox);
  lbPrevBtn.addEventListener('click', () => stepLightbox(-1));
  lbNextBtn.addEventListener('click', () => stepLightbox(1));

  lbDownloadBtn.addEventListener('click', () => {
    const art = filteredArtworks[currentLightboxIndex];
    if (art) trigger4KDownload(art);
  });

  // Mouse wheel zoom
  lbStage.addEventListener('wheel', (e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    scale = Math.min(5, Math.max(1, +(scale + delta).toFixed(2)));
    if (scale === 1) {
      translateX = 0;
      translateY = 0;
    }
    applyTransform();
  }, { passive: false });

  // Mouse drag pan
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let startTx = 0;
  let startTy = 0;

  lbStage.addEventListener('mousedown', (e) => {
    if (e.target !== lbImage && scale <= 1) return;
    isDragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    startTx = translateX;
    startTy = translateY;
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    translateX = startTx + (e.clientX - dragStartX);
    translateY = startTy + (e.clientY - dragStartY);
    applyTransform();
  });

  window.addEventListener('mouseup', () => {
    isDragging = false;
  });

  // Touch gestures: 2-finger pinch zoom & 1-finger pan / left-right swipe
  let touchMode = null; // 'pan' | 'pinch'
  let pinchStartDist = 0;
  let pinchStartScale = 1;
  let touchStartX = 0;
  let touchStartY = 0;
  let touchStartTx = 0;
  let touchStartTy = 0;

  function getTouchDist(t1, t2) {
    return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
  }

  lbStage.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      touchMode = 'pinch';
      pinchStartDist = getTouchDist(e.touches[0], e.touches[1]);
      pinchStartScale = scale;
    } else if (e.touches.length === 1) {
      touchMode = 'pan';
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchStartTx = translateX;
      touchStartTy = translateY;
    }
  }, { passive: false });

  lbStage.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (touchMode === 'pinch' && e.touches.length === 2) {
      const dist = getTouchDist(e.touches[0], e.touches[1]);
      if (pinchStartDist > 0) {
        scale = Math.min(5, Math.max(1, +(pinchStartScale * (dist / pinchStartDist)).toFixed(2)));
        if (scale === 1) {
          translateX = 0;
          translateY = 0;
        }
        applyTransform();
      }
    } else if (touchMode === 'pan' && e.touches.length === 1) {
      const dx = e.touches[0].clientX - touchStartX;
      const dy = e.touches[0].clientY - touchStartY;
      if (scale > 1) {
        translateX = touchStartTx + dx;
        translateY = touchStartTy + dy;
        applyTransform();
      } else {
        // Subtle horizontal preview drag at 1x
        translateX = dx * 0.45;
        applyTransform();
      }
    }
  }, { passive: false });

  lbStage.addEventListener('touchend', (e) => {
    if (touchMode === 'pan' && e.changedTouches.length === 1 && scale === 1) {
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (dx < -60) {
        stepLightbox(1);
      } else if (dx > 60) {
        stepLightbox(-1);
      } else {
        translateX = 0;
        applyTransform();
      }
    }
    if (e.touches.length === 0) {
      touchMode = null;
    }
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (!lightbox.classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') stepLightbox(-1);
    if (e.key === 'ArrowRight') stepLightbox(1);
  });

  // Search filter
  function getInitialSearchQuery() {
    const params = new URLSearchParams(window.location.search);
    const qParam = params.get('q');
    if (qParam) return qParam.trim();

    const path = decodeURIComponent(window.location.pathname || '')
      .replace(/^\/+|\/+$/g, '');
    if (path && path.toLowerCase() !== 'index.html' && !path.includes('.')) {
      return path.replace(/-/g, ' ').trim();
    }
    return '';
  }

  function getSearchScore(a, q, tokens) {
    const title = (a.title || '').toLowerCase();
    const character = (a.character || '').toLowerCase();
    const anime = (a.anime || '').toLowerCase();
    const description = (a.description || '').toLowerCase();
    const tags = Array.isArray(a.tags) ? a.tags.join(' ').toLowerCase() : '';
    const combined = `${title} ${character} ${anime} ${description} ${tags}`;
    if (!tokens.every((t) => combined.includes(t))) return 0;

    let score = 1;
    if (title.includes(q)) score += 10;
    if (character.includes(q)) score += 8;
    if (anime.includes(q)) score += 6;
    if (tags.includes(q)) score += 4;
    if (description.includes(q)) score += 2;
    return score;
  }

  function applySearchFilter(syncUrl = true) {
    const raw = searchInput.value.trim();
    const q = raw.toLowerCase();
    const tokens = q.split(/\s+/).filter(Boolean);
    if (!tokens.length) {
      filteredArtworks = [...allArtworks];
    } else {
      filteredArtworks = allArtworks
        .map((a) => ({ item: a, score: getSearchScore(a, q, tokens) }))
        .filter((entry) => entry.score > 0)
        .sort((x, y) => y.score - x.score)
        .map((entry) => entry.item);
    }
    renderPage(1);

    if (syncUrl && window.history && window.history.replaceState) {
      const nextUrl = raw ? `/${encodeURIComponent(raw)}` : '/';
      if (window.location.pathname !== nextUrl || window.location.search) {
        window.history.replaceState(null, '', nextUrl);
      }
    }

    if (popularBarEl && !popularBarEl.hidden) {
      popularBarEl.querySelectorAll('.popular-chip').forEach((chip) => {
        chip.classList.toggle('active', q && chip.textContent.trim().toLowerCase() === q);
      });
    }
  }

  searchInput.addEventListener('input', () => {
    applySearchFilter(true);
    scheduleSearchTrack(searchInput.value);
  });
  searchInput.addEventListener('search', () => applySearchFilter(true));
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      applySearchFilter(true);
      const raw = searchInput.value.trim().replace(/\s+/g, ' ');
      if (raw.length >= 2 && filteredArtworks.length > 0 && raw.toLowerCase() !== lastTrackedSearch) {
        clearTimeout(searchTrackTimer);
        lastTrackedSearch = raw.toLowerCase();
        trackPopular(raw, 'search');
      }
      searchInput.blur();
      galleryGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[c]));
  }

  // Load artworks manifest
  async function init() {
    initAdsterra();
    try {
      const res = await fetch('/data/artworks.json', { cache: 'no-cache' });
      allArtworks = await res.json();
      const initialQuery = getInitialSearchQuery();
      if (initialQuery) {
        searchInput.value = initialQuery;
        applySearchFilter(false);
      } else {
        filteredArtworks = [...allArtworks];
        renderPage(1);
      }
      loadPopularTerms();
    } catch (err) {
      galleryGrid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:#fca5a5;">Failed to load artworks.json</p>';
    }
  }

  init();
})();
