/**
 * FundedNest Cloudflare Worker API (D1-backed, no R2 / no card required).
 * Bindings required in Cloudflare Dashboard:
 *   - D1 Database binding: DB -> fundednest-db
 *   - Secret / Env variable: ADMIN_SECRET -> your strong admin password
 *   - Optional Secret for Forgot Password Email OTP:
 *     - BREVO_API_KEY (+ optional BREVO_SENDER_EMAIL, BREVO_SENDER_NAME) — works without custom domain
 *     - or RESEND_API_KEY (+ optional RESEND_FROM)
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Key'
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS }
  });
}

function toHex(buf) {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hashPassword(password, saltHex) {
  const salt = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    key,
    256
  );
  return { salt: toHex(salt), hash: toHex(bits) };
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(value)));
  return toHex(digest);
}

function generateOtp() {
  const num = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000;
  return String(num).padStart(6, '0');
}

function formatUid(id) {
  return id ? 999 + Number(id) : null;
}

async function pruneOldOrdersAndPayouts(env) {
  const cutoff = Date.now() - 3 * 24 * 60 * 60 * 1000;
  await Promise.all([
    env.DB.prepare('DELETE FROM orders WHERE created_at < ?').bind(cutoff).run(),
    env.DB.prepare('DELETE FROM payouts WHERE created_at < ?').bind(cutoff).run()
  ]);
}

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function buildOtpHtml(name, otp) {
  const safeName = escapeHtml(name || 'Trader');
  return (
    `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#0f172a;color:#f8fafc;border-radius:16px">` +
    `<h2 style="margin:0 0 12px;color:#ccff00">FundedNest Password Reset</h2>` +
    `<p style="margin:0 0 14px;color:#cbd5e1">Hi ${safeName}, your 6-digit password reset OTP code is below (valid for 10 minutes):</p>` +
    `<div style="font-size:32px;font-weight:900;letter-spacing:8px;text-align:center;padding:16px;background:#1e293b;border-radius:12px;color:#ccff00">${otp}</div>` +
    `<p style="margin:16px 0 0;font-size:12px;color:#94a3b8">If you did not request this password reset, you can safely ignore this email.</p>` +
    `</div>`
  );
}

async function sendOtpEmail(env, { to, name, otp }) {
  const subject = 'FundedNest Password Reset OTP: ' + otp;
  const html = buildOtpHtml(name, otp);

  if (env.BREVO_API_KEY) {
    const senderEmail = env.BREVO_SENDER_EMAIL || 'fundednestsupport@gmail.com';
    const senderName = env.BREVO_SENDER_NAME || 'FundedNest';
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'api-key': env.BREVO_API_KEY,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: to, name: name || 'Trader' }],
        subject,
        htmlContent: html
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data.message || 'Failed to send OTP email via Brevo.' };
    }
    return { ok: true, provider: 'brevo' };
  }

  if (env.RESEND_API_KEY) {
    const fromAddress = env.RESEND_FROM || 'FundedNest <onboarding@resend.dev>';
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + env.RESEND_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ from: fromAddress, to: [to], subject, html })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data.message || 'Failed to send OTP email via Resend.' };
    }
    return { ok: true, provider: 'resend' };
  }

  return { ok: false, error: 'Email OTP service is not configured (BREVO_API_KEY or RESEND_API_KEY).' };
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

async function getSessionUser(request, env) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;

  const now = Date.now();
  const row = await env.DB.prepare(
    'SELECT u.id, u.name, u.dob, u.email, u.banned, u.ban_reason, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?'
  )
    .bind(token, now)
    .first();

  if (!row) return null;
  if (Number(row.banned) === 1) {
    await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(row.id).run();
    return { token, user: row, banned: true };
  }
  return { token, user: row, banned: false };
}

async function getProgramsConfig(env) {
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'programs_config'").first();
  if (!row || !row.value) return null;
  try {
    return JSON.parse(row.value);
  } catch {
    return null;
  }
}

async function getCryptoAddresses(env) {
  const rows = await env.DB.prepare(
    "SELECT key, value FROM settings WHERE key IN ('usdt_bnb_address', 'usdc_bnb_address')"
  ).all();
  const map = {};
  (rows.results || []).forEach((r) => {
    map[r.key] = String(r.value || '').trim();
  });
  return {
    USDT: map.usdt_bnb_address || '',
    USDC: map.usdc_bnb_address || ''
  };
}

function isAdmin(request, env) {
  const secret = env.ADMIN_SECRET || '';
  if (!secret) return false;
  const provided = request.headers.get('X-Admin-Key') || '';
  return constantTimeEqual(provided, secret);
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (!env.DB) {
      return json({ ok: false, error: 'D1 database binding "DB" is not configured.' }, 500);
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const method = request.method;

    try {
      if (path === '/api/health' && method === 'GET') {
        return json({ ok: true, service: 'fundednest-api', d1: true });
      }

      // ===== TRADER AUTH =====
      if (path === '/api/auth/register' && method === 'POST') {
        const body = await readJson(request);
        if (!body) return json({ ok: false, error: 'Invalid JSON body' }, 400);

        const name = String(body.name || '').trim();
        const dob = String(body.dob || '').trim();
        const email = String(body.email || '').trim().toLowerCase();
        const pass = String(body.pass || '');

        if (!name) return json({ ok: false, error: 'Please enter your full name.' }, 400);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return json({ ok: false, error: 'Please select a valid date of birth.' }, 400);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: 'Please enter a valid email address.' }, 400);
        if (pass.length < 6) return json({ ok: false, error: 'Password must be at least 6 characters long.' }, 400);

        const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
        if (existing) return json({ ok: false, error: 'This email is already registered. Please log in.' }, 409);

        const { salt, hash } = await hashPassword(pass);
        const now = Date.now();
        const ins = await env.DB.prepare(
          'INSERT INTO users (name, dob, email, pass_hash, pass_salt, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        )
          .bind(name, dob, email, hash, salt, now)
          .run();

        const userId = ins.meta.last_row_id;
        const token = crypto.randomUUID() + '-' + toHex(crypto.getRandomValues(new Uint8Array(16)));
        await env.DB.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
          .bind(token, userId, now, now + 30 * 24 * 60 * 60 * 1000)
          .run();

        return json({ ok: true, token, user: { id: userId, uid: formatUid(userId), name, dob, email, created: now } });
      }

      if (path === '/api/auth/login' && method === 'POST') {
        const body = await readJson(request);
        if (!body) return json({ ok: false, error: 'Invalid JSON body' }, 400);

        const email = String(body.email || '').trim().toLowerCase();
        const pass = String(body.pass || '');
        const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
        if (!user) return json({ ok: false, error: 'Account not found. Please Sign Up first.' }, 401);
        if (Number(user.banned) === 1) {
          await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id).run();
          return json({
            ok: false,
            banned: true,
            error: 'Your account has been banned.' + (user.ban_reason ? ' Reason: ' + user.ban_reason : '')
          }, 403);
        }

        const check = await hashPassword(pass, user.pass_salt);
        if (!constantTimeEqual(check.hash, user.pass_hash)) {
          return json({ ok: false, error: 'Incorrect password.' }, 401);
        }

        const now = Date.now();
        const token = crypto.randomUUID() + '-' + toHex(crypto.getRandomValues(new Uint8Array(16)));
        await env.DB.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
          .bind(token, user.id, now, now + 30 * 24 * 60 * 60 * 1000)
          .run();

        return json({
          ok: true,
          token,
          user: { id: user.id, uid: formatUid(user.id), name: user.name, dob: user.dob, email: user.email, created: user.created_at }
        });
      }

      if (path === '/api/auth/logout' && method === 'POST') {
        const session = await getSessionUser(request, env);
        if (session) {
          await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(session.token).run();
        }
        return json({ ok: true });
      }

      if (path === '/api/auth/me' && method === 'GET') {
        const session = await getSessionUser(request, env);
        if (!session) return json({ ok: false, error: 'Unauthorized' }, 401);
        if (session.banned) return json({ ok: false, banned: true, error: 'Your account has been banned.' }, 403);
        const u = session.user;
        return json({ ok: true, user: { id: u.id, uid: formatUid(u.id), name: u.name, dob: u.dob, email: u.email, created: u.created_at } });
      }

      if (path === '/api/auth/forgot-password' && method === 'POST') {
        const body = await readJson(request);
        if (!body) return json({ ok: false, error: 'Invalid JSON body' }, 400);

        const email = String(body.email || '').trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return json({ ok: false, error: 'Please enter a valid email address.' }, 400);
        }

        const user = await env.DB.prepare('SELECT id, name, banned FROM users WHERE email = ?').bind(email).first();
        if (!user) {
          return json({ ok: false, error: 'No account found with this email. Please Sign Up first.' }, 404);
        }
        if (Number(user.banned) === 1) {
          return json({ ok: false, banned: true, error: 'This account has been banned.' }, 403);
        }

        if (!env.BREVO_API_KEY && !env.RESEND_API_KEY) {
          return json({
            ok: false,
            error: 'Email OTP service is not configured in Cloudflare Worker.'
          }, 500);
        }

        const otp = generateOtp();
        const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
        const otpHash = salt + ':' + (await sha256Hex(salt + ':' + otp));
        const now = Date.now();
        const expiresAt = now + 10 * 60 * 1000;

        await env.DB.prepare('DELETE FROM password_resets WHERE email = ?').bind(email).run();
        await env.DB.prepare(
          'INSERT INTO password_resets (email, otp_hash, expires_at, created_at) VALUES (?, ?, ?, ?)'
        )
          .bind(email, otpHash, expiresAt, now)
          .run();

        const sendRes = await sendOtpEmail(env, { to: email, name: user.name, otp });
        if (!sendRes.ok) {
          await env.DB.prepare('DELETE FROM password_resets WHERE email = ?').bind(email).run();
          return json({ ok: false, error: sendRes.error }, 502);
        }

        return json({ ok: true, message: 'A 6-digit OTP has been sent to your email.' });
      }

      if (path === '/api/auth/reset-password' && method === 'POST') {
        const body = await readJson(request);
        if (!body) return json({ ok: false, error: 'Invalid JSON body' }, 400);

        const email = String(body.email || '').trim().toLowerCase();
        const otp = String(body.otp || '').trim();
        const newPass = String(body.newPass || '');

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return json({ ok: false, error: 'Please enter a valid email address.' }, 400);
        }
        if (!/^\d{6}$/.test(otp)) {
          return json({ ok: false, error: 'Please enter a valid 6-digit OTP.' }, 400);
        }
        if (newPass.length < 6) {
          return json({ ok: false, error: 'New password must be at least 6 characters long.' }, 400);
        }

        const resetRow = await env.DB.prepare(
          'SELECT id, otp_hash, expires_at FROM password_resets WHERE email = ? ORDER BY id DESC LIMIT 1'
        )
          .bind(email)
          .first();

        if (!resetRow || resetRow.expires_at <= Date.now()) {
          return json({ ok: false, error: 'OTP has expired or is invalid. Please request a new OTP.' }, 400);
        }

        const parts = String(resetRow.otp_hash || '').split(':');
        if (parts.length !== 2) {
          return json({ ok: false, error: 'Invalid OTP record. Please request a new OTP.' }, 400);
        }

        const expectedHash = await sha256Hex(parts[0] + ':' + otp);
        if (!constantTimeEqual(expectedHash, parts[1])) {
          return json({ ok: false, error: 'Incorrect OTP. Please check the 6-digit code sent to your email.' }, 400);
        }

        const user = await env.DB.prepare('SELECT id, banned FROM users WHERE email = ?').bind(email).first();
        if (!user) {
          return json({ ok: false, error: 'Account not found.' }, 404);
        }
        if (Number(user.banned) === 1) {
          return json({ ok: false, banned: true, error: 'This account has been banned.' }, 403);
        }

        const { salt, hash } = await hashPassword(newPass);
        await env.DB.prepare('UPDATE users SET pass_hash = ?, pass_salt = ? WHERE id = ?')
          .bind(hash, salt, user.id)
          .run();
        await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id).run();
        await env.DB.prepare('DELETE FROM password_resets WHERE email = ?').bind(email).run();

        return json({ ok: true, message: 'Password reset successful! Please log in with your new password.' });
      }

      // ===== TRADER ORDERS, DASHBOARD & PAYOUTS =====
      if (path === '/api/programs' && method === 'GET') {
        const programs = await getProgramsConfig(env);
        return json({ ok: true, programs });
      }

      if (path === '/api/crypto-addresses' && method === 'GET') {
        const addresses = await getCryptoAddresses(env);
        return json({
          ok: true,
          addresses,
          locked: { USDT: !!addresses.USDT, USDC: !!addresses.USDC }
        });
      }

      if (path === '/api/billing' && method === 'GET') {
        const session = await getSessionUser(request, env);
        if (!session) return json({ ok: false, error: 'Unauthorized' }, 401);
        if (session.banned) return json({ ok: false, banned: true, error: 'Your account has been banned.' }, 403);
        const row = await env.DB.prepare('SELECT billing_json, locked_wallet FROM users WHERE id = ?')
          .bind(session.user.id)
          .first();
        let billing = null;
        try {
          const parsed = row && row.billing_json ? JSON.parse(row.billing_json) : null;
          if (parsed && (parsed.street || parsed.phone || parsed.firstName)) billing = parsed;
        } catch {}
        return json({
          ok: true,
          uid: formatUid(session.user.id),
          billing,
          billingLocked: !!billing,
          lockedWallet: (row && row.locked_wallet) || ''
        });
      }

      if (path === '/api/billing' && method === 'POST') {
        const session = await getSessionUser(request, env);
        if (!session) return json({ ok: false, error: 'Unauthorized' }, 401);
        if (session.banned) return json({ ok: false, banned: true, error: 'Your account has been banned.' }, 403);
        const body = await readJson(request);
        if (!body) return json({ ok: false, error: 'Invalid JSON body' }, 400);

        const existing = await env.DB.prepare('SELECT billing_json FROM users WHERE id = ?')
          .bind(session.user.id)
          .first();
        if (existing && existing.billing_json) {
          try {
            const prev = JSON.parse(existing.billing_json);
            if (prev && (prev.street || prev.phone || prev.firstName)) {
              return json({ ok: true, uid: formatUid(session.user.id), billing: prev, locked: true });
            }
          } catch {}
        }

        const billingJson = JSON.stringify({
          firstName: String(body.firstName || '').trim(),
          lastName: String(body.lastName || '').trim(),
          phone: String(body.phone || '').trim(),
          street: String(body.street || '').trim(),
          apt: String(body.apt || '').trim(),
          city: String(body.city || '').trim(),
          region: String(body.region || '').trim(),
          postal: String(body.postal || '').trim(),
          country: String(body.country || '').trim()
        });

        await env.DB.prepare('UPDATE users SET billing_json = ? WHERE id = ?')
          .bind(billingJson, session.user.id)
          .run();

        return json({ ok: true, uid: formatUid(session.user.id), locked: true });
      }

      if (path === '/api/orders' && method === 'POST') {
        const body = await readJson(request);
        if (!body) return json({ ok: false, error: 'Invalid JSON body' }, 400);

        const session = await getSessionUser(request, env);
        if (session && session.banned) {
          return json({ ok: false, banned: true, error: 'Your account has been banned.' }, 403);
        }
        const email = String((session && session.user.email) || body.email || '').trim().toLowerCase();
        const traderName = String((session && session.user.name) || body.traderName || '').trim();
        if (!email || !traderName) return json({ ok: false, error: 'Trader name and email required.' }, 400);
        const userRow = await env.DB.prepare('SELECT id, banned, billing_json FROM users WHERE email = ?').bind(email).first();
        if (userRow && Number(userRow.banned) === 1) {
          return json({ ok: false, banned: true, error: 'This account has been banned.' }, 403);
        }

        const now = Date.now();
        let lockedBillingJson = null;
        if (userRow && userRow.billing_json) {
          try {
            const prev = JSON.parse(userRow.billing_json);
            if (prev && (prev.street || prev.phone || prev.firstName)) {
              lockedBillingJson = userRow.billing_json;
            }
          } catch {}
        }
        const incomingBillingJson = JSON.stringify(body.billing || {});
        const finalBillingJson = lockedBillingJson || incomingBillingJson;
        const targetUid = session ? session.user.id : (userRow ? userRow.id : null);

        const ins = await env.DB.prepare(
          'INSERT INTO orders (user_id, email, trader_name, prog, amt, platform, base_fee, coupon, discount, total_fee, coin, network, billing_json, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
          .bind(
            targetUid,
            email,
            traderName,
            String(body.prog || 'Instant'),
            Number(body.amt || 5000),
            String(body.platform || 'MetaTrader 5'),
            Number(body.baseFee || 49),
            String(body.coupon || ''),
            Number(body.discount || 0),
            Number(body.totalFee || 44.1),
            String(body.coin || 'USDT'),
            String(body.network || 'BNB Chain'),
            finalBillingJson,
            'pending',
            now
          )
          .run();

        if (targetUid && !lockedBillingJson && body.billing && body.billing.street) {
          await env.DB.prepare('UPDATE users SET billing_json = ? WHERE id = ?')
            .bind(incomingBillingJson, targetUid)
            .run();
        }

        return json({ ok: true, orderId: ins.meta.last_row_id, status: 'pending' });
      }

      if (path === '/api/dashboard' && method === 'GET') {
        const session = await getSessionUser(request, env);
        if (!session) return json({ ok: false, error: 'Unauthorized' }, 401);
        if (session.banned) return json({ ok: false, banned: true, error: 'Your account has been banned.' }, 403);

        const uid = session.user.id;
        const [accounts, orders, payouts, certificates, trades, uExtra] = await Promise.all([
          env.DB.prepare('SELECT * FROM accounts WHERE user_id = ? ORDER BY id DESC').bind(uid).all(),
          env.DB.prepare('SELECT id, prog, amt, platform, total_fee, coin, network, status, created_at FROM orders WHERE user_id = ? ORDER BY id DESC').bind(uid).all(),
          env.DB.prepare('SELECT * FROM payouts WHERE user_id = ? ORDER BY id DESC').bind(uid).all(),
          env.DB.prepare('SELECT * FROM certificates WHERE user_id = ? ORDER BY id DESC').bind(uid).all(),
          env.DB.prepare('SELECT * FROM trades WHERE user_id = ? ORDER BY id DESC').bind(uid).all().catch(() => ({ results: [] })),
          env.DB.prepare('SELECT locked_wallet FROM users WHERE id = ?').bind(uid).first()
        ]);

        return json({
          ok: true,
          accounts: accounts.results || [],
          orders: orders.results || [],
          payouts: payouts.results || [],
          certificates: certificates.results || [],
          trades: trades.results || [],
          lockedWallet: (uExtra && uExtra.locked_wallet) || ''
        });
      }

      const tradeCloseMatch = path.match(/^\/api\/accounts\/(\d+)\/trade$/);
      if (tradeCloseMatch && method === 'POST') {
        const session = await getSessionUser(request, env);
        if (!session) return json({ ok: false, error: 'Unauthorized' }, 401);
        if (session.banned) return json({ ok: false, banned: true, error: 'Your account has been banned.' }, 403);

        const accId = Number(tradeCloseMatch[1]);
        const body = await readJson(request);
        if (!body) return json({ ok: false, error: 'Invalid JSON body' }, 400);

        const acc = await env.DB.prepare('SELECT * FROM accounts WHERE id = ? AND user_id = ?')
          .bind(accId, session.user.id)
          .first();
        if (!acc) return json({ ok: false, error: 'Account not found.' }, 404);
        if (acc.status !== 'active') return json({ ok: false, error: 'Account is not active.' }, 400);

        const symbol = String(body.symbol || 'BTCUSDT').trim().toUpperCase();
        const side = String(body.side || 'BUY').trim().toUpperCase() === 'SELL' ? 'SELL' : 'BUY';
        const sizeUsd = Number(body.sizeUsd || 0);
        const entryPrice = Number(body.entryPrice || 0);
        const closePrice = Number(body.closePrice || 0);

        if (!(sizeUsd > 0) || sizeUsd > Number(acc.account_size || 100000) * 2) {
          return json({ ok: false, error: 'Invalid trade size.' }, 400);
        }
        if (!(entryPrice > 0) || !(closePrice > 0)) {
          return json({ ok: false, error: 'Invalid entry/close price.' }, 400);
        }

        const rawPct = side === 'BUY'
          ? (closePrice - entryPrice) / entryPrice
          : (entryPrice - closePrice) / entryPrice;
        const pnl = Math.round(sizeUsd * rawPct * 100) / 100;
        const newBalance = Math.max(0, Math.round((Number(acc.balance) + pnl) * 100) / 100);
        const now = Date.now();

        let ins;
        try {
          ins = await env.DB.prepare(
            'INSERT INTO trades (user_id, account_id, symbol, side, size_usd, entry_price, close_price, pnl, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
          )
            .bind(session.user.id, acc.id, symbol, side, sizeUsd, entryPrice, closePrice, pnl, now)
            .run();
        } catch (e) {
          return json({ ok: false, error: 'Trades table is missing. Please run the latest schema.sql on your D1 database.' }, 500);
        }

        await env.DB.prepare('UPDATE accounts SET balance = ? WHERE id = ?')
          .bind(newBalance, acc.id)
          .run();

        return json({
          ok: true,
          balance: newBalance,
          pnl,
          trade: {
            id: ins.meta.last_row_id,
            account_id: acc.id,
            symbol,
            side,
            size_usd: sizeUsd,
            entry_price: entryPrice,
            close_price: closePrice,
            pnl,
            created_at: now
          }
        });
      }

      if (path === '/api/payouts' && method === 'POST') {
        const session = await getSessionUser(request, env);
        if (!session) return json({ ok: false, error: 'Unauthorized' }, 401);
        if (session.banned) return json({ ok: false, banned: true, error: 'Your account has been banned.' }, 403);

        const body = await readJson(request);
        if (!body) return json({ ok: false, error: 'Invalid JSON body' }, 400);
        const recipientName = String(body.recipientName || session.user.name || '').trim();
        const amount = Number(body.amount || 0);
        const coin = String(body.coin || '').trim().toUpperCase();
        const methodName = coin === 'USDT' || coin === 'USDC'
          ? coin + ' (BNB Chain)'
          : String(body.method || 'USDT (BNB Chain)').trim();
        let wallet = String(body.wallet || '').trim();

        if (!recipientName) return json({ ok: false, error: 'Please enter your full name.' }, 400);
        if (amount <= 0) return json({ ok: false, error: 'Withdrawal amount must be greater than $0.' }, 400);

        const userWalletRow = await env.DB.prepare('SELECT locked_wallet FROM users WHERE id = ?')
          .bind(session.user.id)
          .first();
        const lockedWallet = (userWalletRow && userWalletRow.locked_wallet) || '';
        if (lockedWallet) {
          if (wallet && wallet.toLowerCase() !== lockedWallet.toLowerCase()) {
            return json({
              ok: false,
              error: 'Your BNB Chain wallet is locked to UID #' + formatUid(session.user.id) + ' (' + lockedWallet + ').'
            }, 403);
          }
          wallet = lockedWallet;
        } else {
          if (wallet.length < 20 || wallet.length > 128 || /\s/.test(wallet)) {
            return json({ ok: false, error: 'Please enter a valid BNB Chain (BEP20) wallet address.' }, 400);
          }
        }

        const activeAcc = await env.DB.prepare(
          "SELECT id FROM accounts WHERE user_id = ? AND status = 'active' LIMIT 1"
        )
          .bind(session.user.id)
          .first();
        if (!activeAcc) {
          return json({ ok: false, error: 'An active funded account is required to request a withdrawal.' }, 400);
        }

        if (!lockedWallet) {
          await env.DB.prepare('UPDATE users SET locked_wallet = ? WHERE id = ?')
            .bind(wallet, session.user.id)
            .run();
        }

        const accountId = body.accountId ? Number(body.accountId) : activeAcc.id;
        const ins = await env.DB.prepare(
          'INSERT INTO payouts (user_id, account_id, recipient_name, amount, method, wallet_address, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
          .bind(session.user.id, accountId, recipientName, amount, methodName, wallet, 'pending', Date.now())
          .run();

        return json({ ok: true, payoutId: ins.meta.last_row_id, status: 'pending', lockedWallet: wallet });
      }

      // ===== ADMIN API (Protected by ADMIN_SECRET) =====
      if (path.startsWith('/api/admin')) {
        if (!env.ADMIN_SECRET) {
          return json({ ok: false, error: 'ADMIN_SECRET is not set on the Worker.' }, 500);
        }
        if (!isAdmin(request, env)) {
          return json({ ok: false, error: 'Invalid Admin Secret Key.' }, 401);
        }

        if (path === '/api/admin/overview' && method === 'GET') {
          await pruneOldOrdersAndPayouts(env);
          const [users, orders, accounts, payouts, certificates, addresses, programsConfig] = await Promise.all([
            env.DB.prepare('SELECT id, (999 + id) AS uid, name, dob, email, billing_json, locked_wallet, banned, ban_reason, created_at FROM users ORDER BY id DESC').all(),
            env.DB.prepare('SELECT o.*, (999 + COALESCE(o.user_id, u.id)) AS user_uid FROM orders o LEFT JOIN users u ON u.id = o.user_id OR LOWER(u.email) = LOWER(o.email) ORDER BY o.id DESC').all(),
            env.DB.prepare('SELECT a.*, u.name AS trader_name, u.email AS trader_email, (999 + u.id) AS user_uid FROM accounts a JOIN users u ON u.id = a.user_id ORDER BY a.id DESC').all(),
            env.DB.prepare('SELECT p.*, u.name AS trader_name, u.email AS trader_email, (999 + u.id) AS user_uid FROM payouts p JOIN users u ON u.id = p.user_id ORDER BY p.id DESC').all(),
            env.DB.prepare('SELECT c.*, u.name AS trader_name, u.email AS trader_email, (999 + u.id) AS user_uid FROM certificates c JOIN users u ON u.id = c.user_id ORDER BY c.id DESC').all(),
            getCryptoAddresses(env),
            getProgramsConfig(env)
          ]);
          const userRows = users.results || [];
          const orderRows = orders.results || [];
          const billingDetails = [];

          orderRows.forEach((o) => {
            try {
              const b = JSON.parse(o.billing_json || '{}');
              if (b && (b.street || b.phone || b.firstName)) {
                billingDetails.push({
                  source: 'order',
                  order_id: o.id,
                  user_uid: o.user_uid || null,
                  name: [b.firstName, b.lastName].filter(Boolean).join(' ') || o.trader_name,
                  email: o.email,
                  phone: b.phone || '',
                  street: b.street || '',
                  apt: b.apt || '',
                  city: b.city || '',
                  region: b.region || '',
                  postal: b.postal || '',
                  country: b.country || '',
                  prog: o.prog,
                  amt: o.amt,
                  created_at: o.created_at
                });
              }
            } catch {}
          });

          userRows.forEach((u) => {
            if (!u.billing_json) return;
            try {
              const b = JSON.parse(u.billing_json);
              const alreadyListed = billingDetails.some((d) => d.user_uid === u.uid);
              if (!alreadyListed && b && (b.street || b.phone || b.firstName)) {
                billingDetails.push({
                  source: 'profile',
                  order_id: null,
                  user_uid: u.uid,
                  name: [b.firstName, b.lastName].filter(Boolean).join(' ') || u.name,
                  email: u.email,
                  phone: b.phone || '',
                  street: b.street || '',
                  apt: b.apt || '',
                  city: b.city || '',
                  region: b.region || '',
                  postal: b.postal || '',
                  country: b.country || '',
                  prog: 'Saved Billing',
                  amt: 0,
                  created_at: u.created_at
                });
              }
            } catch {}
          });

          return json({
            ok: true,
            users: userRows,
            orders: orderRows,
            accounts: accounts.results || [],
            payouts: payouts.results || [],
            certificates: certificates.results || [],
            billingDetails,
            addresses,
            addressLocks: { USDT: !!addresses.USDT, USDC: !!addresses.USDC },
            programsConfig
          });
        }

        if (path === '/api/admin/programs' && method === 'POST') {
          const body = await readJson(request);
          if (!body || !body.programs || typeof body.programs !== 'object') {
            return json({ ok: false, error: 'Valid programs config object required.' }, 400);
          }
          const requiredProgs = ['Instant', 'One-Step', 'Two-Step'];
          const requiredSizes = ['5000', '10000', '25000', '50000', '100000'];
          for (const pName of requiredProgs) {
            const pObj = body.programs[pName];
            if (!pObj) return json({ ok: false, error: pName + ' data missing.' }, 400);
            for (const sz of requiredSizes) {
              if (!pObj[sz] || Number(pObj[sz].fee) <= 0 || !Array.isArray(pObj[sz].rows)) {
                return json({ ok: false, error: pName + ' $' + sz + ' fee/rules invalid.' }, 400);
              }
            }
          }
          await env.DB.prepare(
            'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at'
          )
            .bind('programs_config', JSON.stringify(body.programs), Date.now())
            .run();
          return json({ ok: true, programsConfig: body.programs });
        }

        if (path === '/api/admin/users/ban' && method === 'POST') {
          const body = await readJson(request);
          if (!body) return json({ ok: false, error: 'Invalid JSON' }, 400);
          const banFlag = body.banned ? 1 : 0;
          const reason = String(body.reason || '').trim();
          let targetUser = null;

          if (body.uid !== undefined && body.uid !== null && String(body.uid).trim() !== '') {
            const uidNum = Number(String(body.uid).replace(/[^0-9]/g, ''));
            const dbId = uidNum >= 1000 ? uidNum - 999 : uidNum;
            if (dbId > 0) {
              targetUser = await env.DB.prepare('SELECT id, name, email FROM users WHERE id = ?').bind(dbId).first();
            }
          } else if (body.email) {
            const em = String(body.email).trim().toLowerCase();
            targetUser = await env.DB.prepare('SELECT id, name, email FROM users WHERE email = ?').bind(em).first();
          }

          if (!targetUser) {
            return json({ ok: false, error: 'No user found with this UID.' }, 404);
          }

          await env.DB.prepare('UPDATE users SET banned = ?, ban_reason = ? WHERE id = ?')
            .bind(banFlag, banFlag ? reason : '', targetUser.id)
            .run();
          if (banFlag === 1) {
            await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(targetUser.id).run();
          }
          return json({ ok: true, uid: formatUid(targetUser.id), banned: banFlag === 1 });
        }

        if (path === '/api/admin/users/wallet' && method === 'POST') {
          const body = await readJson(request);
          if (!body) return json({ ok: false, error: 'Invalid JSON' }, 400);
          const uidNum = Number(String(body.uid || '').replace(/[^0-9]/g, ''));
          const dbId = uidNum >= 1000 ? uidNum - 999 : uidNum;
          const wallet = String(body.wallet || '').trim();
          if (!(dbId > 0)) return json({ ok: false, error: 'Please enter a valid User UID.' }, 400);
          if (wallet && (wallet.length < 20 || wallet.length > 128 || /\s/.test(wallet))) {
            return json({ ok: false, error: 'Please enter a valid BNB Chain (BEP20) wallet address.' }, 400);
          }
          const user = await env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(dbId).first();
          if (!user) return json({ ok: false, error: 'No user found for this UID.' }, 404);
          await env.DB.prepare('UPDATE users SET locked_wallet = ? WHERE id = ?')
            .bind(wallet, user.id)
            .run();
          return json({ ok: true, uid: formatUid(user.id), lockedWallet: wallet });
        }

        if (path === '/api/admin/crypto-addresses' && method === 'POST') {
          const body = await readJson(request);
          if (!body) return json({ ok: false, error: 'Invalid JSON body' }, 400);

          const nextUsdt = String(body.usdtAddress || '').trim();
          const nextUsdc = String(body.usdcAddress || '').trim();
          const isValidWallet = (addr) => addr.length >= 20 && addr.length <= 128 && !/\s/.test(addr);

          if (!nextUsdt && !nextUsdc) {
            return json({ ok: false, error: 'Please enter at least one valid wallet address.' }, 400);
          }

          const now = Date.now();
          if (nextUsdt) {
            if (!isValidWallet(nextUsdt)) {
              return json({ ok: false, error: 'Please enter a valid USDT (BNB Chain) wallet address.' }, 400);
            }
            await env.DB.prepare(
              'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at'
            )
              .bind('usdt_bnb_address', nextUsdt, now)
              .run();
          }

          if (nextUsdc) {
            if (!isValidWallet(nextUsdc)) {
              return json({ ok: false, error: 'Please enter a valid USDC (BNB Chain) wallet address.' }, 400);
            }
            await env.DB.prepare(
              'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at'
            )
              .bind('usdc_bnb_address', nextUsdc, now)
              .run();
          }

          const updated = await getCryptoAddresses(env);
          return json({
            ok: true,
            addresses: updated,
            addressLocks: { USDT: !!updated.USDT, USDC: !!updated.USDC }
          });
        }

        const orderApproveMatch = path.match(/^\/api\/admin\/orders\/(\d+)\/approve$/);
        if (orderApproveMatch && method === 'POST') {
          const orderId = Number(orderApproveMatch[1]);
          const order = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first();
          if (!order) return json({ ok: false, error: 'Order not found' }, 404);
          if (order.status === 'approved') return json({ ok: true, already: true });

          await env.DB.prepare('UPDATE orders SET status = ? WHERE id = ?').bind('approved', orderId).run();
          let uid = order.user_id;
          if (!uid) {
            const u = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(order.email).first();
            uid = u ? u.id : null;
          }
          if (uid) {
            const dailyLoss = order.prog === 'Two-Step' || order.prog === 'One-Step' ? 5 : 3;
            await env.DB.prepare(
              'INSERT INTO accounts (user_id, order_id, prog, account_size, platform, balance, daily_loss_pct, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )
              .bind(uid, orderId, order.prog, order.amt, order.platform, order.amt, dailyLoss, 'active', Date.now())
              .run();
          }
          return json({ ok: true });
        }

        const orderRejectMatch = path.match(/^\/api\/admin\/orders\/(\d+)\/reject$/);
        if (orderRejectMatch && method === 'POST') {
          const orderId = Number(orderRejectMatch[1]);
          await env.DB.prepare('UPDATE orders SET status = ? WHERE id = ?').bind('rejected', orderId).run();
          return json({ ok: true });
        }

        const accountUpdateMatch = path.match(/^\/api\/admin\/accounts\/(\d+)\/update$/);
        if (accountUpdateMatch && method === 'POST') {
          const accId = Number(accountUpdateMatch[1]);
          const body = await readJson(request);
          if (!body) return json({ ok: false, error: 'Invalid JSON' }, 400);
          await env.DB.prepare('UPDATE accounts SET balance = ?, status = ? WHERE id = ?')
            .bind(Number(body.balance || 0), String(body.status || 'active'), accId)
            .run();
          return json({ ok: true });
        }

        const accountDeleteMatch = path.match(/^\/api\/admin\/accounts\/(\d+)\/delete$/);
        if (accountDeleteMatch && method === 'POST') {
          const accId = Number(accountDeleteMatch[1]);
          await env.DB.prepare('DELETE FROM accounts WHERE id = ?').bind(accId).run();
          return json({ ok: true });
        }

        const payoutStatusMatch = path.match(/^\/api\/admin\/payouts\/(\d+)\/status$/);
        if (payoutStatusMatch && method === 'POST') {
          const payoutId = Number(payoutStatusMatch[1]);
          const body = await readJson(request);
          if (!body) return json({ ok: false, error: 'Invalid JSON' }, 400);
          const nextStatus = String(body.status || 'paid').trim().toLowerCase();
          if (!['pending', 'approved', 'paid', 'rejected'].includes(nextStatus)) {
            return json({ ok: false, error: 'Invalid payout status' }, 400);
          }
          await env.DB.prepare('UPDATE payouts SET status = ? WHERE id = ?')
            .bind(nextStatus, payoutId)
            .run();
          return json({ ok: true, status: nextStatus });
        }

        if (path === '/api/admin/certificates' && method === 'POST') {
          const body = await readJson(request);
          if (!body) return json({ ok: false, error: 'Invalid JSON' }, 400);
          const email = String(body.email || '').trim().toLowerCase();
          const user = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
          if (!user) return json({ ok: false, error: 'Trader email not found.' }, 404);
          await env.DB.prepare(
            'INSERT INTO certificates (user_id, title, prog, amount, issued_at) VALUES (?, ?, ?, ?, ?)'
          )
            .bind(user.id, String(body.title || 'Funded Trader Certificate'), String(body.prog || 'Instant'), Number(body.amount || 0), Date.now())
            .run();
          return json({ ok: true });
        }
      }

      return json({ ok: false, error: 'Route not found' }, 404);
    } catch (err) {
      return json({ ok: false, error: err && err.message ? err.message : 'Server error' }, 500);
    }
  }
};
