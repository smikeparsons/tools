/* ==========================================================================
   admin.js — connection to GitHub + tab logic for admin.html
   ========================================================================== */

const GitHubStore = (function () {
  const KEY = 'hub_admin_github_config_v1';

  function load() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || { owner: '', repo: '', branch: 'main', token: '' };
    } catch (e) {
      return { owner: '', repo: '', branch: 'main', token: '' };
    }
  }

  function save(cfg) {
    localStorage.setItem(KEY, JSON.stringify(cfg));
  }

  function clear() {
    localStorage.removeItem(KEY);
  }

  function apiBase(cfg) {
    return 'https://api.github.com/repos/' + cfg.owner + '/' + cfg.repo;
  }

  function b64EncodeUnicode(str) {
    return btoa(unescape(encodeURIComponent(str)));
  }

  function b64DecodeUnicode(str) {
    return decodeURIComponent(escape(atob(str)));
  }

  async function request(cfg, path, options) {
    options = options || {};
    const res = await fetch(apiBase(cfg) + path, Object.assign({
      headers: Object.assign({
        'Authorization': 'Bearer ' + cfg.token,
        'Accept': 'application/vnd.github+json'
      }, options.headers || {})
    }, options));
    if (!res.ok) {
      let detail = '';
      try { detail = (await res.json()).message; } catch (e) {}
      throw new Error('GitHub API error (' + res.status + ')' + (detail ? ': ' + detail : ''));
    }
    return res.status === 204 ? null : res.json();
  }

  async function testConnection(cfg) {
    return request(cfg, '', { method: 'GET' });
  }

  async function getFile(cfg, path) {
    try {
      const data = await request(cfg, '/contents/' + encodeURIComponent(path) + '?ref=' + encodeURIComponent(cfg.branch), { method: 'GET' });
      return { content: b64DecodeUnicode(data.content.replace(/\n/g, '')), sha: data.sha };
    } catch (e) {
      return null; // file doesn't exist yet
    }
  }

  async function putFile(cfg, path, contentStr, message, sha) {
    const body = {
      message: message,
      content: b64EncodeUnicode(contentStr),
      branch: cfg.branch
    };
    if (sha) body.sha = sha;
    return request(cfg, '/contents/' + encodeURIComponent(path), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  }

  async function deleteFile(cfg, path, sha, message) {
    return request(cfg, '/contents/' + encodeURIComponent(path), {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: message, sha: sha, branch: cfg.branch })
    });
  }

  return { load, save, clear, testConnection, getFile, putFile, deleteFile };
})();

function slugify(title) {
  return String(title)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'app';
}

function showStatus(el, type, msg) {
  el.className = 'status-msg show ' + type;
  el.textContent = msg;
}

function hideStatus(el) {
  el.className = 'status-msg';
}

document.addEventListener('DOMContentLoaded', function () {
  // ---------- Tabs ----------
  const tabs = Array.from(document.querySelectorAll('.admin-tab'));
  const panels = Array.from(document.querySelectorAll('.admin-panel'));
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (t) { t.classList.remove('active'); });
      panels.forEach(function (p) { p.classList.remove('active'); });
      tab.classList.add('active');
      document.getElementById('panel-' + tab.dataset.tab).classList.add('active');
      if (tab.dataset.tab === 'manage') refreshManageList();
      if (tab.dataset.tab === 'design') loadDesignTab();
    });
  });

  // ---------- Connection form ----------
  const ownerEl = document.getElementById('cfgOwner');
  const repoEl = document.getElementById('cfgRepo');
  const branchEl = document.getElementById('cfgBranch');
  const tokenEl = document.getElementById('cfgToken');
  const connStatus = document.getElementById('connStatus');

  const cfg = GitHubStore.load();
  ownerEl.value = cfg.owner || '';
  repoEl.value = cfg.repo || '';
  branchEl.value = cfg.branch || 'main';
  tokenEl.value = cfg.token || '';

  function currentConfig() {
    return {
      owner: ownerEl.value.trim(),
      repo: repoEl.value.trim(),
      branch: (branchEl.value.trim() || 'main'),
      token: tokenEl.value.trim()
    };
  }

  document.getElementById('btnSaveConn').addEventListener('click', async function () {
    const c = currentConfig();
    if (!c.owner || !c.repo || !c.token) {
      showStatus(connStatus, 'err', 'Fill in owner, repo, and token first.');
      return;
    }
    GitHubStore.save(c);
    showStatus(connStatus, 'pending', 'Testing connection…');
    try {
      await GitHubStore.testConnection(c);
      showStatus(connStatus, 'ok', 'Connected! You can now add and manage apps.');
    } catch (e) {
      showStatus(connStatus, 'err', e.message);
    }
  });

  document.getElementById('btnClearConn').addEventListener('click', function () {
    GitHubStore.clear();
    ownerEl.value = ''; repoEl.value = ''; branchEl.value = 'main'; tokenEl.value = '';
    showStatus(connStatus, 'pending', 'Saved connection cleared from this browser.');
  });

  function requireConfig() {
    const c = currentConfig();
    if (!c.owner || !c.repo || !c.token) {
      throw new Error('Connect your GitHub repo first (top of page).');
    }
    return c;
  }

  // ---------- Add App tab ----------
  const addStatus = document.getElementById('addStatus');
  document.getElementById('btnPublishApp').addEventListener('click', async function () {
    const btn = this;
    try {
      const c = requireConfig();
      const title = document.getElementById('appTitle').value.trim();
      const desc = document.getElementById('appDesc').value.trim();
      const category = document.getElementById('appCategory').value.trim() || 'General';
      const fileInput = document.getElementById('appFile');

      if (!title) throw new Error('Give the app a title.');
      if (!fileInput.files.length) throw new Error('Choose an .html file to upload.');

      btn.disabled = true;
      showStatus(addStatus, 'pending', 'Reading file…');

      const file = fileInput.files[0];
      const htmlContent = await file.text();

      showStatus(addStatus, 'pending', 'Checking existing apps…');
      const manifestFile = await GitHubStore.getFile(c, 'manifest.json');
      const apps = manifestFile ? JSON.parse(manifestFile.content) : [];

      let baseSlug = slugify(title);
      let filename = baseSlug + '.html';
      let n = 2;
      while (apps.some(function (a) { return a.file === filename; })) {
        filename = baseSlug + '-' + n + '.html';
        n++;
      }

      showStatus(addStatus, 'pending', 'Uploading app file…');
      await GitHubStore.putFile(c, filename, htmlContent, 'Add app: ' + title);

      showStatus(addStatus, 'pending', 'Registering in the hub…');
      apps.push({
        id: baseSlug,
        title: title,
        description: desc,
        file: filename,
        category: category,
        dateAdded: new Date().toISOString().slice(0, 10)
      });
      await GitHubStore.putFile(c, 'manifest.json', JSON.stringify(apps, null, 2), 'Register app: ' + title, manifestFile ? manifestFile.sha : null);

      showStatus(addStatus, 'ok', '"' + title + '" is published. Your site will update within a minute or two.');
      document.getElementById('appTitle').value = '';
      document.getElementById('appDesc').value = '';
      document.getElementById('appCategory').value = '';
      fileInput.value = '';
    } catch (e) {
      showStatus(addStatus, 'err', e.message);
    } finally {
      btn.disabled = false;
    }
  });

  // ---------- Manage tab ----------
  const manageList = document.getElementById('manageList');
  const manageStatus = document.getElementById('manageStatus');

  async function refreshManageList() {
    manageList.innerHTML = '<div class="hub-empty">Loading…</div>';
    try {
      const c = requireConfig();
      const manifestFile = await GitHubStore.getFile(c, 'manifest.json');
      const apps = manifestFile ? JSON.parse(manifestFile.content) : [];
      if (!apps.length) {
        manageList.innerHTML = '<div class="hub-empty">No apps registered yet.</div>';
        return;
      }
      manageList.innerHTML = '';
      apps.forEach(function (app) {
        const row = document.createElement('div');
        row.className = 'manage-row';
        row.innerHTML =
          '<div class="manage-row-info">' +
            '<div class="manage-row-title">' + Hub.escapeHtml(app.title) + '</div>' +
            '<div class="manage-row-meta">' + Hub.escapeHtml(app.category || 'General') + ' · ' + Hub.escapeHtml(app.file) + '</div>' +
          '</div>' +
          '<button class="btn btn-danger" type="button">Delete</button>';
        row.querySelector('button').addEventListener('click', function () {
          deleteApp(app);
        });
        manageList.appendChild(row);
      });
    } catch (e) {
      manageList.innerHTML = '';
      showStatus(manageStatus, 'err', e.message);
    }
  }

  async function deleteApp(app) {
    if (!confirm('Delete "' + app.title + '"? This removes it from the hub and deletes the file from GitHub.')) return;
    try {
      const c = requireConfig();
      showStatus(manageStatus, 'pending', 'Deleting…');
      const fileInfo = await GitHubStore.getFile(c, app.file);
      if (fileInfo) {
        await GitHubStore.deleteFile(c, app.file, fileInfo.sha, 'Remove app: ' + app.title);
      }
      const manifestFile = await GitHubStore.getFile(c, 'manifest.json');
      const apps = (manifestFile ? JSON.parse(manifestFile.content) : []).filter(function (a) { return a.file !== app.file; });
      await GitHubStore.putFile(c, 'manifest.json', JSON.stringify(apps, null, 2), 'Unregister app: ' + app.title, manifestFile.sha);
      showStatus(manageStatus, 'ok', 'Deleted "' + app.title + '".');
      refreshManageList();
    } catch (e) {
      showStatus(manageStatus, 'err', e.message);
    }
  }

  document.getElementById('btnRefreshManage').addEventListener('click', refreshManageList);

  // ---------- Design tab ----------
  const designStatus = document.getElementById('designStatus');
  const previewScope = document.getElementById('previewScope');
  let pendingTheme = Object.assign({}, Hub.DEFAULT_THEME);
  let designLoadedOnce = false;
  let currentManifestForPreview = [];

  const designFields = {
    siteTitle: document.getElementById('designSiteTitle'),
    subtitle: document.getElementById('designSubtitle'),
    icon: document.getElementById('designIcon'),
    primaryColor: document.getElementById('designPrimary'),
    backgroundColor: document.getElementById('designBg'),
    cardColor: document.getElementById('designCard'),
    textColor: document.getElementById('designText'),
    font: document.getElementById('designFont'),
    cardStyle: document.getElementById('designCardStyle'),
    layout: document.getElementById('designLayout'),
    shadow: document.getElementById('designShadow')
  };

  function refreshPreview() {
    Hub.applyTheme(pendingTheme, previewScope);
    const grid = previewScope.querySelector('.app-grid');
    const chips = previewScope.querySelector('.hub-chips');
    Hub.renderApps(currentManifestForPreview.length ? currentManifestForPreview : [
      { title: 'Sample App', description: 'This is what your cards will look like.', category: 'Demo', file: '#' },
      { title: 'Another App', description: 'Add real apps from the Add App tab.', category: 'Demo', file: '#' }
    ], grid, { search: '', category: 'All' });
    Hub.renderChips(currentManifestForPreview, chips, 'All', function () {});
  }

  function bindDesignField(key, isCheckbox) {
    designFields[key].addEventListener('input', function () {
      pendingTheme[key] = isCheckbox ? designFields[key].checked : designFields[key].value;
      refreshPreview();
    });
  }
  ['siteTitle', 'subtitle', 'icon', 'primaryColor', 'backgroundColor', 'cardColor', 'textColor', 'font', 'cardStyle', 'layout'].forEach(function (k) {
    bindDesignField(k, false);
  });
  bindDesignField('shadow', true);

  function fillDesignFields(theme) {
    designFields.siteTitle.value = theme.siteTitle;
    designFields.subtitle.value = theme.subtitle;
    designFields.icon.value = theme.icon;
    designFields.primaryColor.value = theme.primaryColor;
    designFields.backgroundColor.value = theme.backgroundColor;
    designFields.cardColor.value = theme.cardColor;
    designFields.textColor.value = theme.textColor;
    designFields.font.value = theme.font;
    designFields.cardStyle.value = theme.cardStyle;
    designFields.layout.value = theme.layout;
    designFields.shadow.checked = !!theme.shadow;
  }

  async function loadDesignTab() {
    if (designLoadedOnce) return;
    designLoadedOnce = true;
    try {
      const c = currentConfig();
      if (c.owner && c.repo && c.token) {
        const themeFile = await GitHubStore.getFile(c, 'theme.json');
        if (themeFile) pendingTheme = Object.assign({}, Hub.DEFAULT_THEME, JSON.parse(themeFile.content));
        const manifestFile = await GitHubStore.getFile(c, 'manifest.json');
        if (manifestFile) currentManifestForPreview = JSON.parse(manifestFile.content);
      }
    } catch (e) {
      // fall back to defaults silently, preview still works
    }
    fillDesignFields(pendingTheme);
    refreshPreview();
  }

  document.getElementById('btnPublishDesign').addEventListener('click', async function () {
    try {
      const c = requireConfig();
      showStatus(designStatus, 'pending', 'Publishing design…');
      const themeFile = await GitHubStore.getFile(c, 'theme.json');
      await GitHubStore.putFile(c, 'theme.json', JSON.stringify(pendingTheme, null, 2), 'Update site design', themeFile ? themeFile.sha : null);
      showStatus(designStatus, 'ok', 'Design published. Your site will update within a minute or two.');
    } catch (e) {
      showStatus(designStatus, 'err', e.message);
    }
  });

  // initial preview render with defaults so the tab isn't blank before connecting
  fillDesignFields(pendingTheme);
  refreshPreview();
});
