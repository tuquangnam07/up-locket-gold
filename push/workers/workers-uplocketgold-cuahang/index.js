/**
 * index.js — Worker "workers-uplocketgold-cuahang" (GỘP: webhook SePay + cửa hàng giao hàng tự động)
 * URL: https://workers-uplocketgold-cuahang.tuquangnamht2007.workers.dev
 *
 * Routes:
 *   POST /               : Webhook SePay (xác thực, ghi bảng transactions)  -> dán URL gốc này vào cấu hình webhook SePay
 *   GET  /check-payment  : kiểm tra tiền đã về chưa; mua mã riêng thì tạo và trả mã luôn
 *   POST /setup-agency   : tạo tài khoản đại lý (khách tự đặt hoặc ngẫu nhiên)
 *   GET  /               : health check
 *
 * CẦN KHAI BÁO TRONG CLOUDFLARE (Settings của Worker):
 *   Binding D1   : tên biến DB -> database chứa bảng `transactions` và `orders`
 *   Secret       : FIREBASE_SERVICE_ACCOUNT  (dán toàn bộ nội dung file JSON service account)
 *   Secret       : ORDER_SECRET              (chuỗi ngẫu nhiên dài, KHÔNG đổi sau khi đã chạy)
 *   Secret       : SEPAY_WEBHOOK_SECRET      (nếu SePay của bạn ký HMAC: X-SePay-Signature / X-SePay-Timestamp)
 *   Secret       : SEPAY_API_KEY             (nếu SePay của bạn gửi header "Authorization: Apikey <key>")
 *                  -> BẮT BUỘC có ít nhất 1 trong 2 loại secret xác thực ở trên, nếu không webhook bị từ chối.
 *   Text (tùy chọn): ALLOWED_ORIGIN          (vd https://ten-mien-cua-ban.com, không có dấu / ở cuối)
 *
 * BẢNG D1 CẦN TẠO 1 LẦN (tab Console của database):
 *   CREATE TABLE IF NOT EXISTS transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, sepay_id TEXT UNIQUE, payment_code TEXT, amount INTEGER, content TEXT, raw_payload TEXT, created_at TEXT DEFAULT (datetime('now')));
 *   CREATE INDEX IF NOT EXISTS idx_tx_code ON transactions(payment_code);
 *   CREATE TABLE IF NOT EXISTS orders (payment_code TEXT PRIMARY KEY, type TEXT NOT NULL, qty INTEGER NOT NULL, amount INTEGER NOT NULL, status TEXT NOT NULL, mode TEXT, username TEXT, uid TEXT, started_at TEXT DEFAULT (datetime('now')), done_at TEXT);
 */

// ===== Cấu hình sản phẩm (phải khớp trang cửa hàng) =====
const AGENCY_PRICES = { 5: 99000, 10: 199000, 20: 299000, 50: 599000 };
const CODE_UNIT_PRICE = 25000;
const CODE_MAX_QTY = 10;
const CODE_PREFIX = 'LG';
const EMAIL_DOMAIN = 'locketgold.local';          // giống trang login/admin
const STORE_NAME = 'cua-hang';                    // hiện ở cột "Người tạo" trong trang admin

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PW_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const USER_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';
const RE_ORDER = /^LKG[A-Z0-9]{13}$/;

const expectedPrice = (type, qty) =>
  type === 'agency' ? (AGENCY_PRICES[qty] || 0)
  : type === 'code' && Number.isInteger(qty) && qty >= 1 && qty <= CODE_MAX_QTY ? qty * CODE_UNIT_PRICE : 0;

const fail = code => Object.assign(new Error(code), { code });
const emailOf = u => `${u}@${EMAIL_DOMAIN}`;

/* ============================================================
 *  Webhook SePay: POST /
 * ============================================================ */
const plain = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

function safeEqual(a, b) {
  a = String(a || ''); b = String(b || '');
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// Trả về null nếu hợp lệ, hoặc Response lỗi. Từ chối hết nếu chưa cấu hình cách xác thực nào.
async function verifyWebhook(request, rawBody, env) {
  const hasHmac = !!env.SEPAY_WEBHOOK_SECRET, hasKey = !!env.SEPAY_API_KEY;
  if (!hasHmac && !hasKey) {
    console.error('[SePay] Chưa cấu hình SEPAY_WEBHOOK_SECRET hoặc SEPAY_API_KEY, từ chối webhook');
    return plain({ success: false, message: 'Server misconfigured' }, 500);
  }

  if (hasKey) {
    const auth = request.headers.get('Authorization') || '';
    if (!safeEqual(auth, `Apikey ${env.SEPAY_API_KEY}`)) return plain({ success: false, message: 'Invalid api key' }, 401);
  }

  if (hasHmac) {
    const signature = request.headers.get('X-SePay-Signature');
    const timestamp = request.headers.get('X-SePay-Timestamp');
    if (!signature || !timestamp) return plain({ success: false, message: 'Missing signature headers' }, 401);

    const now = Math.floor(Date.now() / 1000);
    if (!(Math.abs(now - parseInt(timestamp, 10)) <= 300)) return plain({ success: false, message: 'Request expired' }, 401);

    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(env.SEPAY_WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const mac = await crypto.subtle.sign('HMAC', key, enc.encode(`${timestamp}.${rawBody}`));
    const expected = 'sha256=' + [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('');
    if (!safeEqual(expected, signature)) return plain({ success: false, message: 'Invalid signature' }, 401);
  }
  return null;
}

async function handleSePayWebhook(request, env) {
  const rawBody = await request.text();

  const denied = await verifyWebhook(request, rawBody, env);
  if (denied) return denied;

  let payload;
  try { payload = JSON.parse(rawBody); }
  catch (e) { return plain({ success: false, message: 'Invalid JSON' }, 400); }

  // Chỉ ghi tiền VÀO tài khoản; tiền ra thì bỏ qua nhưng vẫn báo thành công để SePay không gửi lại
  if (payload.transferType && payload.transferType !== 'in') return plain({ success: true, ignored: true });

  const txId = payload.id != null ? String(payload.id) : '';
  const paymentCode = payload.code || null;
  const amount = Number(payload.transferAmount) || 0;
  const content = payload.content || '';
  if (!txId) return plain({ success: false, message: 'Missing id' }, 400);

  console.log(`[SePay] Nhận giao dịch: id=${txId}, code=${paymentCode}, amount=${amount}`);

  try {
    // sepay_id UNIQUE: SePay gửi lại cùng giao dịch thì bị bỏ qua, không ghi trùng
    await env.DB.prepare(
      `INSERT OR IGNORE INTO transactions (sepay_id, payment_code, amount, content, raw_payload) VALUES (?, ?, ?, ?, ?)`
    ).bind(txId, paymentCode, amount, content, rawBody).run();
  } catch (e) {
    console.error('[SePay] Lỗi ghi transactions:', e && e.message);
    return plain({ success: false, message: 'DB error' }, 500);      // 500 để SePay tự thử gửi lại
  }
  return plain({ success: true });
}

/* ============================================================
 *  Cửa hàng: router
 * ============================================================ */
async function handleStore(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== '/check-payment' && url.pathname !== '/setup-agency') return null;

  const origin = env.ALLOWED_ORIGIN || '*';
  const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' };
  const J = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  try {
    if (url.pathname === '/check-payment' && request.method === 'GET') return await checkPayment(env, url, J);
    if (url.pathname === '/setup-agency' && request.method === 'POST') return await setupAgency(env, request, J);
    return J({ error: 'METHOD' }, 405);
  } catch (e) {
    console.error('store error:', e && e.message);
    return J({ paid: false, ok: false, error: 'SERVER' }, 500);
  }
}

// ===== Tìm giao dịch tiền về (bảng transactions do webhook ở trên ghi) =====
async function findPayment(env, code, amount, windowSql) {
  const row = await env.DB.prepare(
    `SELECT raw_payload FROM transactions
     WHERE payment_code = ? AND amount = ? AND created_at >= datetime('now', ?)
     ORDER BY id DESC LIMIT 1`
  ).bind(code, amount, windowSql).first();
  if (!row) return null;
  const p = JSON.parse(row.raw_payload);
  return { content: p.content, transferAmount: p.transferAmount, referenceCode: p.referenceCode, transactionDate: p.transactionDate };
}

// ===== GET /check-payment?code&amount&type&qty&(age | recover=1) =====
async function checkPayment(env, url, J) {
  const q = url.searchParams;
  const code = q.get('code') || '', amount = Number(q.get('amount')), type = q.get('type'), qty = Number(q.get('qty'));
  if (!RE_ORDER.test(code) || !expectedPrice(type, qty) || expectedPrice(type, qty) !== amount) return J({ paid: false });

  // Đơn đang chờ: chỉ tính giao dịch phát sinh trong "age" giây gần đây (tối đa 11 phút).
  // recover=1 (khách tải lại trang sau khi đã trả tiền): cho phép tối đa 1 ngày.
  const windowSql = q.get('recover') === '1' ? '-1 day' : `-${Math.min(Number(q.get('age')) || 660, 660)} seconds`;
  const pay = await findPayment(env, code, amount, windowSql);
  if (!pay) return J({ paid: false });

  const o = await env.DB.prepare('SELECT * FROM orders WHERE payment_code = ?').bind(code).first();
  if (o && o.type !== type) return J({ paid: false });          // 1 giao dịch chỉ giao 1 loại hàng

  if (type === 'code') {
    const items = await fulfillCodes(env, code, qty, amount, pay);
    return J({ paid: true, ...pay, items: items.map((v, i) => ({ label: `Mã ${i + 1}`, value: v })) });
  }
  if (o && o.status === 'done') return J({ paid: true, ...pay, account: await accountInfo(env, o) });
  return J({ paid: true, ...pay, needsSetup: true });
}

// ===== POST /setup-agency {code, amount, qty, mode, username?, password?} =====
async function setupAgency(env, request, J) {
  const b = await request.json().catch(() => null);
  if (!b) return J({ ok: false, error: 'BAD_REQUEST' }, 400);
  const code = String(b.code || ''), amount = Number(b.amount), qty = Number(b.qty), mode = b.mode;
  if (!RE_ORDER.test(code) || !expectedPrice('agency', qty) || expectedPrice('agency', qty) !== amount || !['random', 'custom'].includes(mode)) {
    return J({ ok: false, error: 'BAD_REQUEST' }, 400);
  }

  const pay = await findPayment(env, code, amount, '-1 day');
  if (!pay) return J({ ok: false, error: 'NOT_PAID' }, 402);

  // Đã tạo rồi (gọi lại sau khi mất mạng...) thì trả lại đúng thông tin cũ
  let o = await env.DB.prepare('SELECT * FROM orders WHERE payment_code = ?').bind(code).first();
  if (o && o.type !== 'agency') return J({ ok: false, error: 'NOT_PAID' }, 402);
  if (o && o.status === 'done') return J({ ok: true, account: await accountInfo(env, o) });

  // Khóa đơn để 2 yêu cầu song song không tạo 2 tài khoản
  const ins = await env.DB.prepare("INSERT OR IGNORE INTO orders(payment_code,type,qty,amount,status,mode) VALUES(?,?,?,?,'processing',?)")
    .bind(code, 'agency', qty, amount, mode).run();
  if (!ins.meta.changes) {
    const take = await env.DB.prepare("UPDATE orders SET started_at = datetime('now'), mode = ? WHERE payment_code = ? AND status = 'processing' AND started_at < datetime('now','-60 seconds')")
      .bind(mode, code).run();
    if (!take.meta.changes) {
      o = await env.DB.prepare('SELECT * FROM orders WHERE payment_code = ?').bind(code).first();
      if (o && o.status === 'done') return J({ ok: true, account: await accountInfo(env, o) });
      return J({ ok: false, error: 'PROCESSING' }, 409);
    }
  }

  let uid = null, username = null, password = null;
  try {
    if (mode === 'custom') {
      username = String(b.username || '').trim().toLowerCase();
      password = String(b.password || '');
      if (!/^[a-z0-9_.]{3,32}$/.test(username)) throw fail('INVALID_USERNAME');
      if (password.length < 6 || password.length > 64) throw fail('WEAK_PASSWORD');
      uid = await createAuthUser(env, emailOf(username), password);
    } else {
      password = await derive(env, `pw|${code}`, 12, PW_CHARS);
      for (let i = 0; i < 5 && !uid; i++) {
        username = 'dl' + await derive(env, `user|${code}|${i}`, 6, USER_CHARS);
        try { uid = await createAuthUser(env, emailOf(username), password); }
        catch (e) { if (e.code !== 'USERNAME_TAKEN') throw e; }
      }
      if (!uid) throw fail('SERVER');
    }

    // Hồ sơ users + nhật ký, đúng các field mà trang admin / đại lý / login đang đọc
    const now = new Date(), pid = projectId(env);
    await fsCommit(env, [
      createWrite(pid, `users/${uid}`, {
        username, email: emailOf(username), role: 'agency', status: 'active',
        note: `Mua tại cửa hàng: ${qty} lượt share, GD ${pay.referenceCode || '—'}`,
        maxQuota: qty, usedQuota: 0,
        createdBy: STORE_NAME, createdByUid: 'system', createdByRole: 'system',
        createdAt: now, updatedAt: now, source: 'store'
      }),
      createWrite(pid, `logs/store_${uid}`, {
        action: 'create_user', target: username,
        detail: `Cửa hàng tự tạo đại lý (${mode === 'custom' ? 'khách tự đặt' : 'ngẫu nhiên'}), hạn mức ${qty}, ${amount.toLocaleString('vi-VN')}đ, GD ${pay.referenceCode || '—'}`,
        orderCode: code, by: STORE_NAME, byUid: 'system', byRole: 'system', createdAt: now, userAgent: 'worker-store'
      })
    ]);

    await env.DB.prepare("UPDATE orders SET status='done', username=?, uid=?, mode=?, done_at=datetime('now') WHERE payment_code=?")
      .bind(username, uid, mode, code).run();

    return J({ ok: true, account: { username, mode, maxQuota: qty, ...(mode === 'random' ? { password } : {}) } });
  } catch (e) {
    if (uid) await deleteAuthUser(env, uid).catch(() => {});          // hoàn tác tài khoản Auth nếu ghi Firestore lỗi
    await env.DB.prepare("DELETE FROM orders WHERE payment_code = ? AND status = 'processing'").bind(code).run().catch(() => {});
    const known = ['USERNAME_TAKEN', 'INVALID_USERNAME', 'WEAK_PASSWORD'].includes(e.code);
    if (!known) console.error('setup-agency:', e && e.message);
    return J({ ok: false, error: known ? e.code : 'SERVER' }, known ? 400 : 500);
  }
}

// Thông tin tài khoản đã tạo. Mật khẩu ngẫu nhiên tính lại được từ ORDER_SECRET; mật khẩu khách tự đặt không lưu ở đâu cả.
async function accountInfo(env, o) {
  return { username: o.username, mode: o.mode, maxQuota: o.qty, ...(o.mode === 'random' ? { password: await derive(env, `pw|${o.payment_code}`, 12, PW_CHARS) } : {}) };
}

// ===== Giao mã riêng (mã tính từ ORDER_SECRET nên gọi lại nhiều lần vẫn ra đúng bộ mã cũ) =====
async function fulfillCodes(env, code, qty, amount, pay) {
  const items = [];
  for (let i = 0; i < qty; i++) {
    const s = await derive(env, `code|${code}|${i}`, 8, CODE_CHARS);
    items.push(`${CODE_PREFIX}-${s.slice(0, 4)}-${s.slice(4)}`);
  }
  const done = await env.DB.prepare("SELECT 1 FROM orders WHERE payment_code = ? AND status = 'done'").bind(code).first();
  if (done) return items;

  const now = new Date(), pid = projectId(env), batchId = 'ST' + code.slice(3, 11);
  const ref = pay.referenceCode || '—';
  const writes = items.map(c => createWrite(pid, `codes/${c}`, {
    code: c, prefix: CODE_PREFIX, note: `Cửa hàng, GD ${ref}`, batchId, batchSize: qty,
    createdBy: STORE_NAME, createdByUid: 'system', createdByRole: 'system',
    createdAt: now, updatedAt: now,
    status: 'unused', usedByUsername: null, usedAt: null, downloadedFilename: null, userAgent: null, resetCount: 0,
    source: 'store'
  }));
  writes.push(createWrite(pid, `logs/store_${code}`, {
    action: 'create_codes', target: `${qty} mã (${CODE_PREFIX})`,
    detail: `Cửa hàng tự tạo, lô ${batchId}, ${amount.toLocaleString('vi-VN')}đ, GD ${ref}`,
    batchId, codes: items, orderCode: code, by: STORE_NAME, byUid: 'system', byRole: 'system', createdAt: now, userAgent: 'worker-store'
  }));
  await fsCommit(env, writes);                 // atomic; ALREADY_EXISTS = lần trước đã ghi xong
  await env.DB.prepare("INSERT OR IGNORE INTO orders(payment_code,type,qty,amount,status,done_at) VALUES(?,?,?,?,'done',datetime('now'))")
    .bind(code, 'code', qty, amount).run();
  return items;
}

// ===== Tạo chuỗi ngẫu nhiên xác định từ ORDER_SECRET (HMAC-SHA256) =====
let hmacKey = null;
async function derive(env, label, len, alphabet) {
  if (!env.ORDER_SECRET) throw new Error('Thiếu ORDER_SECRET');
  hmacKey = hmacKey || await crypto.subtle.importKey('raw', new TextEncoder().encode(env.ORDER_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', hmacKey, new TextEncoder().encode(label)));
  return Array.from(bytes.slice(0, len), b => alphabet[b % alphabet.length]).join('');
}

// ===== Firebase qua service account (REST) =====
let saCache = null, tokenCache = { token: null, exp: 0 };
const sa = env => saCache || (saCache = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT));
const projectId = env => sa(env).project_id;

const b64url = x => {
  const bytes = typeof x === 'string' ? new TextEncoder().encode(x) : new Uint8Array(x);
  let s = ''; bytes.forEach(c => s += String.fromCharCode(c));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

async function getToken(env) {
  if (tokenCache.token && Date.now() < tokenCache.exp - 60000) return tokenCache.token;
  const acc = sa(env), now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({ iss: acc.client_email, scope: 'https://www.googleapis.com/auth/cloud-platform', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const pem = acc.private_key.replace(/-----[^-]+-----|\s/g, '');
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0)).buffer;
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${claim}`));
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${b64url(sig)}` })
  });
  const j = await r.json();
  if (!r.ok) throw new Error('oauth: ' + JSON.stringify(j));
  tokenCache = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return j.access_token;
}

async function gpost(env, url, body) {
  const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${await getToken(env)}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { ok: r.ok, json: await r.json().catch(() => ({})) };
}

async function createAuthUser(env, email, password) {
  const r = await gpost(env, `https://identitytoolkit.googleapis.com/v1/projects/${projectId(env)}/accounts`, { email, password, emailVerified: false });
  if (r.ok) return r.json.localId;
  const m = String(r.json?.error?.message || '');
  if (m.startsWith('EMAIL_EXISTS')) throw fail('USERNAME_TAKEN');
  if (m.startsWith('WEAK_PASSWORD')) throw fail('WEAK_PASSWORD');
  throw new Error('createAuthUser: ' + m);
}
const deleteAuthUser = (env, uid) => gpost(env, `https://identitytoolkit.googleapis.com/v1/projects/${projectId(env)}/accounts:delete`, { localId: uid });

// Firestore: mã hóa giá trị + ghi nhiều tài liệu trong 1 commit (tất cả hoặc không)
const fv = v =>
  v === null ? { nullValue: null }
  : typeof v === 'string' ? { stringValue: v }
  : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : v instanceof Date ? { timestampValue: v.toISOString() }
  : Array.isArray(v) ? { arrayValue: { values: v.map(fv) } }
  : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fv(x)])) } };

const createWrite = (pid, path, data) => ({
  update: { name: `projects/${pid}/databases/(default)/documents/${path}`, fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, fv(v)])) },
  currentDocument: { exists: false }
});

async function fsCommit(env, writes) {
  const r = await gpost(env, `https://firestore.googleapis.com/v1/projects/${projectId(env)}/databases/(default)/documents:commit`, { writes });
  if (r.ok || r.json?.error?.status === 'ALREADY_EXISTS') return;
  throw new Error('firestore: ' + JSON.stringify(r.json));
}

/* ============================================================
 *  Điểm vào của Worker
 * ============================================================ */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Webhook SePay: POST vào URL gốc
    if (request.method === 'POST' && url.pathname === '/') return handleSePayWebhook(request, env);

    // Cửa hàng: /check-payment, /setup-agency (kèm CORS preflight)
    const res = await handleStore(request, env);
    if (res) return res;

    // Health check
    return new Response(JSON.stringify({ ok: true, service: 'locketgold-cuahang' }), {
      headers: { 'Content-Type': 'application/json' }
    });
  }
};