/**
 * [FIN-02] Tampilkan tombol "Terima"/"Tolak" anggota menunggu persetujuan
 * langsung di baris anggota — tidak lagi tersembunyi di dalam menu ikon ⋮.
 *
 * Latar: di assets/v043b/pilot.js fungsi memberRows() merender baris anggota
 * dengan memberActionMenu(...) yang memuat btn('Terima','acceptMember',m.id,true)
 * dan btn('Tolak','rejectMember',m.id). Karena semuanya berada di dalam
 * <details class="gb-member-action-menu">, tombol tidak terlihat sampai menu
 * dibuka. Owner/Match Admin bisa saja mengira tombol Setujui tidak ada.
 *
 * Yang dilakukan berkas ini:
 *   Menyalin tombol Terima/Tolak dari menu ⋮ ke baris yang sama supaya
 *   terlihat langsung (di luar <details>). Tombol asli di dalam menu tetap
 *   ada, tidak dihapus.
 *
 * Yang TIDAK dilakukan:
 *   - tidak memanggil RPC secara langsung; tombol memakai data-a yang sama
 *     ('acceptMember' / 'rejectMember') yang sudah ditangani delegasi klik global
 *     di pilot.js (document.addEventListener('click', ... data-a ...)).
 *   - tidak menyentuh authorization, guard, RLS, migrasi, pricing, entitlement.
 *   - tidak mengubah aturan bisnis apa pun.
 *   - tidak menambah data model.
 *
 * Kalau gagal (mis. kelas berubah), efeknya nol: semua akses DOM dibungkus
 * try/catch dan pemeriksaan null.
 */

'use strict';

(function () {
  var MENU = 'details.gb-member-action-menu';
  var MARK = 'data-gb-inline-approve';

  function inject(scope) {
    var menus = (scope || document).querySelectorAll(MENU);
    for (var i = 0; i < menus.length; i++) {
      var menu = menus[i];

      // Hanya untuk menu yang memuat tombol Terima (anggota PENDING).
      var accept = menu.querySelector('button[data-a="acceptMember"]');
      if (!accept) continue;

      var row = menu.closest('.row');
      if (!row) continue;
      if (row.querySelector('[' + MARK + ']')) continue;

      var reject = menu.querySelector('button[data-a="rejectMember"]');
      var id = accept.getAttribute('data-id') || '';
      if (!id) continue;

      var box = document.createElement('div');
      box.className = 'gb-inline-approve';
      box.setAttribute(MARK, id);
      box.style.cssText =
        'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px';

      var yes = document.createElement('button');
      yes.type = 'button';
      yes.className = 'primary';
      yes.setAttribute('data-a', 'acceptMember');
      yes.setAttribute('data-id', id);
      yes.textContent = 'Terima';
      yes.style.cssText = 'min-height:44px;padding:0 16px';

      var no = document.createElement('button');
      no.type = 'button';
      no.setAttribute('data-a', 'rejectMember');
      no.setAttribute('data-id', (reject && reject.getAttribute('data-id')) || id);
      no.textContent = 'Tolak';
      no.style.cssText = 'min-height:44px;padding:0 16px';

      box.appendChild(yes);
      box.appendChild(no);

      // Sisipkan setelah bagian teks baris, sebelum menu ⋮.
      var host = row.querySelector(':scope > div:first-child') || row;
      host.parentNode.insertBefore(box, host.nextSibling);
    }
  }

  function run() {
    try {
      inject(document);
    } catch (error) {
      /* aditif: kalau gagal, halaman tetap berjalan seperti sebelumnya */
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run, { once: true });
  } else {
    run();
  }

  document.addEventListener('DOMContentLoaded', function () {
    var screen = document.getElementById('screen');
    if (!screen || typeof MutationObserver !== 'function' ||
        typeof requestAnimationFrame !== 'function') {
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
