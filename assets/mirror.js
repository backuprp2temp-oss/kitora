/* Kitora app shell — replaces the mirrored sidebar with a top navigation bar
   and a command palette. Runs on top of the untouched mirrored HTML. */
(function () {
  'use strict';

  var MARK = '<svg class="kt-brand__mark" viewBox="0 0 32 32" aria-hidden="true"><rect class="kt-mark-tile" x="1" y="1" width="30" height="30" rx="8"/><path class="kt-mark-k" d="M10.5 8.5v15M21.5 8.5 11.4 16l10.1 7.5"/><circle class="kt-mark-dot" cx="23.7" cy="22.9" r="2.3"/></svg>';
  var chev = '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>';
  var searchIcon = '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="9" r="5.5"/><path d="m13.2 13.2 3.3 3.3"/></svg>';
  var menuIcon = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 6h14M3 10h14M3 14h14"/></svg>';
  var CATS = [
    ['images', 'Images'], ['pdf', 'PDF'], ['data', 'Data'], ['developer', 'Developer'],
    ['text', 'Text'], ['design', 'Design'], ['files', 'Files'], ['utilities', 'Utilities'],
    ['business', 'Business'], ['social', 'Social'], ['security', 'Security'], ['media', 'Media']
  ];
  var CAT_SLUGS = CATS.map(function (c) { return c[0]; });

  var topbar = null;
  var lastPath = null;
  var syncTimer = null;

  function categoryPanel() {
    var idx = window.KITORA_INDEX;
    var counts = {};
    if (idx && idx.categories) idx.categories.forEach(function (c) { counts[c.slug] = c.count; });
    return CATS.map(function (c, i) {
      return '<a href="/' + c[0] + '/" data-kt-reload data-cat="' + c[0] + '">' +
        '<span class="kt-menu__num">' + String(i + 1).padStart(2, '0') + '</span>' +
        '<span class="kt-menu__name">' + c[1] + '</span>' +
        '<span class="kt-menu__count">' + (counts[c[0]] || '') + '</span></a>';
    }).join('');
  }

  function mobilePanel() {
    return '<nav class="kt-mobile__links" aria-label="Mobile">' +
      '<a href="/tools/" data-kt-reload>Library</a>' +
      '<a href="/about/" data-kt-reload>About</a>' +
      '<a href="/blog/" data-kt-reload>Blog</a>' +
      '<a href="/privacy/" data-kt-reload>Privacy</a>' +
      '</nav>' +
      '<p class="kt-mobile__label">Categories</p>' +
      '<div class="kt-mobile__cats">' + CATS.map(function (c) {
        return '<a href="/' + c[0] + '/" data-kt-reload data-cat="' + c[0] + '">' + c[1] + '</a>';
      }).join('') + '</div>';
  }

  function buildTopbar() {
    if (topbar) return topbar;
    var el = document.createElement('header');
    el.className = 'kt-top';
    el.setAttribute('data-kt-top', '');
    el.innerHTML =
      '<div class="kt-top__inner">' +
        '<a class="kt-brand" href="/" data-kt-reload aria-label="Kitora home">' + MARK + '<span class="kt-brand__name">Kitora</span></a>' +
        '<nav class="kt-top__nav" aria-label="Primary">' +
          '<a href="/tools/" data-kt-reload data-nav="library">Library</a>' +
          '<div class="kt-menu">' +
            '<button type="button" class="kt-menu__btn" aria-expanded="false" aria-controls="kt-cat-menu" data-menu-btn>Categories ' + chev + '</button>' +
            '<div class="kt-menu__panel" id="kt-cat-menu" hidden>' +
              '<div class="kt-menu__head"><span>Browse by category</span><a href="/tools/" data-kt-reload>All 551 tools →</a></div>' +
              '<div class="kt-menu__grid">' + categoryPanel() + '</div>' +
            '</div>' +
          '</div>' +
          '<a href="/about/" data-kt-reload data-nav="about">About</a>' +
          '<a href="/blog/" data-kt-reload data-nav="blog">Blog</a>' +
          '<a href="/privacy/" data-kt-reload data-nav="privacy">Privacy</a>' +
        '</nav>' +
        '<div class="kt-top__right">' +
          '<button type="button" class="kt-searchbtn" data-kt-search aria-label="Search all tools">' + searchIcon + '<span class="kt-searchbtn__text">Search 551 tools</span><kbd>⌘K</kbd></button>' +
          '<button type="button" class="kt-burger" aria-label="Open menu" aria-expanded="false" aria-controls="kt-mobile" data-burger>' + menuIcon + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="kt-mobile" id="kt-mobile" hidden>' + mobilePanel() + '</div>';
    document.body.appendChild(el);
    topbar = el;
    bindTopbar(el);
    return el;
  }

  function bindTopbar(el) {
    var menuBtn = el.querySelector('[data-menu-btn]');
    var menuPanel = el.querySelector('.kt-menu__panel');
    var burger = el.querySelector('[data-burger]');
    var mobile = el.querySelector('.kt-mobile');
    function closeMenu() {
      if (!menuPanel || menuPanel.hidden) return;
      menuPanel.hidden = true;
      menuBtn.setAttribute('aria-expanded', 'false');
      el.classList.remove('is-menu-open');
    }
    function closeMobile() {
      if (!mobile || mobile.hidden) return;
      mobile.hidden = true;
      burger.setAttribute('aria-expanded', 'false');
    }
    if (menuBtn) {
      menuBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = menuPanel.hidden;
        menuPanel.hidden = !open;
        menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        el.classList.toggle('is-menu-open', open);
      });
    }
    if (burger) {
      burger.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = mobile.hidden;
        mobile.hidden = !open;
        burger.setAttribute('aria-expanded', open ? 'true' : 'false');
        burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      });
    }
    document.addEventListener('click', function (e) {
      if (topbar && !topbar.contains(e.target)) { closeMenu(); closeMobile(); }
    });
    el.addEventListener('click', function (e) {
      var search = e.target.closest('[data-kt-search]');
      if (search) {
        e.preventDefault();
        closeMenu(); closeMobile();
        if (window.KitoraUI) window.KitoraUI.openPalette('');
        return;
      }
      var reload = e.target.closest('a[data-kt-reload]');
      if (reload) {
        e.preventDefault();
        closeMenu(); closeMobile();
        var href = reload.getAttribute('href');
        if (href) window.location.assign(href);
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 880) closeMobile();
    });
  }

  function pageType(pathname) {
    if (pathname.indexOf('/tools/') === 0) {
      if (pathname === '/tools/' || pathname === '/tools') return 'catalogue';
      return document.querySelector('.anim-workspace') ? 'tool' : 'editorial';
    }
    var slug = pathname.replace(/^\/|\/$/g, '');
    if (CAT_SLUGS.indexOf(slug) !== -1) return 'category';
    if (/^\/(about|contact|privacy|terms|blog)(\/|$)/.test(pathname)) return 'editorial';
    if (/^\/(favorites|recent|settings)(\/|$)/.test(pathname)) return 'app';
    return 'other';
  }

  function setCurrent(el, selector, isCurrent, attr) {
    var nodes = el.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i++) {
      if (isCurrent) nodes[i].setAttribute(attr || 'aria-current', 'true');
      else nodes[i].removeAttribute(attr || 'aria-current');
    }
  }

  function setText(el, text) {
    if (el && el.textContent !== text) el.textContent = text;
  }
  function hideOnce(el) {
    if (el && el.getAttribute('data-kt-hidden') !== '1') {
      el.setAttribute('data-kt-hidden', '1');
      el.style.display = 'none';
    }
  }

  function tuneAbout(root) {
    setText(root.querySelector(':scope > header.mb-10 p'), 'Kitora is a free library of 551 tools for PDFs, images, video, audio, data, code and text. Every tool runs inside your browser, so your files are never uploaded.');
    var main = root.querySelector(':scope > div.grid > div');
    if (main) {
      var secs = main.querySelectorAll(':scope > section');
      if (secs[0]) {
        setText(secs[0].querySelector('h2'), 'What Kitora is');
        setText(secs[0].querySelector('p'), 'Kitora is an independent library of 551 browser tools for the small file jobs people do every day \u2014 merging a PDF, compressing a photo, formatting JSON. One place, free, with no sign-up and no upload.');
      }
      if (secs[1]) hideOnce(secs[1]);
      if (secs[2]) {
        var ps = secs[2].querySelectorAll(':scope > p');
        setText(ps[1], 'Kitora does not upload or keep your files. The site records anonymous, cookie-free page counts only; it never sees file names, file contents or what you type. The Privacy page explains exactly what is and is not kept.');
      }
      if (secs[3]) {
        var p3 = secs[3].querySelector('p');
        if (p3) {
          if (p3.style.display === 'none') p3.style.display = '';
          if (p3.getAttribute('data-kt-hidden')) p3.removeAttribute('data-kt-hidden');
          setText(p3, 'There is no paid plan, account or watermark, and no daily limit. Every one of the 551 tools is free to use, and every one runs on your device.');
        }
      }
      if (secs[6]) hideOnce(secs[6]);
    }
    var aside = root.querySelector(':scope > div.grid > aside');
    if (aside) {
      var stray = aside.querySelectorAll(':scope > p, :scope > div:not(.card)');
      for (var i = 0; i < stray.length; i++) hideOnce(stray[i]);
      var rows = aside.querySelectorAll('dl > div');
      for (var j = 0; j < rows.length; j++) {
        var dt = rows[j].querySelector('dt');
        var label = dt ? dt.textContent.trim().toUpperCase() : '';
        if (label !== 'WHAT IT IS' && label !== 'PRICE' && label !== 'WHERE FILES GO') hideOnce(rows[j]);
      }
    }
  }

  function tunePrivacy() {
    var art = document.querySelector('main .h-full.overflow-y-auto > article.mx-auto');
    if (!art) return;
    var note = art.querySelector(':scope > header.card .local-note');
    if (note) hideOnce(note);
    var mark = art.querySelector(':scope > header.card h1 .mark');
    if (mark && mark.getAttribute('data-kt-tint') !== '1') {
      mark.setAttribute('data-kt-tint', '1');
      mark.style.setProperty('color', '#ff7a50', 'important');
      mark.style.setProperty('-webkit-text-fill-color', '#ff7a50', 'important');
    }
    var secs = art.querySelectorAll(':scope > section.grid');
    for (var i = 0; i < secs.length; i++) {
      var h = secs[i].querySelector('h2');
      var title = h ? h.textContent.trim().toLowerCase() : '';
      if (title === 'support') { hideOnce(secs[i]); continue; }
      if (title === 'visit counts') {
        var vps = secs[i].querySelectorAll(':scope > div > p');
        setText(vps[0], 'To know how many people use Kitora, the site counts page visits with a self-hosted, open-source Umami analytics server. It records the page address, the referring site, your country, browser and device type, without cookies and without storing your IP address.');
        if (vps[1]) hideOnce(vps[1]);
      }
      if (title === 'questions') {
        var body = secs[i].querySelector(':scope > div');
        if (body && body.getAttribute('data-kt-fixed') !== '1') {
          body.setAttribute('data-kt-fixed', '1');
          body.style.display = 'block';
          body.innerHTML = 'Questions about privacy or how a tool handles your files? The notes on the <a href="/contact/">contact page</a> and the <a href="/about/">about page</a> explain how everything fits together.';
        }
      }
    }
  }

  function tuneContact(root) {
    setText(root.querySelector(':scope > header p'), 'Kitora is an independent, local-first library. Everything is self-serve: the library, the privacy notes and the about page cover how it works.');
    var pills = root.querySelector(':scope > div.flex.flex-wrap.gap-4');
    if (pills) hideOnce(pills);
    var cards = root.querySelector(':scope > div.mt-10.grid');
    if (cards) hideOnce(cards);
    var line = root.querySelector(':scope > p.mt-10');
    if (line) hideOnce(line);
    if (!root.querySelector('[data-kt-contact-extra]')) {
      var extra = document.createElement('div');
      extra.className = 'kt-contact-extra';
      extra.setAttribute('data-kt-contact-extra', '');
      extra.innerHTML =
        '<a href="/tools/"><span>01</span><span><strong>Browse the library</strong><em>551 tools, all free, all on-device</em></span><i aria-hidden="true">\u2192</i></a>' +
        '<a href="/privacy/"><span>02</span><span><strong>Read the privacy notes</strong><em>What stays on your device, and what is counted</em></span><i aria-hidden="true">\u2192</i></a>' +
        '<a href="/about/"><span>03</span><span><strong>About Kitora</strong><em>What the project is and how it works</em></span><i aria-hidden="true">\u2192</i></a>';
      root.appendChild(extra);
    }
  }

  function tuneSettings(root) {
    var rows = root.querySelectorAll(':scope > div.grid');
    for (var i = 0; i < rows.length; i++) {
      var h = rows[i].querySelector('h2');
      var title = h ? h.textContent.trim().toLowerCase() : '';
      if (title === 'theme' || title === 'sidebar' || title.indexOf('support') === 0) { hideOnce(rows[i]); continue; }
      if (title === 'recent files') {
        var desc = h ? h.nextElementSibling : null;
        setText(desc, 'Remember the names, sizes and small thumbnails of files you open so they appear in Recent.');
      }
      if (title === 'recently used tools') {
        var desc2 = h ? h.nextElementSibling : null;
        setText(desc2, 'The list of tools you opened, used to order Recent and suggestions.');
      }
    }
  }

  function tuneBlogPost() {
    var art = document.querySelector('main .h-full.overflow-y-auto article');
    if (!art) return;
    var label = art.querySelector('.label');
    if (label && /by\s+kitora\s*team/i.test(label.textContent)) {
      setText(label, label.textContent.replace(/\s*[·|]\s*by\s+kitora\s*team\s*/i, '').trim());
    }
    var isOfficial = location.pathname.indexOf('/blog/official-kitora-site') === 0;
    if (isOfficial) {
      var h1 = document.querySelector('main .h-full.overflow-y-auto header h1 span');
      setText(h1, 'Which Kitora Is the Real One? This One.');
      var lead = document.querySelector('main .h-full.overflow-y-auto header p');
      setText(lead, 'This is the local, offline edition of Kitora: 551 tools that run in the tab. How to check that a tool really works on your device.');

      var secs = art.querySelectorAll(':scope > section');
      if (secs[0]) {
        secs[0].innerHTML =
          '<p>Kitora is a free library of 551 browser tools for PDFs, images, data, text and code. Every tool runs inside the browser tab, so the file you open is read from your disk, changed on your device and saved back to it.</p>' +
          '<p>This copy is served at ' + location.origin + '. It needs no account, has no paid plan and keeps working without a connection.</p>';
      }
      if (secs[1]) {
        secs[1].innerHTML =
          '<h2 class="text-[26px] font-extrabold tracking-[-0.02em]">How to check a tool works on your device</h2>' +
          '<ul class="flex list-disc flex-col gap-2 ps-6">' +
          '<li>The address bar shows <strong>' + location.host + '</strong>, the copy you are using right now.</li>' +
          '<li>Every tool is free, with no sign-up, no watermark and no daily limit.</li>' +
          '<li>Open your browser\u2019s developer tools, choose the Network tab, run a tool, and watch that no request carries your file.</li>' +
          '<li>The <a href="/about/">About</a> and <a href="/privacy/">Privacy</a> pages explain what is processed and what is stored in the browser.</li>' +
          '</ul>';
      }
      if (secs[2]) {
        secs[2].innerHTML =
          '<h2 class="text-[26px] font-extrabold tracking-[-0.02em]">Why it matters</h2>' +
          '<p>A file stays private when it never leaves your device. Kitora\u2019s tools are built that way: the work happens in the tab, not on a server.</p>';
      }
      if (secs[3]) {
        secs[3].innerHTML =
          '<h2 class="text-[26px] font-extrabold tracking-[-0.02em]">Checking a copy</h2>' +
          '<p>If another site uses the Kitora name, look at where the work happens. A site that asks you to upload a file, create an account or wait behind a limit is not this library.</p>';
      }
    }
    var nodes = art.querySelectorAll('p, li');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var t = el.textContent;
      if (t.indexOf('@kitora_hq') !== -1) {
        setText(el, 'The About page explains how Kitora works, what it costs and where your files go.');
        continue;
      }
      if (t.indexOf('540+') !== -1) setText(el, t.replace('540+', '551'));
    }
  }

  function tuneBlogListing() {
    var a = document.querySelector('main a[href*="official-kitora"]');
    if (!a) return;
    var spans = a.querySelectorAll('span');
    setText(spans[0], 'Which Kitora Is the Real One? This One.');
    setText(spans[1], 'This is the local, offline edition of Kitora: 551 tools that run in the tab, with no upload, account or limit.');
  }

  function tidyText(root) {
    if (!root) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        if (p.closest('pre, code, textarea, input, script, style, [contenteditable="true"], .cm-editor, .monaco-editor')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var n;
    while ((n = walker.nextNode())) {
      var t = n.nodeValue;
      var next = t
        .replace(/\u00a0/g, ' ')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/ +([.,:;!?])/g, '$1');
      if (next !== t) n.nodeValue = next;
    }
  }

  function tuneCopy() {
    var page = document.documentElement.getAttribute('data-kt-page');
    var path = location.pathname;
    var root = document.querySelector('main .h-full.overflow-y-auto > div.mx-auto');
    if (root) {
      var head = root.querySelector(':scope > header.mb-10 p');
      if (head && page === 'catalogue') {
        setText(head, 'Every one of the 551 tools runs in your browser, with no upload, account or daily limit. Start with a category below, or press \u2318K to search.');
      }
      if (path.indexOf('/about') === 0) tuneAbout(root);
      else if (path.indexOf('/contact') === 0) tuneContact(root);
      else if (path.indexOf('/settings') === 0) tuneSettings(root);
    }
    if (path.indexOf('/privacy') === 0) tunePrivacy();
    if (path.indexOf('/blog/') === 0) tuneBlogPost();
    if (path === '/blog/' || path === '/blog') tuneBlogListing();
    if (path.indexOf('/favorites') === 0) {
      var favText = document.createTreeWalker(document.querySelector('main') || document.body, NodeFilter.SHOW_TEXT);
      var fn;
      while ((fn = favText.nextNode())) {
        if (fn.nodeValue.indexOf('\u2606') !== -1) fn.nodeValue = fn.nodeValue.replace('\u2606', 'star');
      }
    }
    tidyText(document.querySelector('main') || document.body);
  }

  function syncActive() {
    if (!topbar) return;
    var path = window.location.pathname;
    var slug = path.replace(/^\/|\/$/g, '');
    var isCat = CAT_SLUGS.indexOf(slug) !== -1;
    setCurrent(topbar, '[data-nav="library"]', path.indexOf('/tools/') === 0);
    setCurrent(topbar, '[data-nav="about"]', path.indexOf('/about') === 0);
    setCurrent(topbar, '[data-nav="blog"]', path.indexOf('/blog') === 0);
    setCurrent(topbar, '[data-nav="privacy"]', path.indexOf('/privacy') === 0);
    setCurrent(topbar, '.kt-menu__panel a[data-cat]', false);
    if (isCat) {
      var catLinks = topbar.querySelectorAll('.kt-menu__panel a[data-cat="' + slug + '"]');
      for (var i = 0; i < catLinks.length; i++) catLinks[i].setAttribute('aria-current', 'true');
      var btn = topbar.querySelector('[data-menu-btn]');
      if (btn) btn.classList.toggle('is-current', true);
    } else {
      var b = topbar.querySelector('[data-menu-btn]');
      if (b) b.classList.remove('is-current');
    }
    setCurrent(topbar, '.kt-mobile__links a[href="/tools/"]', path.indexOf('/tools/') === 0);
    setCurrent(topbar, '.kt-mobile__links a[href="/about/"]', path.indexOf('/about') === 0);
    setCurrent(topbar, '.kt-mobile__links a[href="/privacy/"]', path.indexOf('/privacy') === 0);
    setCurrent(topbar, '.kt-mobile__links a[href="/blog/"]', path.indexOf('/blog') === 0);
    var mcats = topbar.querySelectorAll('.kt-mobile__cats a[data-cat]');
    for (var m = 0; m < mcats.length; m++) {
      if (isCat && mcats[m].getAttribute('data-cat') === slug) mcats[m].setAttribute('aria-current', 'true');
      else mcats[m].removeAttribute('aria-current');
    }
    document.documentElement.setAttribute('data-kt-route', slug);
    var doc = pageType(path);
    document.documentElement.setAttribute('data-kt-page', doc);
  }

  function sync() {
    if (!topbar || !document.body.contains(topbar)) {
      topbar = null;
      buildTopbar();
    }
    var path = window.location.pathname;
    syncActive();
    tuneCopy();
    if (path !== lastPath) {
      lastPath = path;
      // Close transient menus on route changes.
      var panel = topbar.querySelector('.kt-menu__panel');
      var btn = topbar.querySelector('[data-menu-btn]');
      if (panel) panel.hidden = true;
      if (btn) btn.setAttribute('aria-expanded', 'false');
      var mobile = topbar.querySelector('.kt-mobile');
      var burger = topbar.querySelector('[data-burger]');
      if (mobile) mobile.hidden = true;
      if (burger) burger.setAttribute('aria-expanded', 'false');
    }
  }

  function scheduleSync() {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(sync, 60);
  }

  function bindGlobal() {
    window.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        e.stopImmediatePropagation();
        var panel = topbar && topbar.querySelector('.kt-menu__panel');
        if (panel) panel.hidden = true;
        if (window.KitoraUI) window.KitoraUI.openPalette('');
        // The mirrored app also listens for Cmd+K; close its dialog if it opened.
        setTimeout(function () {
          var own = document.querySelector('.kt-palette');
          var foreign = document.querySelectorAll('dialog[aria-label="Search tools"][open]');
          if (own && !own.hidden) {
            for (var i = 0; i < foreign.length; i++) {
              try { foreign[i].close(); } catch (err) { foreign[i].removeAttribute('open'); }
            }
          }
        }, 0);
      }
    }, true);
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && topbar) {
        var panel = topbar.querySelector('.kt-menu__panel');
        if (panel && !panel.hidden) {
          panel.hidden = true;
          var btn = topbar.querySelector('[data-menu-btn]');
          if (btn) { btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
        }
        var mobile = topbar.querySelector('.kt-mobile');
        if (mobile && !mobile.hidden) {
          mobile.hidden = true;
          var burger = topbar.querySelector('[data-burger]');
          if (burger) { burger.setAttribute('aria-expanded', 'false'); burger.focus(); }
        }
      }
    });
    window.addEventListener('popstate', scheduleSync);
    document.addEventListener('click', function (e) {
      // The mirrored journal listing links to a mangled slug for one post.
      var odd = e.target.closest ? e.target.closest('a[href*="/blog/official-kitora"]') : null;
      if (odd) {
        var raw = odd.getAttribute('href') || '';
        var plain = raw;
        try { plain = decodeURIComponent(raw); } catch (err) { /* keep raw */ }
        if (/^\/blog\/official-kitora\s/.test(plain)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          window.location.assign('/blog/official-kitora-site/');
          return;
        }
      }
      var a = e.target.closest ? e.target.closest('main a[href^="/"]') : null;
      if (a) setTimeout(scheduleSync, 300);
    }, true);
  }

  // A few captured pages have server text that differs slightly from what
  // their React client bundle renders (rebrand spacing and one missing
  // punctuation mark), which logs a hydration mismatch before mirror.js can
  // style the page. Align those text nodes while the deferred script runs,
  // before hydration reads the DOM. Keep this limited to the affected routes
  // so pages whose client bundle intentionally keeps its spacing are untouched.
  function fixPrehydrationCopy() {
    var path = location.pathname;
    var replacers = [];
    if (path.indexOf('/privacy') === 0) {
      replacers.push(function (t) {
        return t
          .replace(/use Kitora\s+,/g, 'use Kitora,')
          .replace(/^Kitora\s+is free, with no third-party tracking/, 'Kitora is free, with no third-party tracking');
      });
    } else if (path.indexOf('/settings') === 0) {
      replacers.push(function (t) {
        if (/^\s*Support Kitora\s*$/.test(t)) return 'Support Kitora!';
        return t.replace(/^Kitora\s+is free, with no accounts/, 'Kitora is free, with no accounts');
      });
    } else if (path.indexOf('/tools/pdf-watermark-remover') === 0) {
      replacers.push(function (t, el) {
        if (!el || el.tagName !== 'P' || el.className.indexOf('min-w-0') === -1) return t;
        return t.replace(/Kitora\s+’s Add Watermark/g, 'Kitora’s Add Watermark');
      });
    }
    if (!replacers.length) return;
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var n;
    while ((n = walker.nextNode())) {
      var p = n.parentElement;
      if (!p || p.closest('script, style, textarea, option')) continue;
      var t = n.nodeValue;
      var next = t;
      for (var i = 0; i < replacers.length; i++) next = replacers[i](next, p);
      if (next !== t) n.nodeValue = next;
    }
  }
  fixPrehydrationCopy();

  // Next.js loads its hydration chunks asynchronously, so window load can fire
  // before React has attached to the server-rendered DOM. Editing text nodes
  // before that completes triggers a hydration mismatch, so wait until every
  // element inside the mirrored <main> has a React fiber/props marker, with a
  // timeout fallback for pages where hydration is unavailable.
  function hydrated() {
    var main = document.querySelector('main');
    if (!main) return false;
    var els = main.querySelectorAll('*');
    if (!els.length) return true;
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK') continue;
      var ok = false;
      var keys = Object.keys(el);
      for (var k = 0; k < keys.length; k++) {
        if (keys[k].indexOf('__reactFiber$') === 0 || keys[k].indexOf('__reactProps$') === 0) { ok = true; break; }
      }
      if (!ok) return false;
    }
    return true;
  }

  function boot() {
    // Wait for hydration to finish so the topbar lives outside React's work.
    var start = function () {
      buildTopbar();
      sync();
      bindGlobal();
      var main = document.querySelector('main');
      if (main && window.MutationObserver) {
        var mo = new MutationObserver(function () {
          scheduleSync();
          // Keep the topbar reachable if React ever rewrites body children.
          if (topbar && !document.body.contains(topbar)) { topbar = null; buildTopbar(); sync(); }
        });
        mo.observe(document.body, { childList: true, subtree: true });
      }
    };
    var waitForHydration = function () {
      var deadline = Date.now() + 5000;
      (function poll() {
        if (hydrated() || Date.now() >= deadline) {
          requestAnimationFrame(function () { setTimeout(start, 0); });
        } else {
          setTimeout(poll, 50);
        }
      })();
    };
    if (document.readyState === 'complete') {
      waitForHydration();
    } else {
      window.addEventListener('load', waitForHydration);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
