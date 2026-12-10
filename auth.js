/**
 * Local authentication layer for FundedNest (localStorage-backed with in-memory fallback).
 * Designed as a clean interface so Firebase/Cloudflare auth can replace it later without changing UI code.
 */
(function (global) {
  const USERS_KEY = 'fn-users';
  const SESSION_KEY = 'fn-session';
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

  function getUsers() {
    const data = readStorage(USERS_KEY, {});
    return data && typeof data === 'object' ? data : {};
  }

  function getCurrentUser() {
    const email = normalizeEmail(readRaw(SESSION_KEY));
    if (!email) return null;
    const users = getUsers();
    const record = users[email];
    if (!record) {
      removeRaw(SESSION_KEY);
      return null;
    }
    return {
      email: email,
      name: record.name || email.split('@')[0],
      dob: record.dob || null,
      created: record.created || null
    };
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

  function register({ name, dob, email, pass }) {
    const cleanName = String(name || '').trim();
    const cleanDob = String(dob || '').trim();
    const cleanEmail = normalizeEmail(email);
    const password = String(pass || '');

    if (!cleanName) return { ok: false, error: 'Apna naam daalo.' };
    if (!cleanDob) return { ok: false, error: 'Apni birthday date select karo.' };
    if (!isValidDob(cleanDob)) return { ok: false, error: 'Sahi birthday date daalo.' };
    if (!isValidEmail(cleanEmail)) return { ok: false, error: 'Sahi email address daalo.' };
    if (password.length < 6) return { ok: false, error: 'Password kam se kam 6 characters ka hona chahiye.' };

    const users = getUsers();
    if (users[cleanEmail]) {
      return { ok: false, error: 'Ye email pehle se registered hai. Login karo.' };
    }

    users[cleanEmail] = {
      name: cleanName,
      dob: cleanDob,
      pass: password,
      created: Date.now()
    };
    writeStorage(USERS_KEY, users);
    writeRaw(SESSION_KEY, cleanEmail);

    return {
      ok: true,
      user: { email: cleanEmail, name: cleanName, dob: cleanDob, created: users[cleanEmail].created }
    };
  }

  function login({ email, pass }) {
    const cleanEmail = normalizeEmail(email);
    const password = String(pass || '');

    if (!isValidEmail(cleanEmail)) return { ok: false, error: 'Sahi email address daalo.' };
    if (password.length < 6) return { ok: false, error: 'Password kam se kam 6 characters ka hona chahiye.' };

    const users = getUsers();
    const record = users[cleanEmail];
    if (!record) {
      return { ok: false, error: 'Account nahi mila. Pehle Sign Up karo.' };
    }
    if (record.pass !== password) {
      return { ok: false, error: 'Galat password hai.' };
    }

    writeRaw(SESSION_KEY, cleanEmail);
    return {
      ok: true,
      user: {
        email: cleanEmail,
        name: record.name || cleanEmail.split('@')[0],
        dob: record.dob || null,
        created: record.created || null
      }
    };
  }

  function logout() {
    removeRaw(SESSION_KEY);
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
      '    <div style="display:flex;justify-content:space-between;font-size:13px"><span style="color:#666">Status</span><b style="color:#16a34a">Active Trader</b></div>' +
      '    <div id="profileDobRow" style="display:none;justify-content:space-between;font-size:13px"><span style="color:#666">Birthday</span><b id="profileDob"></b></div>' +
      '    <div style="display:flex;justify-content:space-between;font-size:13px"><span style="color:#666">Member Since</span><b id="profileSince"></b></div>' +
      '    <div id="profilePlanRow" style="display:none;justify-content:space-between;font-size:13px"><span style="color:#666">Selected Plan</span><b id="profilePlan"></b></div>' +
      '  </div>' +
      '  <button type="button" id="profileDashBtn" style="width:100%;padding:14px;border:none;border-radius:12px;background:#ccff00;color:#000;font-weight:800;cursor:pointer;font-size:15px;margin-bottom:10px">Open Dashboard →</button>' +
      '  <button type="button" id="profileLogoutBtn" style="width:100%;padding:12px;border:1px solid #ddd;border-radius:12px;background:#fff;color:#dc2626;font-weight:700;cursor:pointer;font-size:14px">Logout</button>' +
      '</div>';

    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeProfile();
    });
    modal.querySelector('#profileCloseBtn').addEventListener('click', closeProfile);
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

  function ensureFinanceModal() {
    let modal = global.document.getElementById('financeModal');
    if (modal) return modal;

    modal = global.document.createElement('div');
    modal.id = 'financeModal';
    modal.className = 'modal';
    modal.style.zIndex = '9999';
    modal.innerHTML =
      '<div class="modal-box">' +
      '  <button type="button" class="close" id="financeCloseBtn">✕</button>' +
      '  <div style="text-align:center;margin-bottom:14px">' +
      '    <div id="financeEmoji" style="font-size:34px"></div>' +
      '    <h3 id="financeTitle" style="margin:6px 0 4px"></h3>' +
      '    <p id="financeTag" class="small" style="color:#6d28d9;font-weight:700"></p>' +
      '  </div>' +
      '  <div id="financeRows" style="background:#f5f3ff;border-radius:16px;padding:14px;display:grid;gap:10px;margin-bottom:14px;font-size:13px"></div>' +
      '  <p id="financeDesc" class="small" style="color:#4b5563;line-height:1.55;margin-bottom:16px"></p>' +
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
      row.style.cssText = 'display:flex;justify-content:space-between;gap:8px';
      const k = global.document.createElement('span');
      k.style.color = '#666';
      k.textContent = pair[0];
      const v = global.document.createElement('b');
      v.style.color = '#1e1b4b';
      v.textContent = pair[1];
      row.appendChild(k);
      row.appendChild(v);
      rowsEl.appendChild(row);
    });

    modal.querySelector('#financeDesc').textContent = opts.desc;

    const actionsEl = modal.querySelector('#financeActions');
    actionsEl.innerHTML = '';
    actionsEl.style.cssText = opts.twoCol
      ? 'display:grid;grid-template-columns:1fr 1fr;gap:10px'
      : 'display:grid;gap:10px';

    opts.actions.forEach(function (act) {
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

  function openFinanceModal(kind, onUnauthenticated) {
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

    const configs = {
      withdrawal: {
        emoji: '💸',
        title: 'Withdrawal',
        tag: 'WITHDRAWAL REQUESTS',
        rows: [
          ['Trader', user.name],
          ['Withdrawable Balance', '$0.00'],
          ['Supported Methods', 'Crypto (USDT) / Binance'],
          ['Status', 'No Active Funded Account']
        ],
        desc: 'Withdrawal request bhejne ke liye pehle active funded account hona zaroori hai. Evaluation pass karne ya Instant Funding start karne ke baad aap yahan se withdrawal kar sakte hain.'
      },
      payout: {
        emoji: '💰',
        title: 'Payouts',
        tag: 'REWARD SPLIT & HISTORY',
        rows: [
          ['Trader', user.name],
          ['Reward Split', '90% Trader Share'],
          ['Processing Speed', 'Within Hours'],
          ['Payout History', 'No payouts yet']
        ],
        desc: 'FundedNest par qualifying trading days aur profit target complete karne ke baad aap 90% reward split ke saath payout claim kar sakte hain.'
      },
      certificate: {
        emoji: '📜',
        title: 'Certificate',
        tag: 'FUNDED TRADER CERTIFICATES',
        rows: [
          ['Trader', user.name],
          ['Earned Certificates', '0 Certificates'],
          ['Evaluation Status', 'Not Passed Yet'],
          ['Payout Certificate', 'Available after 1st Payout']
        ],
        desc: 'Evaluation pass karne ya apna pehla funded payout receive karne ke baad aapke verified FundedNest certificates yahan unlock honge.'
      }
    };

    const cfg = configs[kind] || configs.payout;
    renderSheet({
      emoji: cfg.emoji,
      title: cfg.title,
      tag: cfg.tag,
      rows: cfg.rows,
      desc: cfg.desc,
      actions: [
        {
          label: 'Start Evaluation →',
          onClick: function () {
            closeFinanceModal();
            global.location.href = 'programs.html';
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
      desc: 'Neeche Email ya Telegram button par touch karke aap direct hamari 24/7 support team se jud sakte hain.',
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
    getCurrentUser,
    register,
    login,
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
