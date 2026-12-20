/* GASBOLA — Premium Flow v1 (peningkatan progresif, presentasi saja).
   - Tombol "Ke atas" setelah halaman cukup panjang.
   - Tombol "Bagian halaman" di ponsel/tablet untuk halaman panjang: lompat ke judul bagian
     tanpa scroll panjang.
   Tidak mengubah, memindahkan, atau membaca data DOM milik aplikasi selain judul <h2> yang
   terlihat. Elemen baru berada di luar #screen. Semua teks diisi dengan textContent. */
(function () {
  'use strict';
  if (window.GBPremiumFlow) return;
  window.GBPremiumFlow = { version: 1 };

  var SVGNS = 'http://www.w3.org/2000/svg';
  var screenEl, navEl, dialogEl, dock, topBtn, secBtn, sheet, sheetList;
  var sections = [];
  var timer = 0;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function icon(path) {
    var s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '2');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(SVGNS, 'path');
    p.setAttribute('d', path);
    s.appendChild(p);
    return s;
  }

  function button(label, path) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'gb-pf-btn';
    b.setAttribute('aria-label', label);
    b.title = label;
    b.appendChild(icon(path));
    return b;
  }

  function build() {
    dock = document.createElement('div');
    dock.className = 'gb-pf-dock';
    dock.hidden = true;

    sheet = document.createElement('div');
    sheet.className = 'gb-pf-sheet';
    sheet.id = 'gbPfSheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', 'Bagian halaman');
    sheet.hidden = true;
    var title = document.createElement('strong');
    title.textContent = 'Bagian halaman';
    sheetList = document.createElement('div');
    sheet.append(title, sheetList);

    secBtn = button('Bagian halaman', 'M4 6h16M4 12h10M4 18h14');
    secBtn.setAttribute('aria-haspopup', 'dialog');
    secBtn.setAttribute('aria-expanded', 'false');
    secBtn.setAttribute('aria-controls', 'gbPfSheet');
    secBtn.hidden = true;

    topBtn = button('Kembali ke atas', 'M12 19V5m-6 6 6-6 6 6');
    topBtn.hidden = true;

    dock.append(sheet, secBtn, topBtn);
    document.body.appendChild(dock);

    topBtn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    });
    secBtn.addEventListener('click', function () {
      if (sheet.hidden) openSheet(); else closeSheet(true);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !sheet.hidden) closeSheet(true);
    });
    document.addEventListener('pointerdown', function (e) {
      if (!sheet.hidden && !dock.contains(e.target)) closeSheet(false);
    });
  }

  function openSheet() {
    refreshSections();
    if (!sections.length) return;
    sheet.hidden = false;
    secBtn.setAttribute('aria-expanded', 'true');
    var first = sheetList.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }

  function closeSheet(restoreFocus) {
    sheet.hidden = true;
    secBtn.setAttribute('aria-expanded', 'false');
    if (restoreFocus) secBtn.focus({ preventScroll: true });
  }

  function visible(el) {
    if (!el.getClientRects().length) return false;
    var r = el.getBoundingClientRect();
    if (r.height < 8 || r.width < 8) return false; // judul tersembunyi secara visual (sr-only)
    var closed = el.closest('details:not([open])');
    if (closed && !el.closest('summary')) return false;
    return true;
  }

  function refreshSections() {
    sections = [];
    if (!screenEl) return;
    var seen = Object.create(null);
    var heads = screenEl.querySelectorAll('h2');
    for (var i = 0; i < heads.length; i++) {
      var h = heads[i];
      if (!visible(h)) continue;
      var label = (h.textContent || '').replace(/\s+/g, ' ').trim();
      if (!label || seen[label]) continue;
      seen[label] = true;
      sections.push({ label: label.length > 44 ? label.slice(0, 43) + '…' : label, el: h });
    }
    while (sheetList.firstChild) sheetList.removeChild(sheetList.firstChild);
    sections.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = s.label;
      b.addEventListener('click', function () {
        closeSheet(false);
        if (s.el.isConnected) s.el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      });
      sheetList.appendChild(b);
    });
  }

  function workspaceActive() {
    if (!navEl || navEl.hidden) return false;
    if (document.body.classList.contains('gb-account-loading')) return false;
    if (document.body.classList.contains('gb-setup-mode')) return false;
    if (dialogEl && dialogEl.open) return false; // jangan menutupi tombol simpan panel/dialog
    return true;
  }

  function update() {
    timer = 0;
    if (!dock) return;
    if (!workspaceActive()) {
      dock.hidden = true;
      if (!sheet.hidden) closeSheet(false);
      return;
    }
    var doc = document.documentElement;
    var viewport = window.innerHeight || doc.clientHeight;
    var long = doc.scrollHeight > viewport * 1.6;
    var scrolled = (window.scrollY || doc.scrollTop) > viewport * 0.6;
    topBtn.hidden = !scrolled;

    var compact = window.innerWidth < 1100;
    var wantSections = false;
    if (compact && long) {
      refreshSections();
      wantSections = sections.length >= 4;
    }
    secBtn.hidden = !wantSections;
    if (!wantSections && !sheet.hidden) closeSheet(false);
    dock.hidden = topBtn.hidden && secBtn.hidden;
  }

  function schedule() {
    if (timer) return;
    timer = window.setTimeout(update, 160);
  }

  function init() {
    screenEl = document.getElementById('screen');
    navEl = document.getElementById('nav');
    dialogEl = document.getElementById('dialog');
    if (!screenEl || !navEl) return; // halaman tanpa ruang kerja (mis. login)
    build();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    window.addEventListener('hashchange', schedule);
    try {
      var mo = new MutationObserver(schedule);
      mo.observe(screenEl, { childList: true });
      mo.observe(navEl, { attributes: true, attributeFilter: ['hidden'] });
      mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      if (dialogEl) {
        mo.observe(dialogEl, { attributes: true, attributeFilter: ['open'] });
        dialogEl.addEventListener('close', schedule);
      }
    } catch (e) { /* peningkatan opsional */ }
    schedule();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
