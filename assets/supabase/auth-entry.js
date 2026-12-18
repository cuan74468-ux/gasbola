/* Single canonical entry: Google OAuth/PKCE, email+password, password recovery. No legacy transport or preview workspace. */
'use strict';
(()=>{
  /* [Fase 3b] Kata sandi umum: statis, offline, tanpa layanan berbayar. */
  const WEAK_PASSWORDS = new Set((
    '123456 12345678 123456789 1234567890 1234567 12345 1234 123 111111 11111111 ' +
    '000000 654321 666666 777777 7777777 888888 999999 121212 112233 123123 ' +
    '123321 159753 147258 131313 696969 6969 1111 2222 3333 5555 555555 123qwe ' +
    'password password1 password12 password123 pass passw0rd p@ssw0rd p@ssword ' +
    'qwerty qwerty123 qwertyuiop qwerty1234 qazwsx 1qaz2wsx zxcvbnm zxcvbn asdfgh ' +
    'asdfghjkl asdf1234 abc123 abcd1234 letmein letmein123 welcome welcome1 ' +
    'welcome123 admin admin123 admin1234 administrator root toor guest changeme ' +
    'secret secret123 default master monkey dragon sunshine princess flower ' +
    'michael jennifer jordan andrew daniel robert thomas charlie jessica ashley ' +
    'michelle amanda nicole matthew joshua taylor harley batman superman starwars ' +
    'pokemon naruto goku liverpool arsenal chelsea barcelona madrid juventus ' +
    'football soccer football1 soccer1 sepakbola futsal minisoccer goal gol ' +
    'messi ronaldo neymar brazil persib persija garuda timnas bolasepak ' +
    'indonesia indonesia1 jakarta bandung surabaya medan semarang makassar ' +
    'lubuklinggau palembang bengkulu jambi lampung rahasia rahasia123 sayang ' +
    'cintaku sayangku aku1234 aku123456 bismillah bismillah123 allah allahu ' +
    'gasbola gasbola123 bolalen baksolen linggau linggauai ngulik umkm umkm123 ' +
    '010203 123456a a123456 zxcv1234 qwe12345 1q2w3e4r ' +
    '1q2w3e4r5t q1w2e3r4 iloveyou iloveyou1 lovely123 myspace1 linkedin1'
  ).split(/\s+/));

  const $ = id => document.getElementById(id),
    callback = !!$('oauthCallback'),
    status = text => { const node = $(callback ? 'notice' : 'status'); if (node) node.textContent = text; },
    google = $('google'),
    cfg = window.GASBOLA_SUPABASE_PREVIEW,
    gate = window.GASBOLA_RELEASE_GATE,
    local = {
      block: $('localAuth'), form: $('localForm'), email: $('localEmail'), password: $('localPassword'),
      confirm: $('localPassword2'), confirmRow: $('localPassword2Row'), passwordLabel: $('localPasswordLabel'),
      submit: $('localSubmit'), forgot: $('localForgot'), signinTab: $('tabSignIn'), signupTab: $('tabSignUp'),
      hint: $('localHint'), turnstile: $('turnstileHost')
    };
  const project = 'https://vtguqdxzexxztocspakr.supabase.co',
    storageKey = 'gb.supabase.preview.auth.v1',
    emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  let client = null, busy = false, mode = 'signin', captchaToken = '', turnstileWidget = null;
  const verified = user => !!(user?.id && !user.is_anonymous && user.email_confirmed_at);
  const identity = current => current.error || !verified(current.data?.user) ? null : current.data.user;
  const lockLocal = on => { for (const el of [local.email, local.password, local.confirm, local.submit, local.forgot, local.signinTab, local.signupTab]) if (el) el.disabled = on; };
  const hideLocal = () => { lockLocal(true); if (local.block) local.block.hidden = true; };
  const unavailable = () => { google.disabled = true; hideLocal(); if(callback)$('oauthCallback').hidden=false; status(callback ? 'Konfigurasi backend tidak tersedia. Coba muat ulang halaman.' : 'Layanan masuk belum tersedia. Coba muat ulang halaman.'); };
  if (window.GASBOLA_RELEASE_POLICY?.supabaseOnly !== true || typeof gate?.ready !== 'function' || typeof gate?.destination !== 'function' || cfg?.authEntry !== true) { unavailable(); return; }
  function clearQuery() { try { history.replaceState(null, '', location.pathname); } catch {} }
  function signedOut(text) { google.hidden = false; google.disabled = !client || busy; if ($('googleLabel')) $('googleLabel').textContent = 'Masuk dengan Google'; status(text); }
  function toAuth(error = false, switchAccount = false) { const target = new URL('auth.html', location.href); if (error) target.searchParams.set('error', 'login_failed'); if (switchAccount) target.searchParams.set('switch', '1'); location.replace(target.href); }
  function enter(user) { if (!verified(user)) throw Error('IDENTITY_REQUIRED'); google.hidden = true; if (!callback) status('Membuka GASBOLA…'); location.replace(gate.destination(cfg, sessionStorage)); }
  function mask(show=false) {
    if ($('showPassword')) $('showPassword').checked = show;
    for (const field of [local.password, local.confirm]) if (field) field.type = show ? 'text' : 'password';
  }
  function clearIssue() {
    const issue = $('localIssue');
    if (!issue) return;
    const field = issue.previousElementSibling;
    field?.removeAttribute('aria-invalid');
    field?.removeAttribute('aria-describedby');
    issue.remove();
    if ($('status')?.textContent === issue.textContent) status('');
  }
  function invalid(field, text) {
    clearIssue();
    status(text);
    if (!field?.after) return;
    const issue = document.createElement('small');
    issue.id = 'localIssue';
    issue.textContent = text;
    field.after(issue);
    field.setAttribute('aria-invalid','true');
    field.setAttribute('aria-describedby',issue.id);
    field.focus();
  }
  function setMode(next) {
    clearIssue();
    mask();
    if (next !== mode) {
      if (local.password) local.password.value = '';
      if (local.confirm) local.confirm.value = '';
    }
    mode = next;
    if (!local.form) return;
    local.form.dataset.mode = next;
    if (local.passwordLabel) local.passwordLabel.textContent = next === 'signin' ? 'Kata sandi' : 'Kata sandi baru';
    if (local.confirmRow) local.confirmRow.hidden = next === 'signin';
    if (local.confirm) local.confirm.disabled = next === 'signin';
    if (local.password) local.password.setAttribute('autocomplete', next === 'signin' ? 'current-password' : 'new-password');
    if (local.submit) local.submit.textContent = next === 'signin' ? 'Masuk' : next === 'signup' ? 'Buat akun' : 'Simpan kata sandi baru';
    if (local.signinTab) local.signinTab.setAttribute('aria-pressed', next === 'signin' ? 'true' : 'false');
    if (local.signupTab) { local.signupTab.setAttribute('aria-pressed', next === 'signup' ? 'true' : 'false'); local.signupTab.hidden = next === 'recovery'; }
    if (local.forgot) local.forgot.hidden = next !== 'signin';
    if (local.hint) local.hint.textContent = next === 'signin' ? 'Masuk dengan email dan kata sandi akun GASBOLA Anda.'
      : next === 'signup' ? 'Buat akun dengan email dan kata sandi minimal 8 karakter, lalu konfirmasi lewat email.'
      : 'Buat kata sandi baru untuk akun Anda, lalu masuk kembali.';
  }
  function message(error) {
    const text = `${error?.code || ''} ${error?.message || error?.error_description || ''}`.toLowerCase();
    if (text.includes('not confirmed')) return 'Email belum dikonfirmasi. Buka tautan konfirmasi di kotak masuk Anda, lalu masuk.';
    if (text.includes('invalid login') || text.includes('invalid_grant') || text.includes('invalid credentials')) return 'Email atau kata sandi tidak cocok.';
    if (text.includes('at least') || text.includes('weak password')) return 'Kata sandi minimal 8 karakter dan tidak mudah ditebak.';
    if (text.includes('rate limit') || text.includes('too many') || text.includes('only request this after')) return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.';
    if (text.includes('captcha')) return 'Verifikasi keamanan belum lengkap. Muat ulang halaman lalu coba lagi.';
    if (text.includes('already registered') || text.includes('already exists')) return 'Email ini sudah terdaftar. Gunakan Masuk atau Lupa kata sandi.';
    if (text.includes('user not found') || text.includes('recovery')) return 'Akun dengan email tersebut tidak ditemukan. Periksa kembali alamat email Anda.';
    return 'Belum berhasil. Periksa email dan kata sandi, lalu coba lagi.';
  }
  function turnstileSiteKey() { const key = cfg?.turnstileSiteKey; return typeof key === 'string' && /^[A-Za-z0-9_-]{8,}$/.test(key) ? key : ''; }
  function mountTurnstile() {
    if (callback || !local.turnstile) return;
    const siteKey = turnstileSiteKey();
    if (!siteKey) return;
    const render = () => {
      if (!window.turnstile || turnstileWidget !== null || !local.turnstile) return;
      try {
        turnstileWidget = window.turnstile.render(local.turnstile, {
          sitekey: siteKey, theme: 'auto',
          callback: token => { captchaToken = token; },
          'expired-callback': () => { captchaToken = ''; },
          'error-callback': () => { captchaToken = ''; }
        });
      } catch { captchaToken = ''; }
    };
    if (window.turnstile) return render();
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true; script.defer = true;
    script.onload = render; script.onerror = () => { captchaToken = ''; };
    document.head.append(script);
  }
  function resetTurnstile() { captchaToken = ''; if (window.turnstile && turnstileWidget !== null) try { window.turnstile.reset(turnstileWidget); } catch {} }
  const withCaptcha = extra => captchaToken ? { ...extra, captchaToken } : extra;
  function release() { busy = false; lockLocal(false); if (local.confirm) local.confirm.disabled = mode === 'signin'; google.disabled = !client; }
  async function submit(event) {
    if (event) event.preventDefault();
    if (!client || busy) return;
    const email = (local.email?.value || '').trim(), password = local.password?.value || '', confirm = local.confirm?.value || '';
    if (!emailPattern.test(email)) { invalid(local.email, 'Masukkan alamat email yang valid.'); return; }
    if (password.length < 8) { invalid(local.password, 'Kata sandi minimal 8 karakter.'); return; }
    /* [Fase 3b] Cegah kata sandi umum. Hanya saat daftar/ganti sandi, bukan login. */
    if (mode !== 'signin' && WEAK_PASSWORDS.has(password.toLowerCase())) { invalid(local.password, 'Kata sandi ini terlalu umum dan mudah ditebak. Pilih kata sandi lain.'); return; }
    if (mode !== 'signin' && email && password.toLowerCase() === email.split('@')[0].toLowerCase()) { invalid(local.password, 'Kata sandi tidak boleh sama dengan nama email Anda.'); return; }
    if (mode !== 'signin' && password !== confirm) { invalid(local.confirm, 'Ulangi kata sandi dengan isian yang sama.'); return; }
    clearIssue(); mask();
    const method = mode === 'recovery' ? 'updateUser' : mode === 'signup' ? 'signUp' : 'signInWithPassword';
    if (typeof client.auth?.[method] !== 'function') { status('Layanan masuk belum siap. Muat ulang halaman lalu coba lagi.'); return; }
    busy = true; lockLocal(true);
    status(mode === 'recovery' ? 'Menyimpan kata sandi baru…' : mode === 'signup' ? 'Membuat akun…' : 'Memeriksa akun…');
    try {
      if (mode === 'recovery') {
        const result = await client.auth.updateUser({ password });
        if (result.error) throw result.error;
        await client.auth.signOut();
        setMode('signin');
        status('Kata sandi baru sudah tersimpan. Silakan masuk dengan kata sandi tersebut.');
      } else if (mode === 'signup') {
        const result = await client.auth.signUp({ email, password, options: withCaptcha({ emailRedirectTo: cfg.redirectTo }) });
        if (result.error) throw result.error;
        if (result.data?.session && verified(result.data.user)) { enter(result.data.user); return; }
        setMode('signin');
        status('Pendaftaran diproses. Buka tautan konfirmasi di email Anda, lalu masuk. Bila email tidak datang, pakai Lupa kata sandi.');
      } else {
        const result = await client.auth.signInWithPassword(withCaptcha({ email, password }));
        if (result.error) throw result.error;
        if (!verified(result.data?.user)) { await client.auth.signOut(); status('Email belum dikonfirmasi. Buka email dari GASBOLA, lalu tekan tautan konfirmasi.'); }
        else { enter(result.data.user); return; }
      }
    } catch (error) { status(message(error)); resetTurnstile(); }
    finally { release(); }
  }
  async function requestReset() {
    if (!client || busy) return;
    const email = (local.email?.value || '').trim();
    if (!emailPattern.test(email)) { invalid(local.email, 'Isi alamat email dulu, lalu tekan Lupa kata sandi.'); return; }
    if (typeof client.auth?.resetPasswordForEmail !== 'function') { status('Pemulihan kata sandi belum tersedia. Hubungi pengelola GASBOLA.'); return; }
    clearIssue(); mask();
    const target = new URL('supabase-preview.html', location.href);
    target.searchParams.set('recover', '1');
    busy = true; lockLocal(true); status('Mengirim tautan pemulihan…');
    try {
      const result = await client.auth.resetPasswordForEmail(email, withCaptcha({ redirectTo: target.href }));
      if (result.error) throw result.error;
      status('Jika email ini terdaftar, tautan pemulihan sudah dikirim. Cek kotak masuk dan folder spam.');
    } catch (error) { status(message(error)); resetTurnstile(); }
    finally { release(); }
  }
  function wireLocal() {
    if (callback || !local.form) return;
    setMode('signin');
    $('showPassword')?.addEventListener('change', event => mask(event.target.checked));
    local.form.addEventListener('input', event => {
      if (event.target.getAttribute('aria-invalid') === 'true') clearIssue();
    });
    window.addEventListener?.('pagehide', () => mask());
    mountTurnstile();
    local.form.addEventListener('submit', submit);
    if (local.forgot) local.forgot.addEventListener('click', event => { event.preventDefault(); requestReset(); });
    if (local.signinTab) local.signinTab.addEventListener('click', () => { if (!busy) setMode('signin'); });
    if (local.signupTab) local.signupTab.addEventListener('click', () => { if (!busy) setMode('signup'); });
  }
  async function start() {
    google.disabled = true;
    status('Menghubungkan ke Google…');
    try {
      await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: cfg.redirectTo, scopes: 'openid email profile', queryParams: { prompt: 'select_account' } }
      });
    } catch { signedOut('Google belum dapat dihubungi. Coba lagi atau gunakan email dan kata sandi.'); }
  }
  async function loadSdk() {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
      script.integrity = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
      script.crossOrigin = 'anonymous';
      script.onload = resolve; script.onerror = reject;
      document.head.append(script);
    });
  }
  async function boot() {
    const expected = new URL('supabase-preview.html', location.href).href;
    if (cfg.enabled !== true || cfg.projectUrl !== project || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(cfg.publishableKey || '') || cfg.redirectTo !== expected) throw Error('CONFIG');
    const params = new URLSearchParams(location.search),
      fragment = new URLSearchParams(location.hash.slice(1)),
      failed = params.has('error') || params.has('error_code') || fragment.has('error') || fragment.has('error_code'),
      recovery = params.get('recover') === '1',
      code = callback ? params.get('code') : null;
    if (callback && failed) { toAuth(true); return; }
    if (callback && !code) { toAuth(); return; }
    if (!window.supabase) await loadSdk();
    client = window.supabase.createClient(project, cfg.publishableKey, {
      auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl:false, storageKey, storage: sessionStorage }
    });
    if (callback) {
      // Explicit single-use exchange: a previous session can never pass as a successful callback.
      const exchanged = await client.auth.exchangeCodeForSession(code);
      clearQuery();
      if (exchanged.error || !exchanged.data?.session?.user?.id) { if (recovery) { location.replace(new URL('auth.html?recover=expired', location.href).href); return; } toAuth(true); return; }
      if (recovery) { location.replace(new URL('auth.html?recover=1', location.href).href); return; }
      const current = await client.auth.getUser();
      const user = identity(current);
      if (!user || user.id !== exchanged.data.session.user.id) { toAuth(true); return; }
      enter(user);
      return;
    }
    wireLocal();
    if (recovery) { setMode('recovery'); status('Masukkan kata sandi baru untuk akun Anda, lalu masuk kembali.'); return; }
    if (params.get('recover') === 'expired') { clearQuery(); signedOut('Tautan pemulihan sudah tidak berlaku. Minta tautan baru lewat Lupa kata sandi.'); return; }
    if (failed) { clearQuery(); signedOut('Proses masuk belum berhasil. Coba lagi dengan Google atau dengan email dan kata sandi.'); return; }
    if (params.get('switch') === '1') { clearQuery(); signedOut('Pilih akun Google atau masukkan email dan kata sandi Anda.'); return; }
    const user = identity(await client.auth.getUser());
    if (!user) { signedOut('Pilih Masuk dengan Google atau masukkan email dan kata sandi Anda.'); return; }
    enter(user);
  }
  if (!callback) google.onclick = start;
  boot().catch(() => { if (callback && client) { clearQuery(); toAuth(true); } else unavailable(); });
})();
