/**
 * Adsterra Configuration
 * ----------------------
 * Configure via the Localhost Admin Panel (http://localhost:4000)
 * or edit these fields directly.
 */
window.ADSTERRA_CONFIG = {
  // Triggered when a user clicks "Download 4K" (opens in new tab while 4K file downloads)
  directLinkUrl: '',

  // Popunder & Social Bar script URLs
  popunderScriptUrl: '',
  socialBarScriptUrl: '',

  // Top Banner (728x90 on desktop, 320x50 on mobile)
  topBanner: {
    desktopKey: '',
    desktopScriptUrl: '',
    mobileKey: '',
    mobileScriptUrl: '',
  },

  // In-Grid Native / Mid Banner (renders between cards)
  nativeBanner: {
    containerId: '', // e.g. 'container-1234567890abcdef'
    scriptUrl: '',   // e.g. '//pl12345678.highperformanceformat.com/.../invoke.js'
  },

  // Bottom Banner (300x250)
  bottomBanner: {
    key: '',
    width: 300,
    height: 250,
    scriptUrl: '',
  },
};
