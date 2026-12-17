/* Kitora landing page — navigation, live search and small interactions. */
(function () {
  'use strict';

  var nav = document.getElementById('nav');
  var toggle = document.getElementById('nav-toggle');
  var links = document.getElementById('nav-links');
  var searchRoot = document.querySelector('[data-search]');
  var ctrl = null;

  function closeNav() {
    if (!links || !toggle) return;
    links.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open menu');
  }

  if (toggle && links) {
    toggle.addEventListener('click', function () {
      var open = links.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    links.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') closeNav();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeNav();
    });
    document.addEventListener('click', function (e) {
      if (!nav.contains(e.target)) closeNav();
    });
  }

  function focusSearch() {
    if (!searchRoot) return;
    closeNav();
    searchRoot.scrollIntoView({ behavior: 'smooth', block: 'center' });
    var input = searchRoot.querySelector('[data-search-input]');
    if (input) {
      window.setTimeout(function () {
        input.focus({ preventScroll: true });
        input.select();
        if (ctrl && ctrl.open) ctrl.open();
      }, 160);
    }
  }

  var focusButtons = document.querySelectorAll('[data-focus-search]');
  for (var i = 0; i < focusButtons.length; i++) {
    focusButtons[i].addEventListener('click', focusSearch);
  }

  if (searchRoot && window.KitoraUI) {
    ctrl = window.KitoraUI.mountInline(searchRoot);
  }

  // Subtle nav state once the page moves away from the top.
  function onScroll() {
    if (!nav) return;
    nav.classList.toggle('is-stuck', window.scrollY > 8);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();
