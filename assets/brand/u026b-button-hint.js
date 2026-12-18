/**
 * [U-026-B] Tooltip + aria-label untuk tombol "Siapkan laga"
 *
 * Kenapa berkas terpisah, bukan mengedit pilot.js:
 *   pilot.js berukuran 663 KB dan diminifikasi. Berkas kecil ini hanya MENAMBAH
 *   perilaku, tidak menimpa apa pun, dan mudah dibatalkan (hapus satu baris di app.html).
 *
 * Yang dilakukan:
 *   Menyalin teks .gb-match-state (sudah berisi "Butuh N pemain lagi (x dari y)")
 *   ke atribut title dan aria-label tombol "Siapkan laga" pada kartu yang sama.
 *
 * Yang TIDAK dilakukan:
 *   - tidak mengubah gating atau logika pencatatan skor
 *   - tidak memanggil RPC
 *   - tidak menyentuh authorization, guard, RLS, pricing, entitlement
 *   - tidak menyembunyikan/menampilkan tombol; tombol tetap dikendalikan pilot.js
 *
 * Kalau aditif ini gagal di masa depan (mis. kelas berubah), efeknya nol:
 * semua akses DOM dibungkus try/catch dan pemeriksaan null.
 */

'use strict';

(function () {
  var BUTTON_SELECTOR = '.gb-plan-card-actions button[data-a="prepareMatchFromCard"]';

  function fill(scope) {
    var cards = (scope || document).querySelectorAll('.prep-fixture');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      var note = card.querySelector('.gb-match-state');
      var button = card.querySelector(BUTTON_SELECTOR);
      if (!note || !button) continue;

      var text = (note.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text) continue;

      // Jangan menimpa atribut yang mungkin sudah diisi versi lain.
      if (!button.title) button.title = text;
      if (!button.getAttribute('aria-label')) {
        button.setAttribute('aria-label', 'Siapkan laga — ' + text);
      }
    }
  }

  function run() {
    try {
      fill(document);
    } catch (error) {
      /* aditif: kalau gagal, halaman tetap berjalan seperti sebelumnya */
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run, { once: true });
  } else {
    run();
  }

  // Kartu dirender ulang saat berpindah tab. Amati #screen saja, bukan seluruh body,
  // dan gabungkan banyak mutasi menjadi satu pemanggilan per frame.
  document.addEventListener('DOMContentLoaded', function () {
    var screen = document.getElementById('screen');
    if (!screen || typeof MutationObserver !== 'function' || typeof requestAnimationFrame !== 'function') {
      return;
    }
    var pending = false;
    var observer = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () {
        pending = false;
        run();
      });
    });
    observer.observe(screen, { childList: true, subtree: true });
  });
})();
