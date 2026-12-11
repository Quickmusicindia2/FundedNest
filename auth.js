/**
 * Authentication and API client for FundedNest (backed by Cloudflare Worker + D1).
 */
(function (global) {
  const API_BASE = 'https://fundednest.fundednestsupport.workers.dev';
  const TOKEN_KEY = 'fn-token';
  const USER_KEY = 'fn-user';
  const PLAN_KEY = 'fn-selected-plan';
  const memoryStore = {};

  function readStorage(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (raw === null) return key in memoryStore ? memoryStore[key] : fallback;
      return JSON.parse(raw);
    } catch (e) {
      return key in memoryStore ? memoryStore[key] : fallback;
    }
  }

  function writeStorage(key, value) {
    memoryStore[key] = value;
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      // Fallback to in-memory store when localStorage is blocked (e.g. restricted WebView).
    }
  }

  function readRaw(key) {
    try {
      const val = global.localStorage.getItem(key);
      return val !== null ? val : (memoryStore[key] || null);
    } catch (e) {
      return memoryStore[key] || null;
    }
  }

  function writeRaw(key, value) {
    memoryStore[key] = value;
    try {
      global.localStorage.setItem(key, value);
    } catch (e) {
      // Fallback to in-memory store.
    }
  }

  function removeRaw(key) {
    delete memoryStore[key];
    try {
      global.localStorage.removeItem(key);
    } catch (e) {
      // Ignore storage errors on cleanup.
    }
  }

  function normalizeEmail(email) {
    return String(email || '').trim().toLowerCase();
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function getToken() {
    return readRaw(TOKEN_KEY);
  }

  function getCurrentUser() {
    const token = getToken();
    const user = readStorage(USER_KEY, null);
    if (!token || !user || !user.email) return null;
    return user;
  }

  function saveSession(token, user) {
    removeRaw('fn-users');
    removeRaw('fn-session');
    if (token) writeRaw(TOKEN_KEY, token);
    if (user) writeStorage(USER_KEY, user);
  }

  function clearSession() {
    removeRaw(TOKEN_KEY);
    removeRaw(USER_KEY);
  }

  async function apiFetch(path, opts) {
    const options = opts || {};
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    const token = getToken();
    if (token && !headers.Authorization) {
      headers.Authorization = 'Bearer ' + token;
    }
    const res = await global.fetch(API_BASE + path, {
      method: options.method || 'GET',
      headers: headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      keepalive: !!options.keepalive
    });
    const data = await res.json().catch(function () {
      return { ok: false, error: 'Invalid server response' };
    });
    if (!res.ok && data.ok !== false) {
      data.ok = false;
    }
    if (data.banned || res.status === 401) {
      clearSession();
    }
    return data;
  }

  function isValidDob(dob) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return false;
    const parts = dob.split('-').map(Number);
    const parsed = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    if (
      parsed.getUTCFullYear() !== parts[0] ||
      parsed.getUTCMonth() !== parts[1] - 1 ||
      parsed.getUTCDate() !== parts[2]
    ) {
      return false;
    }
    const todayIso = new Date().toISOString().split('T')[0];
    return dob <= todayIso && parts[0] >= 1900;
  }

  async function register({ name, dob, email, pass }) {
    const cleanName = String(name || '').trim();
    const cleanDob = String(dob || '').trim();
    const cleanEmail = normalizeEmail(email);
    const password = String(pass || '');

    if (!cleanName) return { ok: false, error: 'Please enter your full name.' };
    if (!cleanDob) return { ok: false, error: 'Please select your date of birth.' };
    if (!isValidDob(cleanDob)) return { ok: false, error: 'Please enter a valid date of birth.' };
    if (!isValidEmail(cleanEmail)) return { ok: false, error: 'Please enter a valid email address.' };
    if (password.length < 6) return { ok: false, error: 'Password must be at least 6 characters long.' };

    try {
      const data = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: { name: cleanName, dob: cleanDob, email: cleanEmail, pass: password }
      });
      if (!data.ok) return { ok: false, error: data.error || 'Sign up failed.' };
      saveSession(data.token, data.user);
      return { ok: true, user: data.user };
    } catch (e) {
      return { ok: false, error: 'Network error — please try again.' };
    }
  }

  async function requestPasswordReset(email) {
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) return { ok: false, error: 'Please enter a valid email address.' };

    try {
      const data = await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        body: { email: cleanEmail }
      });
      if (!data.ok) return { ok: false, error: data.error || 'Could not send OTP.' };
      return { ok: true, message: data.message || '6-digit OTP sent to your email.' };
    } catch (e) {
      return { ok: false, error: 'Network error — please try again.' };
    }
  }

  async function confirmPasswordReset({ email, otp, newPass }) {
    const cleanEmail = normalizeEmail(email);
    const cleanOtp = String(otp || '').trim();
    const password = String(newPass || '');

    if (!isValidEmail(cleanEmail)) return { ok: false, error: 'Please enter a valid email address.' };
    if (!/^\d{6}$/.test(cleanOtp)) return { ok: false, error: 'Please enter a valid 6-digit OTP.' };
    if (password.length < 6) return { ok: false, error: 'New password must be at least 6 characters long.' };

    try {
      const data = await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: { email: cleanEmail, otp: cleanOtp, newPass: password }
      });
      if (!data.ok) return { ok: false, error: data.error || 'Password reset failed.' };
      return { ok: true, message: data.message || 'Password reset successful!' };
    } catch (e) {
      return { ok: false, error: 'Network error — please try again.' };
    }
  }

  async function login({ email, pass }) {
    const cleanEmail = normalizeEmail(email);
    const password = String(pass || '');

    if (!isValidEmail(cleanEmail)) return { ok: false, error: 'Please enter a valid email address.' };
    if (password.length < 6) return { ok: false, error: 'Password must be at least 6 characters long.' };

    try {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: { email: cleanEmail, pass: password }
      });
      if (!data.ok) return { ok: false, error: data.error || 'Login failed.' };
      saveSession(data.token, data.user);
      return { ok: true, user: data.user };
    } catch (e) {
      return { ok: false, error: 'Network error — please try again.' };
    }
  }

  async function refreshSession() {
    if (!getToken()) return null;
    try {
      const data = await apiFetch('/api/auth/me', { method: 'GET' });
      if (data.ok && data.user) {
        writeStorage(USER_KEY, data.user);
        return data.user;
      }
      if (data.error === 'Unauthorized' || data.banned) clearSession();
      return getCurrentUser();
    } catch (e) {
      return getCurrentUser();
    }
  }

  async function fetchDashboard() {
    if (!getToken()) return { ok: false, accounts: [], orders: [], payouts: [], certificates: [] };
    try {
      return await apiFetch('/api/dashboard', { method: 'GET' });
    } catch (e) {
      return { ok: false, error: e.message, accounts: [], orders: [], payouts: [], certificates: [] };
    }
  }

  async function submitPayoutRequest({ recipientName, amount, coin, wallet, accountId }) {
    const cleanName = String(recipientName || '').trim();
    const numAmt = Number(amount || 0);
    const cleanCoin = String(coin || 'USDT').trim().toUpperCase() === 'USDC' ? 'USDC' : 'USDT';
    const cleanWallet = String(wallet || '').trim();

    if (!cleanName) return { ok: false, error: 'Please enter your full name.' };
    if (!(numAmt > 0)) return { ok: false, error: 'Withdrawal amount must be greater than $0.' };
    if (cleanWallet.length < 20 || /\s/.test(cleanWallet)) {
      return { ok: false, error: 'Please enter a valid BNB Chain (BEP20) wallet address.' };
    }

    try {
      const data = await apiFetch('/api/payouts', {
        method: 'POST',
        body: {
          recipientName: cleanName,
          amount: numAmt,
          coin: cleanCoin,
          method: cleanCoin + ' (BNB Chain)',
          wallet: cleanWallet,
          accountId: accountId || null
        }
      });
      if (!data.ok) return { ok: false, error: data.error || 'Failed to submit payout request.' };
      return { ok: true, payoutId: data.payoutId };
    } catch (e) {
      return { ok: false, error: 'Network error — please try again.' };
    }
  }

  function logout() {
    if (getToken()) {
      try {
        apiFetch('/api/auth/logout', { method: 'POST', keepalive: true });
      } catch (e) {}
    }
    clearSession();
  }

  function requireAuth(redirectUrl = 'index.html') {
    const user = getCurrentUser();
    if (!user) {
      global.location.replace(redirectUrl);
      return null;
    }
    return user;
  }

  function setSelectedPlan(prog, amt) {
    writeStorage(PLAN_KEY, { prog: prog, amt: Number(amt) || 5000 });
  }

  function getSelectedPlan() {
    const plan = readStorage(PLAN_KEY, null);
    return plan && plan.prog ? plan : null;
  }

  function formatDateValue(value, fallback) {
    if (!value) return fallback;
    try {
      const date = /^\d{4}-\d{2}-\d{2}$/.test(String(value))
        ? new Date(value + 'T00:00:00')
        : new Date(value);
      return date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch (e) {
      return fallback;
    }
  }

  function ensureProfileModal() {
    let modal = global.document.getElementById('profileModal');
    if (modal) return modal;

    modal = global.document.createElement('div');
    modal.id = 'profileModal';
    modal.className = 'modal';
    modal.style.zIndex = '9999';
    modal.innerHTML =
      '<div class="modal-box">' +
      '  <button type="button" class="close" id="profileCloseBtn">✕</button>' +
      '  <div style="text-align:center;margin-bottom:16px">' +
      '    <img src="logo.svg" alt="FundedNest" style="width:44px;height:44px;border-radius:12px;margin:0 auto 6px;display:block">' +
      '    <h3 id="profileName" style="margin:6px 0 4px"></h3>' +
      '    <p id="profileEmail" class="small" style="color:#666"></p>' +
      '  </div>' +
      '  <div style="background:#f3f0ff;border-radius:16px;padding:14px;display:grid;gap:10px;margin-bottom:16px">' +
      '    <div style="display:flex;justify-content:space-between;font-size:13px"><span style="color:#666">User ID</span><b id="profileUid" style="color:#6d28d9">#1000</b></div>' +
      '    <div style="display:flex;justify-content:space-between;font-size:13px"><span style="color:#666">Status</span><b style="color:#16a34a">Active Trader</b></div>' +
      '    <div id="profileDobRow" style="display:none;justify-content:space-between;font-size:13px"><span style="color:#666">Birthday</span><b id="profileDob"></b></div>' +
      '    <div style="display:flex;justify-content:space-between;font-size:13px"><span style="color:#666">Member Since</span><b id="profileSince"></b></div>' +
      '    <div id="profilePlanRow" style="display:none;justify-content:space-between;font-size:13px"><span style="color:#666">Selected Plan</span><b id="profilePlan"></b></div>' +
      '  </div>' +
      '  <button type="button" id="profilePanelBtn" style="display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:14px;border:none;border-radius:12px;background:#7c3aed;color:#fff;font-weight:800;cursor:pointer;font-size:15px;margin-bottom:10px"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg><span>Live Trading Panel &amp; Graph →</span></button>' +
      '  <button type="button" id="profileDashBtn" style="width:100%;padding:14px;border:none;border-radius:12px;background:#ccff00;color:#000;font-weight:800;cursor:pointer;font-size:15px;margin-bottom:10px">Open Dashboard →</button>' +
      '  <button type="button" id="profileLogoutBtn" style="width:100%;padding:12px;border:1px solid #ddd;border-radius:12px;background:#fff;color:#dc2626;font-weight:700;cursor:pointer;font-size:14px">Logout</button>' +
      '</div>';

    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeProfile();
    });
    modal.querySelector('#profileCloseBtn').addEventListener('click', closeProfile);
    modal.querySelector('#profilePanelBtn').addEventListener('click', function () {
      closeProfile();
      global.location.href = 'trading-panel.html';
    });
    modal.querySelector('#profileDashBtn').addEventListener('click', function () {
      closeProfile();
      global.location.href = 'dashboard.html';
    });
    modal.querySelector('#profileLogoutBtn').addEventListener('click', function () {
      logout();
      closeProfile();
      if (global.location.pathname.endsWith('dashboard.html')) {
        global.location.replace('index.html');
      } else if (typeof global.updateAuthUI === 'function') {
        global.updateAuthUI();
      }
    });

    global.document.body.appendChild(modal);
    return modal;
  }

  function closeProfile() {
    const modal = global.document.getElementById('profileModal');
    if (modal) {
      modal.classList.remove('show');
      modal.style.display = 'none';
    }
  }

  function openProfile(onUnauthenticated) {
    const user = getCurrentUser();
    if (!user) {
      if (typeof onUnauthenticated === 'function') {
        onUnauthenticated('login');
      } else {
        global.location.href = 'index.html';
      }
      return;
    }

    const modal = ensureProfileModal();
    const uidNum = user.uid || (user.id ? 999 + Number(user.id) : 1000);
    modal.querySelector('#profileUid').textContent = '#' + uidNum;
    modal.querySelector('#profileName').textContent = user.name;
    modal.querySelector('#profileEmail').textContent = user.email;
    modal.querySelector('#profileSince').textContent = formatDateValue(user.created, 'Active Member');

    const dobRow = modal.querySelector('#profileDobRow');
    if (user.dob) {
      dobRow.style.display = 'flex';
      modal.querySelector('#profileDob').textContent = formatDateValue(user.dob, user.dob);
    } else {
      dobRow.style.display = 'none';
    }

    const plan = getSelectedPlan();
    const planRow = modal.querySelector('#profilePlanRow');
    if (plan) {
      planRow.style.display = 'flex';
      modal.querySelector('#profilePlan').textContent = plan.prog + ' • $' + Number(plan.amt).toLocaleString();
    } else {
      planRow.style.display = 'none';
    }

    const onDashboard = global.location.pathname.endsWith('dashboard.html');
    modal.querySelector('#profileDashBtn').style.display = onDashboard ? 'none' : 'block';

    const menu = global.document.getElementById('menu');
    if (menu) menu.classList.remove('open');

    modal.classList.add('show');
    modal.style.display = 'flex';
  }

  function escHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function ensureFinanceModal() {
    let modal = global.document.getElementById('financeModal');
    if (modal) return modal;

    modal = global.document.createElement('div');
    modal.id = 'financeModal';
    modal.className = 'modal';
    modal.style.zIndex = '9999';
    modal.innerHTML =
      '<div class="modal-box fn-modal-box">' +
      '  <button type="button" class="close" id="financeCloseBtn">✕</button>' +
      '  <div style="text-align:center;margin-bottom:14px">' +
      '    <div id="financeEmoji" style="font-size:34px"></div>' +
      '    <h3 id="financeTitle" style="margin:6px 0 4px"></h3>' +
      '    <p id="financeTag" class="small" style="color:#a78bfa;font-weight:700"></p>' +
      '  </div>' +
      '  <div id="financeRows" class="fn-rows"></div>' +
      '  <p id="financeDesc" class="small" style="line-height:1.55;margin-bottom:12px"></p>' +
      '  <div id="financeCustom"></div>' +
      '  <div id="financeActions"></div>' +
      '</div>';

    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeFinanceModal();
    });
    modal.querySelector('#financeCloseBtn').addEventListener('click', closeFinanceModal);
    global.document.body.appendChild(modal);
    return modal;
  }

  function closeFinanceModal() {
    const modal = global.document.getElementById('financeModal');
    if (modal) {
      modal.classList.remove('show');
      modal.style.display = 'none';
    }
  }

  function renderSheet(opts) {
    const menu = global.document.getElementById('menu');
    if (menu) menu.classList.remove('open');

    const modal = ensureFinanceModal();
    modal.querySelector('#financeEmoji').textContent = opts.emoji;
    modal.querySelector('#financeTitle').textContent = opts.title;
    modal.querySelector('#financeTag').textContent = opts.tag;

    const rowsEl = modal.querySelector('#financeRows');
    rowsEl.innerHTML = '';
    opts.rows.forEach(function (pair) {
      const row = global.document.createElement('div');
      const k = global.document.createElement('span');
      k.textContent = pair[0];
      const v = global.document.createElement('b');
      v.textContent = pair[1];
      row.appendChild(k);
      row.appendChild(v);
      rowsEl.appendChild(row);
    });

    const descEl = modal.querySelector('#financeDesc');
    descEl.textContent = opts.desc || '';
    descEl.style.display = opts.desc ? 'block' : 'none';

    const customEl = modal.querySelector('#financeCustom');
    customEl.innerHTML = '';
    if (typeof opts.renderCustom === 'function') {
      opts.renderCustom(customEl);
    }

    const actionsEl = modal.querySelector('#financeActions');
    actionsEl.innerHTML = '';
    actionsEl.style.cssText = opts.twoCol
      ? 'display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px'
      : 'display:grid;gap:10px;margin-top:12px';

    (opts.actions || []).forEach(function (act) {
      const el = global.document.createElement(act.href ? 'a' : 'button');
      if (act.href) {
        el.href = act.href;
        if (act.external) {
          el.target = '_blank';
          el.rel = 'noopener noreferrer';
        }
      } else {
        el.type = 'button';
        el.onclick = act.onClick;
      }
      el.style.cssText =
        'display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:14px 12px;border:none;border-radius:12px;font:inherit;font-size:15px;font-weight:800;text-decoration:none;cursor:pointer;background:' +
        (act.bg || '#ccff00') +
        ';color:' +
        (act.color || '#000');
      if (act.svg) el.innerHTML = act.svg;
      const span = global.document.createElement('span');
      span.textContent = act.label;
      el.appendChild(span);
      actionsEl.appendChild(el);
    });

    modal.classList.add('show');
    modal.style.display = 'flex';
  }

  function syncMenuAuth() {
    const loggedIn = !!getCurrentUser();
    global.document.querySelectorAll('.auth-only-menu').forEach(function (el) {
      el.style.display = loggedIn ? 'block' : 'none';
    });
    return loggedIn;
  }

  async function openFinanceModal(kind, onUnauthenticated, accountId) {
    const user = getCurrentUser();
    if (!user) {
      const menu = global.document.getElementById('menu');
      if (menu) menu.classList.remove('open');
      if (typeof onUnauthenticated === 'function') {
        onUnauthenticated('login');
      } else {
        global.location.href = 'index.html';
      }
      return;
    }

    const dash = await fetchDashboard();
    const accounts = dash.accounts || [];
    const payouts = dash.payouts || [];
    const certs = dash.certificates || [];
    const activeAcc =
      (accountId && accounts.find(function (a) { return a.id === accountId && a.status === 'active'; })) ||
      accounts.find(function (a) { return a.status === 'active'; });

    const paidPayouts = payouts.filter(function (p) { return p.status === 'paid'; });
    const approvedCount = payouts.filter(function (p) { return p.status === 'approved'; }).length;
    const pendingCount = payouts.filter(function (p) { return p.status === 'pending'; }).length;

    function formatShortDate(ts) {
      if (!ts) return '';
      try {
        return new Date(Number(ts)).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      } catch (e) {
        return '';
      }
    }

    function downloadCertSvg(cert) {
      const safeName = escHtml(user.name || 'Trader');
      const safeTitle = escHtml(cert.title || 'Funded Trader Certificate');
      const safeProg = escHtml(cert.prog || 'FundedNest');
      const safeAmt = '$' + Number(cert.amount || 0).toLocaleString();
      const safeDate = escHtml(formatShortDate(cert.issued_at) || '2026');
      const code = 'FN-CERT-' + String(cert.id || 1).padStart(4, '0');
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="560" viewBox="0 0 900 560">' +
        '<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0b1020"/><stop offset="100%" stop-color="#1b1440"/></linearGradient></defs>' +
        '<rect width="900" height="560" rx="28" fill="url(#bg)"/>' +
        '<rect x="20" y="20" width="860" height="520" rx="20" fill="none" stroke="#ccff00" stroke-width="3" stroke-opacity="0.6"/>' +
        '<text x="450" y="95" text-anchor="middle" fill="#ccff00" font-family="Arial,sans-serif" font-size="22" font-weight="800" letter-spacing="4">FUNDEDNEST OFFICIAL CERTIFICATE</text>' +
        '<text x="450" y="160" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="40" font-weight="900">' + safeTitle + '</text>' +
        '<text x="450" y="220" text-anchor="middle" fill="#94a3b8" font-family="Arial,sans-serif" font-size="18">THIS CERTIFICATE IS PROUDLY PRESENTED TO</text>' +
        '<text x="450" y="285" text-anchor="middle" fill="#ccff00" font-family="Arial,sans-serif" font-size="44" font-weight="900">' + safeName + '</text>' +
        '<text x="450" y="345" text-anchor="middle" fill="#e2e8f0" font-family="Arial,sans-serif" font-size="20">Program: ' + safeProg + '  •  Verified Amount: ' + safeAmt + '</text>' +
        '<text x="180" y="470" text-anchor="middle" fill="#94a3b8" font-family="Arial,sans-serif" font-size="15">Issued: ' + safeDate + '</text>' +
        '<text x="720" y="470" text-anchor="middle" fill="#94a3b8" font-family="Arial,sans-serif" font-size="15">ID: ' + code + '</text>' +
        '</svg>';
      const blob = new global.Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = global.URL.createObjectURL(blob);
      const a = global.document.createElement('a');
      a.href = url;
      a.download = code + '.svg';
      global.document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { global.URL.revokeObjectURL(url); }, 1000);
    }

    if (kind === 'withdrawal') {
      let selectedCoin = 'USDT';
      renderSheet({
        emoji: '💸',
        title: 'Payout & Withdrawal',
        tag: 'BNB CHAIN (BEP20) WITHDRAWAL',
        rows: [
          ['Trader', user.name],
          ['Active Account', activeAcc ? activeAcc.prog + ' $' + Number(activeAcc.account_size).toLocaleString() : 'None'],
          ['Account Balance', activeAcc ? '$' + Number(activeAcc.balance).toLocaleString() : '$0.00'],
          ['Paid Withdrawals', paidPayouts.length + ' Completed']
        ],
        desc: activeAcc
          ? 'Enter your name, select USDT or USDC, and provide your BNB Chain (BEP20) address to submit a withdrawal request.'
          : 'An active funded account is required before submitting a withdrawal request.',
        renderCustom: function (box) {
          if (activeAcc) {
            const usdtSvg = '<svg width="20" height="20" viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" fill="#26A17B"/><path d="M12.5 12h11v2.3h-4.2v1.9c2.7.15 4.7.72 4.7 1.4 0 .68-2 1.25-4.7 1.4v4.5h-2.6V19c-2.7-.15-4.7-.72-4.7-1.4 0-.68 2-1.25 4.7-1.4v-1.9H12.5V12z" fill="#fff"/></svg>';
            const usdcSvg = '<svg width="20" height="20" viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" fill="#2775CA"/><path d="M18 11.2v1.6m0 10.4v1.6m2.5-9.5c0-1.1-.95-1.9-2.5-1.9-1.5 0-2.4.7-2.4 1.7 0 1.05.85 1.55 2.45 1.9 1.65.36 2.55.88 2.55 2.05 0 1.2-1.05 2.05-2.65 2.05-1.55 0-2.6-.75-2.75-1.95" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>';
            const lockedWallet = String(dash.lockedWallet || '').trim();
            const uidLabel = user.uid || (user.id ? 999 + Number(user.id) : 1000);

            box.innerHTML =
              '<div class="fn-field"><label for="wdName">YOUR FULL NAME *</label><input id="wdName" type="text" placeholder="Enter your full name" value="' + escHtml(user.name) + '"></div>' +
              '<div class="fn-field"><label for="wdAmount">WITHDRAWAL AMOUNT (USD $) *</label><input id="wdAmount" type="number" min="1" step="any" placeholder="e.g. 100"></div>' +
              '<div class="fn-field"><label>SELECT COIN (BNB CHAIN / BEP20) *</label>' +
              '<div class="fn-coin-grid">' +
              '  <button type="button" class="fn-coin-opt active" data-wd-coin="USDT">' + usdtSvg + '<span>USDT (BNB)</span></button>' +
              '  <button type="button" class="fn-coin-opt" data-wd-coin="USDC">' + usdcSvg + '<span>USDC (BNB)</span></button>' +
              '</div></div>' +
              '<div class="fn-field"><label for="wdWallet">BNB CHAIN WALLET ADDRESS (BEP20) *' + (lockedWallet ? ' 🔒 LOCKED TO UID #' + escHtml(uidLabel) : '') + '</label><input id="wdWallet" type="text" placeholder="0x... Enter your BNB Chain address" autocapitalize="none" spellcheck="false" value="' + escHtml(lockedWallet) + '"' + (lockedWallet ? ' readonly style="opacity:.78;cursor:not-allowed"' : '') + '></div>' +
              '<p id="wdFormMsg" class="small" style="min-height:18px;text-align:center;margin:6px 0"></p>' +
              '<button type="button" id="wdSubmitBtn" style="width:100%;padding:13px;border:none;border-radius:12px;background:#ccff00;color:#000;font-weight:800;cursor:pointer;font-size:15px">Submit Payout Request →</button>';

            box.querySelectorAll('[data-wd-coin]').forEach(function (btn) {
              btn.addEventListener('click', function () {
                selectedCoin = btn.getAttribute('data-wd-coin');
                box.querySelectorAll('[data-wd-coin]').forEach(function (b) {
                  b.classList.toggle('active', b === btn);
                });
              });
            });

            box.querySelector('#wdSubmitBtn').addEventListener('click', async function () {
              const submitBtn = box.querySelector('#wdSubmitBtn');
              const msgEl = box.querySelector('#wdFormMsg');
              const recipientName = box.querySelector('#wdName').value;
              const amount = box.querySelector('#wdAmount').value;
              const wallet = box.querySelector('#wdWallet').value;

              submitBtn.disabled = true;
              submitBtn.textContent = 'Submitting...';
              const res = await submitPayoutRequest({
                recipientName: recipientName,
                amount: amount,
                coin: selectedCoin,
                wallet: wallet,
                accountId: activeAcc.id
              });

              if (!res.ok) {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Submit Payout Request →';
                msgEl.style.color = '#f87171';
                msgEl.textContent = res.error;
                return;
              }

              msgEl.style.color = '#22c55e';
              msgEl.textContent = 'Request #' + res.payoutId + ' submitted! Check status in Menu > Payout ✅';
              submitBtn.textContent = 'Submitted ✓';
              setTimeout(function () { openFinanceModal('payout', onUnauthenticated, accountId); }, 900);
            });
          }

          if (paidPayouts.length) {
            const histTitle = global.document.createElement('div');
            histTitle.style.cssText = 'font-size:12px;font-weight:800;margin-top:16px;margin-bottom:6px;letter-spacing:.5px';
            histTitle.textContent = 'COMPLETED WITHDRAWALS (PAYMENT RECEIVED)';
            box.appendChild(histTitle);

            const list = global.document.createElement('div');
            list.className = 'fn-hist-list';
            paidPayouts.forEach(function (p) {
              const item = global.document.createElement('div');
              item.className = 'fn-hist-card';
              item.innerHTML =
                '<div class="fn-hist-top"><b>$' + escHtml(p.amount) + ' • ' + escHtml(p.method) + '</b><span class="fn-badge paid">PAID ✓</span></div>' +
                '<div class="small">' + escHtml(p.recipient_name || user.name) + ' • ' + escHtml(formatShortDate(p.created_at)) + '</div>' +
                '<div class="small" style="word-break:break-all;margin-top:2px">Wallet: ' + escHtml(p.wallet_address) + '</div>';
              list.appendChild(item);
            });
            box.appendChild(list);
          }
        },
        actions: [
          {
            label: payouts.length ? 'View Status in Payouts →' : (activeAcc ? 'Close' : 'Start Evaluation →'),
            bg: '#7c3aed',
            color: '#fff',
            onClick: function () {
              if (payouts.length) {
                openFinanceModal('payout', onUnauthenticated, accountId);
              } else if (activeAcc) {
                closeFinanceModal();
              } else {
                closeFinanceModal();
                global.location.href = 'programs.html';
              }
            }
          }
        ]
      });
      return;
    }

    if (kind === 'payout') {
      const statusLabels = {
        pending: 'PENDING REVIEW',
        approved: 'APPROVED',
        paid: 'PAID (IN WITHDRAWAL)',
        rejected: 'REJECTED'
      };
      renderSheet({
        emoji: '💰',
        title: 'Payout Requests',
        tag: 'APPROVAL & PAYOUT TRACKER',
        rows: [
          ['Trader', user.name],
          ['Reward Split', '90% Trader Share'],
          ['Pending / Approved', pendingCount + ' Pending • ' + approvedCount + ' Approved'],
          ['Paid Withdrawals', String(paidPayouts.length)]
        ],
        desc: payouts.length
          ? 'Your live payout requests and admin approval status are shown below:'
          : 'No payout requests submitted yet. Tap the button below to submit one.',
        renderCustom: function (box) {
          if (!payouts.length) return;
          const list = global.document.createElement('div');
          list.className = 'fn-hist-list';
          payouts.forEach(function (p) {
            const st = String(p.status || 'pending').toLowerCase();
            const item = global.document.createElement('div');
            item.className = 'fn-hist-card';
            item.innerHTML =
              '<div class="fn-hist-top"><b>$' + escHtml(p.amount) + ' • ' + escHtml(p.method) + '</b><span class="fn-badge ' + escHtml(st) + '">' + escHtml(statusLabels[st] || st.toUpperCase()) + '</span></div>' +
              '<div class="small">Name: ' + escHtml(p.recipient_name || user.name) + ' • ' + escHtml(formatShortDate(p.created_at)) + '</div>' +
              '<div class="small" style="word-break:break-all;margin-top:2px">BNB Address: ' + escHtml(p.wallet_address) + '</div>' +
              (st === 'approved'
                ? '<div class="small" style="color:#a78bfa;margin-top:4px;font-weight:700">Approved by Admin — once sent, this payout will appear in your Withdrawal history.</div>'
                : '');
            list.appendChild(item);
          });
          box.appendChild(list);
        },
        actions: [
          {
            label: activeAcc ? 'New Withdrawal Request →' : 'Start Evaluation →',
            onClick: function () {
              if (activeAcc) {
                openFinanceModal('withdrawal', onUnauthenticated, activeAcc.id);
              } else {
                closeFinanceModal();
                global.location.href = 'programs.html';
              }
            }
          }
        ]
      });
      return;
    }

    renderSheet({
      emoji: '📜',
      title: 'Certificate',
      tag: 'FUNDED TRADER CERTIFICATES',
      rows: [
        ['Trader', user.name],
        ['Earned Certificates', certs.length + ' Certificate(s)'],
        ['Latest Certificate', certs.length ? certs[0].title : 'None yet'],
        ['Verification', 'Verified by FundedNest D1']
      ],
      desc: certs.length
        ? 'Your verified FundedNest certificates issued by the team are shown below:'
        : 'Pass an evaluation or receive a payout to unlock your verified FundedNest certificates here.',
      renderCustom: function (box) {
        if (!certs.length) return;
        const list = global.document.createElement('div');
        list.className = 'fn-hist-list';
        certs.forEach(function (c) {
          const item = global.document.createElement('div');
          item.className = 'fn-hist-card';
          item.innerHTML =
            '<div class="fn-hist-top"><b>📜 ' + escHtml(c.title) + '</b><span class="fn-badge paid">' + escHtml(c.prog) + '</span></div>' +
            '<div class="small">Trader: ' + escHtml(user.name) + ' • Amount: $' + Number(c.amount || 0).toLocaleString() + ' • ' + escHtml(formatShortDate(c.issued_at)) + '</div>' +
            '<div class="small" style="margin-top:2px">ID: FN-CERT-' + String(c.id || 1).padStart(4, '0') + '</div>';
          const dlBtn = global.document.createElement('button');
          dlBtn.type = 'button';
          dlBtn.style.cssText = 'margin-top:8px;padding:7px 10px;border:none;border-radius:8px;background:#7c3aed;color:#fff;font:inherit;font-size:12px;font-weight:700;cursor:pointer';
          dlBtn.textContent = 'Download Certificate (SVG) ↓';
          dlBtn.onclick = function () { downloadCertSvg(c); };
          item.appendChild(dlBtn);
          list.appendChild(item);
        });
        box.appendChild(list);
      },
      actions: [
        {
          label: 'Back to Dashboard →',
          onClick: function () {
            closeFinanceModal();
            global.location.href = 'dashboard.html';
          }
        }
      ]
    });
  }

  function openContactModal() {
    const emailSvg =
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="2" y="4" width="20" height="16" rx="3"/>' +
      '<path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>' +
      '</svg>';
    const telegramSvg =
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
      '<path d="M21.9 4.6c.3-1.2-.8-2.2-1.9-1.7L2.6 9.8c-1.2.5-1.1 2.2.1 2.6l4.4 1.4 1.7 5.3c.3 1 1.6 1.3 2.3.5l2.5-2.6 4.7 3.5c.9.7 2.2.2 2.5-.9l1.1-15zM9.2 13.4l8.8-5.5c.2-.1.4.1.2.3l-7.2 6.6-.3 3.1-1.5-4.5z"/>' +
      '</svg>';

    renderSheet({
      emoji: '🎧',
      title: 'Contact Us',
      tag: '24/7 TRADER SUPPORT',
      rows: [
        ['Support Email', 'fundednestsupport@gmail.com'],
        ['Telegram', '@fundednest'],
        ['Availability', '24/7 Support'],
        ['Response Time', 'Under 2 Hours']
      ],
      desc: 'Tap Email or Telegram below to connect directly with our 24/7 trader support team.',
      twoCol: true,
      actions: [
        {
          label: 'Email',
          svg: emailSvg,
          href: 'mailto:fundednestsupport@gmail.com?subject=FundedNest%20Support',
          bg: '#ccff00',
          color: '#000'
        },
        {
          label: 'Telegram',
          svg: telegramSvg,
          href: 'https://t.me/fundednest',
          external: true,
          bg: '#229ED9',
          color: '#fff'
        }
      ]
    });
  }

  global.FundedNestAuth = {
    API_BASE,
    apiFetch,
    getToken,
    getCurrentUser,
    refreshSession,
    fetchDashboard,
    submitPayoutRequest,
    register,
    login,
    requestPasswordReset,
    confirmPasswordReset,
    logout,
    requireAuth,
    setSelectedPlan,
    getSelectedPlan,
    openProfile,
    closeProfile,
    openFinanceModal,
    closeFinanceModal,
    openContactModal,
    syncMenuAuth
  };
})(window);
