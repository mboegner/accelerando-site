// Theme switcher. A theme is a block of CSS custom properties in styles.css,
// selected by <html data-theme>. Web fonts are loaded only for the theme in use.

const FONTS = 'https://fonts.googleapis.com/css2?display=swap&family=';

export const THEMES = [
  { id: 'deepfield', name: 'Deep Field', swatch: ['#0b0d14', '#4f9bf5'], fonts: 'Instrument+Serif:ital@0;1&family=Inter:wght@400;600&family=JetBrains+Mono:wght@400;600' },
  { id: 'broadsheet', name: 'Broadsheet', swatch: ['#fff1e5', '#b0294b'], fonts: 'Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,500&family=IBM+Plex+Mono:wght@400;600' },
  { id: 'terminal', name: 'Terminal', swatch: ['#050505', '#ffb84d'], fonts: 'IBM+Plex+Mono:wght@400;600' },
  { id: 'manual', name: 'Manual', swatch: ['#ffffff', '#e03c24'], fonts: 'IBM+Plex+Mono:wght@400;600' },
  { id: 'riso', name: 'Riso', swatch: ['#f4ecd8', '#e93d87'], fonts: 'Space+Grotesk:wght@400;600;700&family=Space+Mono:wght@400;700' },
];

const KEY = 'accelerando-theme';
const loaded = new Set();

function loadFonts(theme) {
  if (!theme.fonts || loaded.has(theme.id)) return;
  loaded.add(theme.id);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = FONTS + theme.fonts;
  document.head.appendChild(link);
}

export function currentTheme() {
  return document.documentElement.dataset.theme || THEMES[0].id;
}

/** Builds the swatch buttons in `container` and applies the saved or linked theme. */
export function mountThemes(container, nameEl, onChange) {
  const fromUrl = new URLSearchParams(location.search).get('theme');
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* private mode */ }
  const start = THEMES.find((t) => t.id === fromUrl) ?? THEMES.find((t) => t.id === saved) ?? THEMES[0];
  const buttons = new Map();

  function apply(theme, persist) {
    document.documentElement.dataset.theme = theme.id;
    loadFonts(theme);
    for (const [id, b] of buttons) b.setAttribute('aria-pressed', String(id === theme.id));
    if (nameEl) nameEl.textContent = theme.name;
    if (persist) { try { localStorage.setItem(KEY, theme.id); } catch { /* ignore */ } }
    onChange?.(theme);
    // Web fonts arrive late and change text metrics; let listeners redraw.
    document.fonts?.ready.then(() => onChange?.(theme));
  }

  for (const theme of THEMES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = theme.name;
    b.setAttribute('aria-label', `${theme.name} theme`);
    b.style.setProperty('--sw-a', theme.swatch[0]);
    b.style.setProperty('--sw-b', theme.swatch[1]);
    b.appendChild(document.createElement('i'));
    b.addEventListener('click', () => apply(theme, true));
    buttons.set(theme.id, b);
    container.appendChild(b);
  }
  apply(start, false);
}
