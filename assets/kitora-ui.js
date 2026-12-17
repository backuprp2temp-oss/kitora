/* Kitora UI — shared live tool search for the landing page and the app shell. */
(function () {
  'use strict';

  var POPULAR = [
    'image-compress', 'pdf-merge', 'photo-editor', 'json-formatter',
    'qr-generator', 'word-counter', 'password-generator', 'remove-background'
  ];
  var CODES = {
    images: 'IM', pdf: 'PDF', data: 'DA', developer: 'DV', text: 'TX', design: 'DS',
    files: 'FL', utilities: 'UT', business: 'BZ', social: 'SO', security: 'SE', media: 'MD'
  };
  var ARROW = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>';
  var SEARCH = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="9" r="5.5"/><path d="m13.2 13.2 3.3 3.3"/></svg>';

  var indexCache = null;
  function getIndex() {
    if (indexCache) return indexCache;
    var raw = window.KITORA_INDEX || { categories: [], tools: {} };
    var catBySlug = {};
    var catByName = {};
    raw.categories.forEach(function (c) {
      catBySlug[c.slug] = c;
      catByName[c.name.toLowerCase()] = c;
    });
    var list = Object.keys(raw.tools).map(function (slug) {
      var t = raw.tools[slug];
      var cat = catBySlug[t[2]] || { name: t[2] || '', slug: t[2] || '', title: '' };
      var name = t[0], desc = t[1] || '';
      // Some catalogue entries repeat the tool name as a prefix; the row title already shows it.
      var namePrefix = new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[:\\u2014\\u2013]\\s*', 'i');
      if (namePrefix.test(desc)) {
        desc = desc.replace(namePrefix, '');
        desc = desc.charAt(0).toUpperCase() + desc.slice(1);
      }
      var words = tokenize(name + ' ' + desc + ' ' + cat.name + ' ' + cat.title + ' ' + (cat.desc || '') + ' ' + slug.replace(/-/g, ' '));
      return {
        slug: slug, name: name, desc: desc, catSlug: cat.slug, catName: cat.name, code: CODES[cat.slug] || 'KT',
        nameLower: name.toLowerCase(), hay: words.join(' '), words: words
      };
    }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    indexCache = { raw: raw, cats: catBySlug, tools: list, bySlug: list.reduce(function (m, t) { m[t.slug] = t; return m; }, {}) };
    return indexCache;
  }

  function tokenize(str) {
    return String(str).toLowerCase().replace(/[^a-z0-9+#.]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  }

  function scoreTool(tool, tokens, query) {
    if (!tokens.length) return 1;
    var total = 0;
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      var tokenScore = 0;
      if (tool.nameLower === query) tokenScore += 30;
      if (tool.nameLower.indexOf(tok) === 0) tokenScore += 14;
      else if (tool.nameLower.indexOf(tok) > 0) tokenScore += 8;
      if (tool.hay.indexOf(tok) === -1) {
        var matched = tool.words.some(function (w) {
          return w.indexOf(tok) === 0 || (tok.length >= 4 && w.length >= 4 && tok.indexOf(w) === 0);
        });
        if (!matched) return 0;
        tokenScore += 2;
      } else {
        tokenScore += 3;
      }
      total += tokenScore;
    }
    return total;
  }

  function search(query, limit) {
    var data = getIndex();
    var q = String(query || '').toLowerCase().trim().replace(/\s+/g, ' ');
    if (!q) {
      return {
        label: 'Popular right now',
        items: POPULAR.map(function (s) { return data.bySlug[s]; }).filter(Boolean)
      };
    }
    var tokens = tokenize(q);
    if (!tokens.length) return { label: 'No matches', items: [] };
    var scored = [];
    for (var i = 0; i < data.tools.length; i++) {
      var t = data.tools[i];
      var s = scoreTool(t, tokens, q);
      if (s > 0) scored.push([s, t]);
    }
    scored.sort(function (a, b) { return b[0] - a[0] || a[1].name.localeCompare(b[1].name); });
    var items = scored.slice(0, limit || 9).map(function (x) { return x[1]; });
    return { label: scored.length + (scored.length === 1 ? ' tool' : ' tools') + ' for “' + q + '”', items: items, total: scored.length };
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function resultRow(tool, i, prefix, active) {
    var id = prefix + '-opt-' + i;
    return '<a class="k-result' + (active ? ' is-active' : '') + '" id="' + id + '" role="option" aria-selected="' + (active ? 'true' : 'false') + '" tabindex="-1" data-href="/tools/' + escapeHtml(tool.slug) + '/" data-index="' + i + '">' +
      '<span class="k-result__code" aria-hidden="true">' + tool.code + '</span>' +
      '<span class="k-result__body"><span class="k-result__title"><strong>' + escapeHtml(tool.name) + '</strong><em>' + escapeHtml(tool.catName) + '</em></span>' +
      '<span class="k-result__desc">' + escapeHtml(tool.desc) + '</span></span>' +
      '<span class="k-result__go" aria-hidden="true">' + ARROW + '</span>' +
      '</a>';
  }

  function Controller(opts) {
    this.root = opts.root;
    this.input = opts.input;
    this.panel = opts.panel;
    this.list = opts.list;
    this.label = opts.label;
    this.empty = opts.empty;
    this.prefix = opts.prefix;
    this.limit = opts.limit || 9;
    this.embedded = !!opts.embedded;
    this.onNavigate = opts.onNavigate || null;
    this.onRequestClose = opts.onRequestClose || null;
    this.active = -1;
    this.items = [];
    this.lastQuery = null;
    this.render('');
    this.bind();
  }

  Controller.prototype.ownsFocus = function () {
    if (this.embedded) return true;
    var a = document.activeElement;
    return !!(a && (a === this.input || (this.root && this.root.contains(a))));
  };

  Controller.prototype.isOpen = function () {
    return !this.panel.hidden;
  };

  Controller.prototype.render = function (query) {
    if (this.lastQuery === query) return;
    this.lastQuery = query;
    var res = search(query, this.limit);
    this.items = res.items;
    if (this.label) this.label.textContent = res.label;
    if (!res.items.length) {
      this.active = -1;
      this.list.innerHTML = '<div class="k-result-empty">No tool matches “' + escapeHtml(query) + '”. Try a shorter phrase, or <a href="/tools/">browse all 551 tools</a>.</div>';
      this.input.setAttribute('aria-expanded', 'true');
      if (this.input.hasAttribute('aria-activedescendant')) this.input.removeAttribute('aria-activedescendant');
      return;
    }
    this.active = 0;
    this.list.innerHTML = res.items.map(function (t, i) { return resultRow(t, i, this.prefix, i === 0); }, this).join('');
    this.input.setAttribute('aria-expanded', 'true');
    if (res.items.length) this.input.setAttribute('aria-activedescendant', this.prefix + '-opt-0');
    this.list.scrollTop = 0;
    if (this.empty) this.empty.hidden = true;
  };

  Controller.prototype.setActive = function (i) {
    if (!this.items.length) return;
    var n = this.items.length;
    i = (i + n) % n;
    this.active = i;
    var rows = this.list.querySelectorAll('.k-result');
    for (var j = 0; j < rows.length; j++) {
      var on = j === i;
      rows[j].classList.toggle('is-active', on);
      rows[j].setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) {
        this.input.setAttribute('aria-activedescendant', rows[j].id);
        if (rows[j].scrollIntoView) rows[j].scrollIntoView({ block: 'nearest' });
      }
    }
  };

  Controller.prototype.open = function () {
    this.panel.hidden = false;
    if (this.empty) this.empty.hidden = true;
    var q = this.input.value.trim();
    this.lastQuery = null;
    this.render(q);
    this.input.setAttribute('aria-expanded', 'true');
  };

  Controller.prototype.close = function () {
    this.panel.hidden = true;
    this.input.setAttribute('aria-expanded', 'false');
    this.input.removeAttribute('aria-activedescendant');
  };

  Controller.prototype.go = function (href) {
    if (this.onNavigate) { this.onNavigate(href); return; }
    window.location.assign(href);
  };

  Controller.prototype.pick = function (i) {
    var t = this.items[i];
    if (!t) return;
    this.close();
    this.go('/tools/' + t.slug + '/');
  };

  Controller.prototype.bind = function () {
    var self = this;
    this.input.addEventListener('focus', function () {
      if (self.embedded) self.open();
    });
    this.input.addEventListener('input', function () {
      self.open();
    });
    this.input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!self.isOpen()) self.open();
        self.setActive(self.active + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        self.setActive(self.active - 1);
      } else if (e.key === 'Enter') {
        if (self.isOpen() && self.active >= 0) { e.preventDefault(); self.pick(self.active); }
      } else if (e.key === 'Escape') {
        if (self.isOpen()) { e.preventDefault(); self.close(); }
        if (self.onRequestClose) self.onRequestClose();
        else if (self.embedded) self.input.blur();
      }
    });
    this.list.addEventListener('mousemove', function (e) {
      var row = e.target && e.target.closest ? e.target.closest('.k-result') : null;
      if (!row) return;
      var idx = Number(row.getAttribute('data-index'));
      if (idx !== self.active) self.setActive(idx);
    });
    this.list.addEventListener('mousedown', function (e) { e.preventDefault(); });
    this.list.addEventListener('click', function (e) {
      var row = e.target && e.target.closest ? e.target.closest('.k-result') : null;
      if (!row) return;
      e.preventDefault();
      self.close();
      self.go(row.getAttribute('data-href'));
    });
    if (this.embedded) {
      document.addEventListener('pointerdown', function (e) {
        if (!self.root.contains(e.target)) self.close();
      });
      window.addEventListener('keydown', function (e) {
        if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          self.input.focus();
          self.input.select();
          self.open();
        }
      });
    }
  };

  /* ---------- Landing-page inline search ---------- */
  function mountInline(root) {
    if (!root) return null;
    var input = root.querySelector('[data-search-input]');
    var panel = root.querySelector('[data-search-panel]');
    var list = root.querySelector('[data-search-list]');
    var label = root.querySelector('[data-search-label]');
    var empty = root.querySelector('[data-search-empty]');
    var ctrl = new Controller({
      root: root, input: input, panel: panel, list: list, label: label, empty: empty,
      prefix: 'k-inline', limit: 9, embedded: true
    });
    root.classList.add('is-ready');
    return ctrl;
  }

  /* ---------- Modal palette for the mirrored app shell ---------- */
  var palette = null;
  function buildPalette() {
    if (palette) return palette;
    var wrap = document.createElement('div');
    wrap.className = 'kt-palette';
    wrap.hidden = true;
    wrap.innerHTML =
      '<div class="kt-palette__backdrop" data-palette-close></div>' +
      '<div class="kt-palette__dialog" role="dialog" aria-modal="true" aria-label="Search all tools">' +
        '<div class="kt-palette__top">' + SEARCH +
          '<input type="text" placeholder="Search 551 tools…" aria-label="Search all tools" role="combobox" aria-expanded="false" aria-controls="k-palette-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" data-palette-input>' +
          '<kbd>Esc</kbd>' +
        '</div>' +
        '<div class="kt-palette__meta"><span data-palette-label>Popular right now</span><span>551 tools · on-device</span></div>' +
        '<div class="kt-palette__list" id="k-palette-list" role="listbox" aria-label="Tools" data-palette-list></div>' +
        '<div class="kt-palette__empty" data-palette-empty hidden></div>' +
        '<div class="kt-palette__foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span><span class="kt-palette__foot-right">Nothing leaves your device</span></div>' +
      '</div>';
    document.body.appendChild(wrap);
    var input = wrap.querySelector('[data-palette-input]');
    var list = wrap.querySelector('[data-palette-list]');
    var label = wrap.querySelector('[data-palette-label]');
    var empty = wrap.querySelector('[data-palette-empty]');
    var ctrl = new Controller({
      root: wrap, input: input, panel: list, list: list, label: label, empty: empty,
      prefix: 'k-pal', limit: 9, embedded: false
    });
    // In the palette the results list is always visible while the modal is open.
    var openState = false;
    palette = {
      root: wrap, input: input, ctrl: ctrl,
      open: function (initial) {
        openState = true;
        wrap.hidden = false;
        input.value = initial || '';
        ctrl.lastQuery = null;
        ctrl.render(input.value.trim());
        ctrl.list.scrollTop = 0;
        requestAnimationFrame(function () { input.focus(); input.select(); });
        document.documentElement.classList.add('kt-palette-open');
      },
      close: function () {
        if (!openState) return;
        openState = false;
        wrap.hidden = true;
        document.documentElement.classList.remove('kt-palette-open');
        if (wrap._returnFocus && wrap._returnFocus.focus) wrap._returnFocus.focus();
      }
    };
    // Make list visible immediately for the modal controller.
    list.hidden = false;
    // Patch open/close semantics: the controller's panel is the results list, so
    // move Escape and empty-state behavior to the wrapper.
    wrap.addEventListener('mousedown', function (e) {
      if (e.target === wrap || e.target.hasAttribute('data-palette-close')) palette.close();
    });
    wrap.addEventListener('keydown', function (e) {
      if (e.key === 'Tab') { e.preventDefault(); input.focus(); }
      if (e.key === 'Escape') { e.preventDefault(); palette.close(); }
    });
    input.addEventListener('input', function () {
      ctrl.lastQuery = null;
      ctrl.render(input.value.trim());
      ctrl.list.scrollTop = 0;
    });
    // Keyboard handling (arrows, Enter, Escape) lives in Controller.bind.
    // Keep labels/empty state working even though `open()` is managed here.
    ctrl.isOpen = function () { return true; };
    ctrl.open = function () {};
    ctrl.close = function () {};
    ctrl.onRequestClose = function () { palette.close(); };
    wrap._openState = function () { return openState; };
    return palette;
  }

  function openPalette(initial) {
    var p = buildPalette();
    p.root._returnFocus = document.activeElement;
    p.open(initial || '');
  }

  function closePalette() {
    if (palette) palette.close();
  }

  window.KitoraUI = {
    mountInline: mountInline,
    openPalette: openPalette,
    closePalette: closePalette,
    search: search,
    getIndex: getIndex
  };
})();
