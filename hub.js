/* ==========================================================================
   hub.js — shared rendering engine for the app hub.
   Used directly by index.html (the live site) and reused by admin.html's
   Design tab (for the live preview pane), so the preview always matches
   reality exactly.
   ========================================================================== */

window.Hub = (function () {
  const FONT_STACKS = {
    system: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    inter: '"Inter", -apple-system, sans-serif',
    poppins: '"Poppins", -apple-system, sans-serif',
    roboto: '"Roboto", -apple-system, sans-serif',
    merriweather: '"Merriweather", Georgia, serif',
    georgia: 'Georgia, "Times New Roman", serif',
    mono: '"Roboto Mono", "SF Mono", Menlo, monospace'
  };

  const GOOGLE_FONTS = {
    inter: 'Inter:wght@400;600;700',
    poppins: 'Poppins:wght@400;600;700',
    roboto: 'Roboto:wght@400;500;700',
    merriweather: 'Merriweather:wght@400;700',
    mono: 'Roboto+Mono:wght@400;600'
  };

  const DEFAULT_THEME = {
    siteTitle: "Sean's App Hub",
    subtitle: "Your personal collection of tools",
    icon: "🧰",
    primaryColor: "#3b82f6",
    backgroundColor: "#0f172a",
    cardColor: "#1e293b",
    textColor: "#e2e8f0",
    font: "system",
    cardStyle: "rounded",
    shadow: true,
    layout: "grid"
  };

  function ensureGoogleFont(fontKey) {
    if (!GOOGLE_FONTS[fontKey]) return;
    const id = 'hub-google-font-' + fontKey;
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=' + GOOGLE_FONTS[fontKey] + '&display=swap';
    document.head.appendChild(link);
  }

  // Applies a theme object to a given .hub-scope element (scoped CSS vars,
  // not :root — this is what lets the same theme render correctly both on
  // the real page and inside the admin preview pane at the same time).
  function applyTheme(theme, scopeEl) {
    const t = Object.assign({}, DEFAULT_THEME, theme || {});
    scopeEl.style.setProperty('--primary', t.primaryColor);
    scopeEl.style.setProperty('--bg', t.backgroundColor);
    scopeEl.style.setProperty('--card', t.cardColor);
    scopeEl.style.setProperty('--text', t.textColor);
    scopeEl.style.setProperty('--font-family', FONT_STACKS[t.font] || FONT_STACKS.system);
    ensureGoogleFont(t.font);

    scopeEl.classList.toggle('square', t.cardStyle === 'square');
    scopeEl.classList.toggle('no-shadow', !t.shadow);
    scopeEl.classList.toggle('layout-list', t.layout === 'list');

    const iconEl = scopeEl.querySelector('.hub-icon');
    const titleEl = scopeEl.querySelector('.hub-title');
    const subtitleEl = scopeEl.querySelector('.hub-subtitle');
    if (iconEl) iconEl.textContent = t.icon || '';
    if (titleEl) titleEl.textContent = t.siteTitle || '';
    if (subtitleEl) subtitleEl.textContent = t.subtitle || '';

    return t;
  }

  function cardHtml(app) {
    const title = escapeHtml(app.title || app.id || 'Untitled app');
    const desc = escapeHtml(app.description || '');
    const cat = escapeHtml(app.category || 'General');
    const href = encodeURI(app.file || '#');
    return (
      '<a class="app-card" href="' + href + '" target="_blank" rel="noopener">' +
        '<span class="app-card-badge">' + cat + '</span>' +
        '<h3 class="app-card-title">' + title + '</h3>' +
        '<p class="app-card-desc">' + desc + '</p>' +
        '<span class="app-card-open">Open →</span>' +
      '</a>'
    );
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Renders the app grid into gridEl, filtered by search term + category.
  function renderApps(apps, gridEl, opts) {
    opts = opts || {};
    const search = (opts.search || '').toLowerCase().trim();
    const category = opts.category || 'All';

    const filtered = (apps || []).filter(function (app) {
      const matchesCategory = category === 'All' || (app.category || 'General') === category;
      const haystack = [app.title, app.description, app.category].join(' ').toLowerCase();
      const matchesSearch = !search || haystack.indexOf(search) !== -1;
      return matchesCategory && matchesSearch;
    });

    if (!filtered.length) {
      gridEl.innerHTML = '<div class="hub-empty">No apps match yet. Try a different search or category.</div>';
      gridEl.className = 'app-grid';
      return;
    }

    gridEl.className = 'app-grid';
    gridEl.innerHTML = filtered.map(cardHtml).join('');
  }

  function categoriesOf(apps) {
    const set = new Set();
    (apps || []).forEach(function (app) { set.add(app.category || 'General'); });
    return ['All'].concat(Array.from(set).sort());
  }

  function renderChips(apps, chipsEl, activeCategory, onSelect) {
    const cats = categoriesOf(apps);
    chipsEl.innerHTML = cats.map(function (cat) {
      const active = cat === activeCategory ? ' active' : '';
      return '<button type="button" class="hub-chip' + active + '" data-cat="' + escapeHtml(cat) + '">' + escapeHtml(cat) + '</button>';
    }).join('');
    Array.from(chipsEl.querySelectorAll('.hub-chip')).forEach(function (btn) {
      btn.addEventListener('click', function () { onSelect(btn.getAttribute('data-cat')); });
    });
  }

  async function fetchJson(path, fallback) {
    try {
      const res = await fetch(path, { cache: 'no-store' });
      if (!res.ok) throw new Error('not ok');
      return await res.json();
    } catch (e) {
      return fallback;
    }
  }

  return {
    DEFAULT_THEME: DEFAULT_THEME,
    FONT_STACKS: FONT_STACKS,
    applyTheme: applyTheme,
    renderApps: renderApps,
    renderChips: renderChips,
    categoriesOf: categoriesOf,
    fetchJson: fetchJson,
    escapeHtml: escapeHtml
  };
})();
