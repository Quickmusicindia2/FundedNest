/**
 * Multi-step Pay with Crypto checkout flow for FundedNest.
 * Screens: 1) Before you proceed -> 2) Billing Details -> 3) Stablecoin (USDT/USDC) -> 4) Network -> 5) Demo Summary.
 */
(function (global) {
  const USDT_SVG =
    '<svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">' +
    '<polygon points="18,2 34,13 18,34 2,13" fill="#26A17B" fill-opacity="0.22"/>' +
    '<circle cx="18" cy="17" r="11" fill="#26A17B"/>' +
    '<path d="M12.5 12h11v2.3h-4.2v1.9c2.7.15 4.7.72 4.7 1.4 0 .68-2 1.25-4.7 1.4v4.5h-2.6V19c-2.7-.15-4.7-.72-4.7-1.4 0-.68 2-1.25 4.7-1.4v-1.9H12.5V12zm5.5 6.4c2.3 0 4-.34 4-.75s-1.7-.75-4-.75-4 .34-4 .75 1.7.75 4 .75z" fill="#fff"/>' +
    '</svg>';

  const USDC_SVG =
    '<svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">' +
    '<circle cx="18" cy="18" r="16" fill="#2775CA"/>' +
    '<path d="M14.3 9.7a9 9 0 0 0 0 16.6M21.7 9.7a9 9 0 0 1 0 16.6" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M18 11.2v1.6m0 10.4v1.6m2.5-9.5c0-1.1-.95-1.9-2.5-1.9-1.5 0-2.4.7-2.4 1.7 0 1.05.85 1.55 2.45 1.9 1.65.36 2.55.88 2.55 2.05 0 1.2-1.05 2.05-2.65 2.05-1.55 0-2.6-.75-2.75-1.95" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>' +
    '</svg>';

  const BINANCE_SVG =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
    '<path d="M12 2 6.8 7.2l1.9 1.9L12 5.8l3.3 3.3 1.9-1.9L12 2zm-7.2 7.2L2.9 11.1 4.8 13l1.9-1.9-1.9-1.9zm14.4 0-1.9 1.9 1.9 1.9 1.9-1.9-1.9-1.9zM12 9.2 9.2 12 12 14.8 14.8 12 12 9.2zm-3.3 5.7-1.9 1.9L12 22l5.2-5.2-1.9-1.9-3.3 3.3-3.3-3.3z"/>' +
    '</svg>';

  const STABLECOINS = {
    USDT: {
      label: 'Pay with USDT',
      svg: USDT_SVG,
      networks: ['BNB Chain']
    },
    USDC: {
      label: 'Pay with USDC',
      svg: USDC_SVG,
      networks: ['BNB Chain']
    }
  };

  const COUNTRIES = [
    'India',
    'United States',
    'United Kingdom',
    'United Arab Emirates',
    'Canada',
    'Australia',
    'Singapore',
    'Germany',
    'Other'
  ];

  const state = {
    prog: 'Instant',
    amt: 5000,
    plat: 'MetaTrader 5',
    fee: 49,
    terms: true,
    mailing: true,
    coupon: 'FNEST10',
    discount: 0,
    billing: {
      firstName: '',
      lastName: '',
      phone: '',
      street: '',
      apt: '',
      city: '',
      region: '',
      postal: '',
      country: 'India'
    },
    coin: 'USDT',
    network: '',
    billingLocked: false,
    userUid: null,
    addresses: { USDT: '', USDC: '' }
  };

  async function fetchUserBilling() {
    if (!global.FundedNestAuth || !global.FundedNestAuth.getToken || !global.FundedNestAuth.getToken()) {
      return;
    }
    try {
      const data = await global.FundedNestAuth.apiFetch('/api/billing', { method: 'GET' });
      if (data && data.ok) {
        state.userUid = data.uid || null;
        if (data.billingLocked && data.billing) {
          state.billing = Object.assign({}, state.billing, data.billing);
          state.billingLocked = true;
        }
      }
    } catch (e) {}
  }

  async function fetchCryptoAddresses() {
    try {
      const data = global.FundedNestAuth && global.FundedNestAuth.apiFetch
        ? await global.FundedNestAuth.apiFetch('/api/crypto-addresses', { method: 'GET' })
        : await (await global.fetch('https://fundednest.fundednestsupport.workers.dev/api/crypto-addresses')).json();
      if (data && data.ok && data.addresses) {
        state.addresses = {
          USDT: String(data.addresses.USDT || '').trim(),
          USDC: String(data.addresses.USDC || '').trim()
        };
      }
    } catch (e) {}
    return state.addresses;
  }

  function esc(v) {
    return String(v || '').replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function formatUsd(val) {
    const n = Math.round(Number(val || 0) * 100) / 100;
    return Number.isInteger(n) ? String(n) : n.toFixed(2);
  }

  function calcDiscount(fee, code) {
    return code ? Math.round(fee * 10) / 100 : 0;
  }

  function getTotalFee() {
    return formatUsd(Math.max(0, state.fee - state.discount));
  }

  function ensureModal() {
    let modal = global.document.getElementById('cryptoModal');
    if (modal) return modal;

    modal = global.document.createElement('div');
    modal.id = 'cryptoModal';
    modal.className = 'modal';
    modal.style.zIndex = '9999';
    modal.innerHTML = '<div class="modal-box crypto-modal-box" id="cryptoModalBox"></div>';
    modal.addEventListener('click', function (e) {
      if (e.target === modal) close();
    });
    global.document.body.appendChild(modal);
    return modal;
  }

  function close() {
    const modal = global.document.getElementById('cryptoModal');
    if (modal) {
      modal.classList.remove('show');
      modal.style.display = 'none';
    }
  }

  function headerHtml(title, subtitle) {
    return (
      '<div class="cr-head">' +
      '  <div>' +
      '    <h3 class="cr-title">' + title + '</h3>' +
      (subtitle ? '<p class="cr-sub">' + subtitle + '</p>' : '') +
      '  </div>' +
      '  <button type="button" class="cr-close" data-cr-close aria-label="Close">✕</button>' +
      '</div>'
    );
  }

  function bindClose(box) {
    const btn = box.querySelector('[data-cr-close]');
    if (btn) btn.addEventListener('click', close);
  }

  function renderBefore() {
    const box = ensureModal().querySelector('#cryptoModalBox');
    const continueLabel = state.discount > 0
      ? 'Continue • $' + getTotalFee() + ' (10% OFF)'
      : 'Continue • $' + getTotalFee() + ' →';

    box.innerHTML =
      headerHtml('Before you proceed', '') +
      '<p class="cr-muted" style="margin-bottom:14px">Please confirm the following to continue to payment:</p>' +
      '<label class="cr-check-card">' +
      '  <input type="checkbox" id="crTerms"' + (state.terms ? ' checked' : '') + '>' +
      '  <span>I accept the <a href="rules.html" class="cr-link">Terms &amp; Conditions</a></span>' +
      '</label>' +
      '<label class="cr-check-card">' +
      '  <input type="checkbox" id="crMailing"' + (state.mailing ? ' checked' : '') + '>' +
      '  <span>I accept to be part of the mailing list</span>' +
      '</label>' +
      '<div class="cr-label" style="margin:14px 0 8px">Coupon code <span class="cr-muted" style="font-weight:400">10% OFF ACTIVE</span></div>' +
      '<div class="cr-coupon-row">' +
      '  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1.5a1.5 1.5 0 0 0 0 3V15a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1.5a1.5 1.5 0 0 0 0-3V9z"/></svg>' +
      '  <input id="crCoupon" type="text" placeholder="Enter code (FNEST10)" value="' + esc(state.coupon) + '">' +
      '  <button type="button" id="crApplyCoupon" class="cr-apply-btn">Apply</button>' +
      '</div>' +
      '<p id="crCouponMsg" class="cr-err" style="min-height:16px;margin-top:6px;margin-bottom:8px"></p>' +
      '<p id="crBeforeErr" class="cr-err" style="min-height:18px;margin-top:6px"></p>' +
      '<button type="button" id="crBeforeNext" class="purple-btn" style="margin-top:6px">' + continueLabel + '</button>';

    bindClose(box);
    const termsEl = box.querySelector('#crTerms');
    const mailEl = box.querySelector('#crMailing');
    const nextBtn = box.querySelector('#crBeforeNext');
    const errEl = box.querySelector('#crBeforeErr');
    const couponInput = box.querySelector('#crCoupon');
    const applyBtn = box.querySelector('#crApplyCoupon');
    const couponMsg = box.querySelector('#crCouponMsg');

    function syncCouponUI() {
      const typed = couponInput.value.trim().toUpperCase();
      const isApplied = state.discount > 0 && typed === state.coupon;
      applyBtn.textContent = isApplied ? 'Applied ✓' : 'Apply';
      applyBtn.classList.toggle('applied', isApplied);
      if (state.discount > 0) {
        couponMsg.style.color = '#22c55e';
        couponMsg.textContent = state.coupon + ' applied: 10% OFF (-$' + formatUsd(state.discount) + ')';
        nextBtn.textContent = 'Continue • $' + getTotalFee() + ' (10% OFF)';
      } else {
        couponMsg.style.color = '#9ca3af';
        couponMsg.textContent = 'Use code FNEST10 for 10% OFF';
        nextBtn.textContent = 'Continue • $' + getTotalFee() + ' →';
      }
    }
    syncCouponUI();

    couponInput.addEventListener('input', function () {
      const typed = couponInput.value.trim().toUpperCase();
      const isApplied = state.discount > 0 && typed === state.coupon;
      applyBtn.textContent = isApplied ? 'Applied ✓' : 'Apply';
      applyBtn.classList.toggle('applied', isApplied);
    });

    applyBtn.addEventListener('click', function () {
      const code = couponInput.value.trim().toUpperCase();
      state.coupon = code;
      if (!code) {
        state.discount = 0;
        syncCouponUI();
        return;
      }
      if (code === 'FNEST10') {
        state.discount = calcDiscount(state.fee, code);
        syncCouponUI();
      } else {
        state.discount = 0;
        applyBtn.textContent = 'Apply';
        applyBtn.classList.remove('applied');
        couponMsg.style.color = '#f87171';
        couponMsg.textContent = 'Invalid coupon code — use FNEST10 for 10% OFF.';
        nextBtn.textContent = 'Continue • $' + getTotalFee() + ' →';
      }
    });

    nextBtn.addEventListener('click', function () {
      state.terms = termsEl.checked;
      state.mailing = mailEl.checked;
      if (!state.terms) {
        errEl.textContent = 'Please accept the Terms & Conditions to continue.';
        return;
      }
      renderBilling();
    });
  }

  function renderBilling() {
    const box = ensureModal().querySelector('#cryptoModalBox');
    const sub = 'FundedNest • ' + state.prog + ' • $' + getTotalFee();
    const b = state.billing;
    const locked = !!state.billingLocked;
    const roAttr = locked ? ' readonly style="opacity:.78;cursor:not-allowed"' : '';

    function field(id, label, req, val, type) {
      return (
        '<div class="cr-field">' +
        '  <label for="' + id + '">' + label + (req ? ' *' : '') + '</label>' +
        '  <input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val) + '"' + roAttr + '>' +
        '</div>'
      );
    }

    const countryOpts = COUNTRIES.map(function (c) {
      return '<option value="' + c + '"' + (b.country === c ? ' selected' : '') + '>' + c + '</option>';
    }).join('');

    box.innerHTML =
      headerHtml('Pay with crypto', sub) +
      '<div class="cr-divider"></div>' +
      '<div class="cr-scroll">' +
      '  <div class="cr-section-kicker">BILLING DETAILS</div>' +
      (locked
        ? '<p class="cr-muted" style="font-size:12px;color:#22c55e;margin-bottom:10px;font-weight:700">🔒 UID #' + esc(state.userUid || '') + ' Billing Details Locked (Same as your first order)</p>'
        : '') +
      field('crFirst', 'First name', true, b.firstName) +
      field('crLast', 'Last name', true, b.lastName) +
      field('crPhone', 'Phone number', true, b.phone, 'tel') +
      field('crStreet', 'Street address', true, b.street) +
      field('crApt', 'Apt, suite (optional)', false, b.apt) +
      field('crCity', 'City', true, b.city) +
      field('crRegion', 'State / region', true, b.region) +
      field('crPostal', 'Postal code', true, b.postal) +
      '  <div class="cr-field">' +
      '    <label for="crCountry">Country *</label>' +
      '    <select id="crCountry"' + (locked ? ' disabled style="opacity:.78;cursor:not-allowed"' : '') + '>' + countryOpts + '</select>' +
      '  </div>' +
      '  <p class="cr-muted" style="font-size:12px;margin:10px 0 4px">We collect this for your account records. Crypto is sent on the next screen.</p>' +
      '</div>' +
      '<p id="crBillErr" class="cr-err" style="min-height:18px;margin-top:6px"></p>' +
      '<div style="display:flex;gap:8px;margin-top:8px">' +
      '  <button type="button" id="crBillBack" class="cr-back-btn">← Back</button>' +
      '  <button type="button" id="crBillNext" class="purple-btn" style="flex:1">Continue →</button>' +
      '</div>';

    bindClose(box);
    box.querySelector('#crBillBack').addEventListener('click', renderBefore);
    box.querySelector('#crBillNext').addEventListener('click', function () {
      const next = {
        firstName: box.querySelector('#crFirst').value.trim(),
        lastName: box.querySelector('#crLast').value.trim(),
        phone: box.querySelector('#crPhone').value.trim(),
        street: box.querySelector('#crStreet').value.trim(),
        apt: box.querySelector('#crApt').value.trim(),
        city: box.querySelector('#crCity').value.trim(),
        region: box.querySelector('#crRegion').value.trim(),
        postal: box.querySelector('#crPostal').value.trim(),
        country: box.querySelector('#crCountry').value
      };
      state.billing = next;
      if (!next.firstName || !next.lastName || !next.phone || !next.street || !next.city || !next.region || !next.postal) {
        box.querySelector('#crBillErr').textContent = 'Please fill all required (*) billing fields.';
        return;
      }
      if (!state.billingLocked && global.FundedNestAuth && global.FundedNestAuth.apiFetch && global.FundedNestAuth.getToken && global.FundedNestAuth.getToken()) {
        global.FundedNestAuth.apiFetch('/api/billing', { method: 'POST', body: next })
          .then(function (r) { if (r && r.ok) state.billingLocked = true; })
          .catch(function () {});
      }
      renderStablecoins();
    });
  }

  function renderStablecoins() {
    const box = ensureModal().querySelector('#cryptoModalBox');
    const sub = 'FundedNest • ' + state.prog + ' • $' + getTotalFee();

    box.innerHTML =
      headerHtml('Pay with crypto', sub) +
      '<div class="cr-divider"></div>' +
      '<p class="cr-muted" style="margin-bottom:14px">Choose a stablecoin to pay with</p>' +
      '<div class="cr-coin-grid">' +
      '  <button type="button" class="cr-coin-card" data-coin="USDT">' +
      STABLECOINS.USDT.svg +
      '    <b>Pay with USDT</b>' +
      '    <span>BNB Chain</span>' +
      '  </button>' +
      '  <button type="button" class="cr-coin-card" data-coin="USDC">' +
      STABLECOINS.USDC.svg +
      '    <b>Pay with USDC</b>' +
      '    <span>BNB Chain</span>' +
      '  </button>' +
      '</div>' +
      '<button type="button" id="crCoinBack" class="cr-back-btn" style="margin-top:16px">← Back to Billing</button>';

    bindClose(box);
    box.querySelector('#crCoinBack').addEventListener('click', renderBilling);
    box.querySelectorAll('[data-coin]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.coin = btn.getAttribute('data-coin');
        renderNetworks();
      });
    });
  }

  function renderNetworks() {
    const box = ensureModal().querySelector('#cryptoModalBox');
    const sub = 'FundedNest • ' + state.prog + ' • $' + getTotalFee();
    const meta = STABLECOINS[state.coin] || STABLECOINS.USDT;

    const listHtml = meta.networks.map(function (net) {
      return (
        '<button type="button" class="cr-net-row" data-net="' + net + '">' +
        meta.svg +
        '  <div class="cr-net-info">' +
        '    <b>Binance • ' + net + '</b>' +
        '    <span>' + state.coin + ' (' + net + ') • Pay via Binance</span>' +
        '  </div>' +
        '  <span class="cr-arrow">→</span>' +
        '</button>'
      );
    }).join('');

    box.innerHTML =
      headerHtml('Pay with crypto', sub) +
      '<div class="cr-divider"></div>' +
      '<div class="cr-net-head">' +
      '  <button type="button" id="crNetBack" class="cr-back-btn">← Back</button>' +
      '  <span>' + meta.label + ' • choose network</span>' +
      '</div>' +
      '<div class="cr-net-list">' + listHtml + '</div>' +
      '<p id="crNetErr" class="cr-err" style="min-height:16px;margin-top:8px"></p>';

    bindClose(box);
    box.querySelector('#crNetBack').addEventListener('click', renderStablecoins);
    box.querySelectorAll('[data-net]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        state.network = btn.getAttribute('data-net');
        const arrow = btn.querySelector('.cr-arrow');
        const errEl = box.querySelector('#crNetErr');
        if (arrow) arrow.textContent = '...';
        btn.disabled = true;
        errEl.textContent = '';

        let orderId = null;
        await fetchCryptoAddresses();
        if (global.FundedNestAuth && global.FundedNestAuth.apiFetch) {
          try {
            const user = global.FundedNestAuth.getCurrentUser();
            const fullName = (state.billing.firstName + ' ' + state.billing.lastName).trim() || 'Trader';
            const res = await global.FundedNestAuth.apiFetch('/api/orders', {
              method: 'POST',
              body: {
                email: (user && user.email) || '',
                traderName: (user && user.name) || fullName,
                prog: state.prog,
                amt: state.amt,
                platform: state.plat,
                baseFee: state.fee,
                coupon: state.discount > 0 ? state.coupon : '',
                discount: state.discount,
                totalFee: Number(getTotalFee()),
                coin: state.coin,
                network: state.network,
                billing: state.billing
              }
            });
            if (res && res.ok) orderId = res.orderId;
          } catch (e) {}
        }

        renderConfirm(orderId);
      });
    });
  }

  function renderConfirm(orderId) {
    const box = ensureModal().querySelector('#cryptoModalBox');
    const meta = STABLECOINS[state.coin] || STABLECOINS.USDT;
    const total = getTotalFee();
    const sub = 'FundedNest • ' + state.prog + ' • $' + total;
    const fullName = (state.billing.firstName + ' ' + state.billing.lastName).trim();
    const walletAddr = (state.addresses && state.addresses[state.coin]) || '';

    box.innerHTML =
      headerHtml('Pay with crypto', sub) +
      '<div class="cr-divider"></div>' +
      '<div class="cr-net-head">' +
      '  <button type="button" id="crConfBack" class="cr-back-btn">← Back</button>' +
      '  <span>' + state.coin + ' on ' + state.network + '</span>' +
      '</div>' +
      '<div class="cr-confirm-box">' +
      meta.svg +
      '  <div style="font-size:18px;font-weight:800;margin-top:8px">$' + total + ' ' + state.coin + '</div>' +
      '  <div class="cr-muted" style="font-size:12px">Network: ' + state.network + (orderId ? ' • Order #' + esc(orderId) : '') + '</div>' +
      '</div>' +
      '<div class="cr-addr-card">' +
      '  <div class="cr-addr-label">' + state.coin + ' (' + esc(state.network) + ' / BEP20) DEPOSIT ADDRESS</div>' +
      (walletAddr
        ? '  <div class="cr-addr-row"><span id="crWalletAddr" class="cr-addr-val">' + esc(walletAddr) + '</span><button type="button" id="crCopyAddrBtn" class="cr-copy-btn">Copy</button></div>'
        : '  <div class="cr-muted" style="font-size:12px">Wallet address abhi Admin Panel se set nahi hua hai.</div>') +
      '</div>' +
      '<div class="cr-summary-list">' +
      '  <div><span>Program</span><b>' + state.prog + ' ($' + Number(state.amt).toLocaleString() + ')</b></div>' +
      '  <div><span>Platform</span><b>' + state.plat + '</b></div>' +
      '  <div><span>Coupon Discount</span><b>' + (state.discount > 0 ? esc(state.coupon) + ' (-$' + formatUsd(state.discount) + ')' : 'None') + '</b></div>' +
      '  <div><span>Billing</span><b>' + esc(fullName) + ' • ' + esc(state.billing.country) + '</b></div>' +
      '  <div><span>Status</span><b style="color:#facc15">' + (orderId ? 'Submitted • Pending Admin Approval' : 'Preview Saved') + '</b></div>' +
      '</div>' +
      (walletAddr
        ? '<button type="button" id="crBinanceBtn" class="cr-binance-btn">' + BINANCE_SVG + '<span>Open Binance &amp; Pay →</span></button>'
        : '') +
      '<p id="crPayHint" class="cr-muted" style="font-size:12px;text-align:center;margin:10px 0">' +
      (orderId
        ? 'Aapka order #' + esc(orderId) + ' D1 database mein save ho gaya hai. Address copy karke Binance se $' + total + ' ' + state.coin + ' (' + esc(state.network) + ') bhejein.'
        : 'Address copy karke Binance se payment bhejein.') +
      '</p>' +
      '<button type="button" id="crDoneBtn" class="purple-btn">Back to Dashboard →</button>';

    bindClose(box);
    box.querySelector('#crConfBack').addEventListener('click', renderNetworks);

    async function copyWalletAddress() {
      if (!walletAddr) return;
      const copyBtn = box.querySelector('#crCopyAddrBtn');
      try {
        if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.writeText) {
          await global.navigator.clipboard.writeText(walletAddr);
        }
      } catch (e) {}
      if (copyBtn) {
        copyBtn.textContent = 'Copied ✓';
        setTimeout(function () { copyBtn.textContent = 'Copy'; }, 2000);
      }
    }

    const copyBtnEl = box.querySelector('#crCopyAddrBtn');
    if (copyBtnEl) copyBtnEl.addEventListener('click', copyWalletAddress);

    const binanceBtnEl = box.querySelector('#crBinanceBtn');
    if (binanceBtnEl) {
      binanceBtnEl.addEventListener('click', async function () {
        await copyWalletAddress();
        const hintEl = box.querySelector('#crPayHint');
        if (hintEl) {
          hintEl.style.color = '#22c55e';
          hintEl.textContent = state.coin + ' address copy ho gaya! Binance app khul raha hai — Send/Withdraw mein paste karke ' + state.network + ' par bhejein.';
        }
        global.location.href = 'bnc://app.binance.com';
        setTimeout(function () {
          if (global.document && global.document.visibilityState === 'visible') {
            global.open('https://app.binance.com', '_blank', 'noopener');
          }
        }, 1200);
      });
    }

    box.querySelector('#crDoneBtn').addEventListener('click', function () {
      close();
      global.location.href = 'dashboard.html';
    });
  }

  function open(opts) {
    state.prog = (opts && opts.prog) || 'Instant';
    state.amt = Number((opts && opts.amt) || 5000);
    state.plat = (opts && opts.plat) || 'MetaTrader 5';
    state.fee = Number((opts && opts.fee) || 49);
    state.coupon = 'FNEST10';
    state.discount = calcDiscount(state.fee, state.coupon);

    if (global.FundedNestAuth) {
      const user = global.FundedNestAuth.getCurrentUser();
      if (user && user.name && !state.billing.firstName) {
        const parts = user.name.trim().split(/\s+/);
        state.billing.firstName = parts[0] || '';
        state.billing.lastName = parts.slice(1).join(' ');
      }
    }

    fetchCryptoAddresses();
    fetchUserBilling();
    const modal = ensureModal();
    renderBefore();
    modal.classList.add('show');
    modal.style.display = 'flex';
  }

  global.FundedNestCrypto = { open: open, close: close };
})(window);
