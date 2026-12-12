/**
 * Adsterra Configuration
 * ----------------------
 * Paste your Adsterra Direct Link, Banner script URLs/keys, and Popunder script URL here.
 * Leave empty strings if you haven't added a unit yet — the layout will stay clean.
 */
window.ADSTERRA_CONFIG = {
  // Triggered when a user clicks "Download 4K" (opens in new tab while 4K file downloads)
  directLinkUrl: '', // e.g. 'https://www.highperformanceformat.com/your-direct-link'

  // Popunder / Social Bar script URL (injected into <head>)
  popunderScriptUrl: '', // e.g. '//pl12345678.highperformanceformat.com/xx/xx/xx/xxxxxx.js'
  socialBarScriptUrl: '', // e.g. '//pl12345678.highperformanceformat.com/yy/yy/yy/yyyyyy.js'

  // Top Banner (728x90 on desktop, 320x50 on mobile)
  topBanner: {
    desktopKey: '', // Adsterra 728x90 atOptions key
    desktopScriptUrl: '', // e.g. '//www.highperformanceformat.com/YOUR_KEY/invoke.js'
    mobileKey: '', // Adsterra 320x50 atOptions key
    mobileScriptUrl: '',
  },

  // Bottom / Mid Banner (300x250 or 728x90)
  bottomBanner: {
    key: '', // Adsterra 300x250 atOptions key
    width: 300,
    height: 250,
    scriptUrl: '',
  },
};
