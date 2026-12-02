// =====================================================================
// LOCKET REGISTER + PROVISION — Cloudflare Worker v3.3
// ---------------------------------------------------------------------
// Endpoints:
//   POST /api/register   → register + (mặc định) provision ngay
//   POST /api/provision  → provision account đã tồn tại (email+pw)
//   GET  /api/decode     → decode JWT
//   GET  /api/health     → health check
//
// Flow provision:
//   1. createAccountWithEmailPassword   → customToken
//   2. signInWithCustomToken            → idToken + refreshToken + uid
//   3. finalizeTemporaryUser            → set username + name (temp=false)
//   4. fetchUserV2                      → full profile (best-effort)
//   5. locket.cam/{username} + fetchUserForInviteToken
//                                       → verify public (best-effort)
//
// v3.3 (2026-12-02):
//   ✓ FIX: activated = trust finalize (không phụ thuộc profile propagate)
//          → account có @username + name ngay khi finalize trả user_uid,
//            kể cả khi fetchUserV2 chưa kịp thấy temp=false
//   ✓ Tăng retry profile 3→4 lần, backoff 0 / 0.5 / 1 / 2s
//   ✓ publicVerified tách riêng — best-effort, không chặn activated
//   ✓ Trả thêm finalizeConfirmed + profileReady để frontend hiển thị rõ
//
// v3.2 (2026-12-02):
//   ✓ FIX: finalize success response KHÔNG có field "status" — chỉ có
//          {"data": {"user_uid": "...", "is_invite": false, "is_rollcall": false}}
//   ✓ FIX: khi finalize trả "already finalized" → fetch profile để lấy
//          username THỰC TẾ, không dùng username vừa generate
//
// v3.1 (2026-12-02):
//   ✓ FIX: "Requests from this iOS client application <empty> are blocked"
//          → thêm header X-Ios-Bundle-Identifier: com.locket.Locket
// =====================================================================

// ───────────────────── Constants ─────────────────────
const LOCKET_API = "https://api.locketcamera.com";
const LOCKET_REGISTER_URL     = `${LOCKET_API}/createAccountWithEmailPassword`;
const LOCKET_FINALIZE_URL     = `${LOCKET_API}/finalizeTemporaryUser`;
const LOCKET_FETCH_USER_URL   = `${LOCKET_API}/fetchUserV2`;
const LOCKET_FETCH_INVITE_URL = `${LOCKET_API}/fetchUserForInviteToken`;

const FIREBASE_API_KEY       = "AIzaSyCQngaaXQIfJaH0aS2l7REgIjD7nL431So";
const FIREBASE_AUTH_BASE     = "https://identitytoolkit.googleapis.com/v1/accounts";
const FIREBASE_SIGNIN_CUSTOM = `${FIREBASE_AUTH_BASE}:signInWithCustomToken?key=${FIREBASE_API_KEY}`;
const FIREBASE_SIGNIN_PW     = `${FIREBASE_AUTH_BASE}:signInWithPassword?key=${FIREBASE_API_KEY}`;

const IOS_BUNDLE_ID = "com.locket.Locket";

const BASE_HEADERS = {
  Accept: "*/*",
  "Accept-Language": "vi-VN,vi;q=0.9",
  "User-Agent": "com.locket.Locket/1.121.1 iPhone/18.2 hw/iPhone12_1",
  "X-Ios-Bundle-Identifier": IOS_BUNDLE_ID,
  "Firebase-Instance-ID-Token":
    "d7ChZwJHhEtsluXwXxbjmj:APA91bFoMIgxwf-2tmY9QLy82lKMEWL6S4d8vb9ctY3JxLLTQB1k6312TcgtqJjWFhQVz_J4wIFvE0Kfroztu1vbZDOFc65s0vvj68lNJM4XuJg1onEODiBG3r7YGrQLiHkBV1gEoJ5f",
  "Content-Type": "application/json",
};

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

// ───────────────────── Provision config ─────────────────────
const NAME_FIRST_PART  = "Từ Quang Nam";
const NAME_EMOJI_POOL  = ["🌟","✨","🥰","😎","🔥","💖","🫶","❤️","😍","💕","🌸","🎉"];
const NAME_EMOJI_COUNT = 5;

const USERNAME_PREFIX  = "tuquangnam_";
const USERNAME_LEN     = 7;
const USERNAME_CHARSET = "abcdefghijklmnopqrstuvwxyz0123456789";

const REGISTER_TIMEOUT_MS = 10_000;
const API_TIMEOUT_MS      = 15_000;

// ───────────────────── Utils ─────────────────────
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function decodeJwt(token) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    let b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    return JSON.parse(atob(b64));
  } catch { return null; }
}

const CH  = "abcdefghijklmnopqrstuvwxyz0123456789";
const CH2 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

const randEmail = (domain) => {
  let s = "";
  for (let i = 0; i < 18; i++) s += CH[Math.floor(Math.random() * CH.length)];
  return `${s}@${domain}`;
};

const randPassword = () => {
  let s = "Zl";
  for (let i = 0; i < 12; i++) s += CH2[Math.floor(Math.random() * CH2.length)];
  return s;
};

const randClientToken = () => {
  let s = "";
  for (let i = 0; i < 40; i++)
    s += "0123456789abcdef"[Math.floor(Math.random() * 16)];
  return s;
};

const randomEmojis = (n) => {
  let s = "";
  for (let i = 0; i < n; i++)
    s += NAME_EMOJI_POOL[Math.floor(Math.random() * NAME_EMOJI_POOL.length)];
  return s;
};

const randomUsernameSuffix = (n) => {
  let s = "";
  for (let i = 0; i < n; i++)
    s += USERNAME_CHARSET[Math.floor(Math.random() * USERNAME_CHARSET.length)];
  return s;
};

const generateUsername = () => USERNAME_PREFIX + randomUsernameSuffix(USERNAME_LEN);
const generateName = () => ({
  first_name: NAME_FIRST_PART,
  last_name: randomEmojis(NAME_EMOJI_COUNT),
});

// ───────────────────── Fetch with timeout ─────────────────────
async function fetchT(url, opts, timeoutMs) {
  const ctrl = new AbortController();
  const tid  = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(tid);
  }
}

// ═════════════════════════════════════════════════════════════════
// STEP 1: Register
// ═════════════════════════════════════════════════════════════════
async function registerOne(appcheckToken, emailDomain) {
  const email    = randEmail(emailDomain);
  const password = randPassword();
  const t0       = Date.now();

  const headers = { ...BASE_HEADERS, "X-Firebase-AppCheck": appcheckToken };
  const payload = {
    data: {
      email,
      password,
      client_email_verif: true,
      client_token: randClientToken(),
      platform: "ios",
    },
  };

  let res, text;
  try {
    res  = await fetchT(LOCKET_REGISTER_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    }, REGISTER_TIMEOUT_MS);
    text = await res.text();
  } catch (e) {
    return { ok: false, stage: "register", status: "network_error",
             error: String(e?.message ?? e), email, password };
  }

  const elapsedMs = Date.now() - t0;

  if (res.status === 401)
    return { ok: false, stage: "register", status: "token_dead",
             http: 401, email, password };
  if (res.status === 429)
    return { ok: false, stage: "register", status: "rate_limit",
             http: 429, email, password, elapsedMs };
  if ([502, 503, 504].includes(res.status))
    return { ok: false, stage: "register", status: "retry_exhausted",
             http: res.status, email, password, elapsedMs };
  if (res.status !== 200)
    return { ok: false, stage: "register", status: "other",
             http: res.status, body: (text || "").slice(0, 200),
             email, password, elapsedMs };

  let data;
  try { data = JSON.parse(text); }
  catch {
    return { ok: false, stage: "register", status: "other",
             error: "invalid_json", body: (text || "").slice(0, 200),
             email, password, elapsedMs };
  }

  const result     = data.result || {};
  const bodyStatus = result.status;

  if (bodyStatus === 200 && result.token) {
    const p = decodeJwt(result.token) || {};
    return {
      ok: true,
      stage: "register",
      info: {
        email,
        password,
        uid: p.uid || "",
        customToken: result.token,
        displayName: p.name || "",
        elapsedMs,
        createdAt: new Date().toISOString(),
        customExp: p.exp || null,
      },
    };
  }

  if (bodyStatus === 429)
    return { ok: false, stage: "register", status: "rate_limit",
             http: 429, body: "body_status_429", email, password, elapsedMs };

  return { ok: false, stage: "register", status: "other",
           bodyStatus, body: (text || "").slice(0, 200),
           email, password, elapsedMs };
}

// ═════════════════════════════════════════════════════════════════
// STEP 2: Exchange customToken → idToken (Firebase Auth)
// ═════════════════════════════════════════════════════════════════
async function exchangeCustomToken(customToken) {
  try {
    const res = await fetchT(FIREBASE_SIGNIN_CUSTOM, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Ios-Bundle-Identifier": IOS_BUNDLE_ID,
      },
      body: JSON.stringify({ token: customToken, returnSecureToken: true }),
    }, API_TIMEOUT_MS);

    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch { /* ignore */ }

    if (!data) {
      return { ok: false, status: "auth_bad_response",
               error: `HTTP ${res.status} · ${(text || "").slice(0, 160)}` };
    }
    if (data.error) {
      return { ok: false, status: "auth_error",
               error: data.error.message || `HTTP ${res.status}`,
               raw: data.error };
    }
    if (!data.idToken) {
      return { ok: false, status: "auth_no_token", raw: data };
    }

    return {
      ok: true,
      idToken:      data.idToken,
      refreshToken: data.refreshToken,
      uid:          data.localId,
      expiresIn:    Number(data.expiresIn) || 3600,
      email:        data.email || "",
    };
  } catch (e) {
    return { ok: false, status: "auth_network", error: String(e?.message ?? e) };
  }
}

// ═════════════════════════════════════════════════════════════════
// STEP 2b: Login bằng email/password (cho /api/provision)
// ═════════════════════════════════════════════════════════════════
async function signInWithPassword(email, password) {
  try {
    const res = await fetchT(FIREBASE_SIGNIN_PW, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Ios-Bundle-Identifier": IOS_BUNDLE_ID,
      },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    }, API_TIMEOUT_MS);

    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch { /* ignore */ }

    if (!data) {
      return { ok: false, status: "login_bad_response",
               error: `HTTP ${res.status} · ${(text || "").slice(0, 160)}` };
    }
    if (data.error) {
      return { ok: false, status: "login_fail",
               error: data.error.message || `HTTP ${res.status}`,
               raw: data.error };
    }
    if (!data.idToken) {
      return { ok: false, status: "login_no_token", raw: data };
    }

    return {
      ok: true,
      idToken:      data.idToken,
      refreshToken: data.refreshToken,
      uid:          data.localId,
      expiresIn:    Number(data.expiresIn) || 3600,
    };
  } catch (e) {
    return { ok: false, status: "login_network", error: String(e?.message ?? e) };
  }
}

// ═════════════════════════════════════════════════════════════════
// STEP 3: finalizeTemporaryUser → set username + name
//   ⚠️ Response THỰC TẾ khi thành công:
//      {"result": {"data": {"user_uid": "...", "is_invite": false, "is_rollcall": false}}}
//   → KHÔNG có field "status"
//   → Dấu hiệu thành công = result.data.user_uid tồn tại
// ═════════════════════════════════════════════════════════════════
async function finalizeAccount(idToken, appcheckToken, username, firstName, lastName) {
  const payload = {
    data: {
      username,
      first_name: firstName,
      last_name: lastName,
      require_username: true,
    },
  };

  try {
    const res = await fetchT(LOCKET_FINALIZE_URL, {
      method: "POST",
      headers: {
        ...BASE_HEADERS,
        "Authorization": `Bearer ${idToken}`,
        "X-Firebase-AppCheck": appcheckToken,
      },
      body: JSON.stringify(payload),
    }, API_TIMEOUT_MS);

    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = null; }

    if (res.status === 401) return { ok: false, reason: "401_no_access" };
    if (res.status === 429) return { ok: false, reason: "429_rate_limit" };
    if (res.status !== 200)
      return { ok: false, reason: `HTTP ${res.status}`, raw: (text || "").slice(0, 300) };

    const result = (data && data.result) || {};
    const bodyStatus = result.status;

    // ── PRIMARY SUCCESS SIGNAL: result.data.user_uid ──
    if (result.data && result.data.user_uid) {
      return { ok: true, uid: result.data.user_uid, raw: data };
    }

    // ── Fallback: status === 200 ──
    if (bodyStatus === 200) {
      return { ok: true, uid: null, raw: data };
    }

    // ── Error branches ──
    const errs = (result.errors || []).join(" ").toLowerCase();
    if (errs.includes("already") || errs.includes("finalized"))
      return { ok: true, already: true, raw: data };
    if (errs.includes("invalid username"))
      return { ok: false, reason: "invalid_username", raw: data };

    return { ok: false, reason: `result: ${JSON.stringify(result).slice(0, 200)}`,
             raw: data };
  } catch (e) {
    return { ok: false, reason: `network: ${String(e?.message ?? e)}` };
  }
}

// ═════════════════════════════════════════════════════════════════
// STEP 4: fetchUserV2 → full profile (best-effort)
// ═════════════════════════════════════════════════════════════════
async function fetchProfile(idToken, appcheckToken, userUid = null) {
  const payload = { data: userUid ? { user_uid: userUid } : {} };
  try {
    const res = await fetchT(LOCKET_FETCH_USER_URL, {
      method: "POST",
      headers: {
        ...BASE_HEADERS,
        "Authorization": `Bearer ${idToken}`,
        "X-Firebase-AppCheck": appcheckToken,
      },
      body: JSON.stringify(payload),
    }, API_TIMEOUT_MS);

    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch {
      return { ok: false, error: "invalid_json", raw: (text || "").slice(0, 200) };
    }
    if (res.status !== 200)
      return { ok: false, error: `HTTP ${res.status}`, raw: (text || "").slice(0, 200) };

    const result  = data.result || {};
    const profile = result.data || result;
    return { ok: true, profile };
  } catch (e) {
    return { ok: false, error: String(e?.message ?? e) };
  }
}

// ═════════════════════════════════════════════════════════════════
// STEP 5: verify_activated — locket.cam/{username} (best-effort)
// ═════════════════════════════════════════════════════════════════
async function verifyActivated(idToken, appcheckToken, username) {
  // 5a. Scrape locket.cam/<username>
  let inviteToken = null;
  try {
    const res = await fetchT(`https://locket.cam/${username}`, {
      method: "GET",
      headers: { "User-Agent": BASE_HEADERS["User-Agent"] },
      redirect: "follow",
    }, API_TIMEOUT_MS);
    if (!res.ok) return { ok: false, reason: `page_${res.status}` };
    const html = await res.text();
    let m = html.match(/locket\.camera%2Finvites%2F([a-zA-Z0-9]+)/);
    if (!m) m = html.match(/locket\.camera\/invites\/([a-zA-Z0-9]+)/);
    if (!m) return { ok: false, reason: "no_invite_token" };
    inviteToken = m[1];
  } catch (e) {
    return { ok: false, reason: `scrape: ${String(e?.message ?? e)}` };
  }

  // 5b. fetchUserForInviteToken
  try {
    const res = await fetchT(LOCKET_FETCH_INVITE_URL, {
      method: "POST",
      headers: {
        ...BASE_HEADERS,
        "Authorization": `Bearer ${idToken}`,
        "X-Firebase-AppCheck": appcheckToken,
      },
      body: JSON.stringify({ data: { invite_token: inviteToken } }),
    }, API_TIMEOUT_MS);

    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = null; }
    if (res.status !== 200 || !data)
      return { ok: false, reason: `invite_${res.status}` };

    const result   = data.result || {};
    const userData = result.data || result;
    if (userData && userData.uid)
      return { ok: true, uid: userData.uid, profile: userData, inviteToken };
    return { ok: false, reason: "invite_no_uid" };
  } catch (e) {
    return { ok: false, reason: `invite_network: ${String(e?.message ?? e)}` };
  }
}

// ═════════════════════════════════════════════════════════════════
// ORCHESTRATOR: provisionAccount
//   v3.3 — Điểm cốt lõi:
//   - activated = finalize.ok (server đã xác nhận set username + name)
//   - profileReady = profile fetch kịp thấy temp:false + username (bonus)
//   - publicVerified = locket.cam verify OK (bonus, best-effort)
//   → Không gate activated bởi profile/public — tránh false negative
//     do mạng Cloudflare Worker propagate chậm
// ═════════════════════════════════════════════════════════════════
async function provisionAccount(idToken, appcheckToken, opts = {}) {
  const result = {
    username: null,
    attemptedUsername: null,
    name: null,
    finalize: null,
    profile: null,
    activated: false,
    finalizeConfirmed: false,
    profileReady: false,
    publicVerified: false,
    publicUid: null,
    errors: [],
  };

  const name = opts.name || generateName();
  let attemptedUsername = opts.username || generateUsername();
  result.attemptedUsername = attemptedUsername;

  // ── Finalize (retry 1 lần nếu invalid_username) ──
  let fin = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    fin = await finalizeAccount(idToken, appcheckToken,
                                attemptedUsername, name.first_name, name.last_name);
    if (fin.ok) break;
    if (fin.reason === "invalid_username" && attempt < 2) {
      attemptedUsername = generateUsername();
      result.attemptedUsername = attemptedUsername;
      continue;
    }
    result.errors.push(`finalize: ${fin.reason}`);
    result.finalize = fin;
    return result;
  }

  result.finalize = fin;
  result.name = `${name.first_name} ${name.last_name}`;

  // ── finalize.ok = server đã set username + name thành công ──
  // (either vì trả user_uid, status 200, hoặc "already finalized")
  const finalizeConfirmed = fin.ok === true;
  result.finalizeConfirmed = finalizeConfirmed;

  // ── Fetch profile (4 lần, backoff 0 / 0.5 / 1 / 2s ~ 3.5s tổng) ──
  // Best-effort: lấy full data nếu kịp propagate. Không gate activated.
  let profRes = null;
  let actualUsername = attemptedUsername;
  let profileReady = false;

  for (let i = 0; i < 4; i++) {
    if (i > 0) await sleep(500 * Math.pow(2, i - 1));
    profRes = await fetchProfile(idToken, appcheckToken);
    if (!profRes.ok) continue;

    const d = profRes.profile || {};
    const uname = (d.username || "").trim();
    if (d.temp !== true && uname) {
      actualUsername = uname;
      profileReady = true;
      break;
    }
  }

  result.profileReady = profileReady;
  result.username = actualUsername;
  if (profRes && profRes.ok) result.profile = profRes.profile;

  // ── ACTIVATED = finalize confirmed HOẶC profile ready ──
  // Tin tưởng finalize: nếu server trả ok thì username + name đã set
  result.activated = finalizeConfirmed || profileReady;

  // ── Verify public (best-effort, chỉ khi activated) ──
  if (result.activated) {
    const ver = await verifyActivated(idToken, appcheckToken, actualUsername);
    result.publicVerified = ver.ok;
    if (ver.ok) result.publicUid = ver.uid;
  }

  return result;
}

// ═════════════════════════════════════════════════════════════════
// PIPELINE: register + provision
// ═════════════════════════════════════════════════════════════════
async function registerAndProvision(appcheckToken, emailDomain, opts = {}) {
  const t0 = Date.now();

  // 1. Register
  const reg = await registerOne(appcheckToken, emailDomain);
  if (!reg.ok) return reg;

  const info = { ...reg.info };

  // 2. Exchange customToken → idToken
  const auth = await exchangeCustomToken(info.customToken);
  if (!auth.ok) {
    return {
      ok: false, stage: "auth", status: auth.status,
      error: auth.error,
      email: info.email, password: info.password,
      customToken: info.customToken,
    };
  }

  info.idToken      = auth.idToken;
  info.refreshToken = auth.refreshToken;
  info.uid          = auth.uid || info.uid;
  info.idTokenExp   = auth.expiresIn;

  // 3-5. Provision
  const prov = await provisionAccount(auth.idToken, appcheckToken, opts);

  info.username          = prov.username;
  info.attemptedUsername = prov.attemptedUsername;
  info.name              = prov.name;
  info.finalizeStatus    = prov.finalize?.already ? "already" : "ok";
  info.finalizeConfirmed = prov.finalizeConfirmed;
  info.profileReady      = prov.profileReady;
  info.profile           = prov.profile;
  info.activated         = prov.activated;
  info.publicVerified    = prov.publicVerified;
  info.publicUid         = prov.publicUid;
  if (prov.errors.length) info.provisionErrors = prov.errors;

  info.elapsedMs     = Date.now() - t0;
  info.provisionedAt = new Date().toISOString();

  if (!prov.username) {
    return {
      ok: false, stage: "finalize", status: "finalize_failed",
      email: info.email, password: info.password,
      customToken: info.customToken, idToken: info.idToken,
      errors: prov.errors,
    };
  }

  return { ok: true, info };
}

// ═════════════════════════════════════════════════════════════════
// HTTP HANDLER
// ═════════════════════════════════════════════════════════════════
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers: CORS });

    // ── Health ──
    if (url.pathname === "/" || url.pathname === "/api/health") {
      return json({
        ok: true,
        service: "locket-register-provision",
        version: "3.3-workers-stateless",
        time: new Date().toISOString(),
        fixes: {
          "3.1": "iOS bundle identifier header for Firebase Auth (fixes <empty> blocked)",
          "3.2": "finalize success response has no 'status' field — detect via result.data.user_uid",
          "3.3": "activated = trust finalize (no longer gated by profile propagation); profile fetch is best-effort",
        },
        endpoints: {
          "POST /api/register": {
            body: {
              token: "AppCheck JWT (bắt buộc)",
              emailDomain: "tuquangnam.id.vn (tuỳ chọn)",
              provision: "true (mặc định) | false = chỉ register",
              username: "(tuỳ chọn) username cố định",
            },
            returns:
              "{ ok:true, info:{ email,password,uid,idToken,refreshToken,username,name,profile,activated,finalizeConfirmed,profileReady,publicVerified,... } }",
          },
          "POST /api/provision": {
            body: {
              token: "AppCheck JWT (bắt buộc)",
              email: "email account đã có",
              password: "password account",
              username: "(tuỳ chọn)",
            },
            returns: "giống /api/register nhưng cho account có sẵn",
          },
          "GET /api/decode?token=...": "decode JWT",
        },
      });
    }

    // ── Decode JWT ──
    if (url.pathname === "/api/decode" && request.method === "GET") {
      const token = url.searchParams.get("token") || "";
      const p = decodeJwt(token);
      if (!p) return json({ ok: false, error: "invalid JWT" }, 400);
      const now = Math.floor(Date.now() / 1000);
      return json({
        ok: true,
        payload: p,
        remaining_seconds: p.exp ? Math.max(0, p.exp - now) : 0,
        expired: p.exp ? p.exp < now : false,
      });
    }

    // ── Register (+ provision) ──
    if (url.pathname === "/api/register" && request.method === "POST") {
      let body;
      try { body = await request.json(); }
      catch { return json({ ok: false, error: "invalid JSON body" }, 400); }

      const token       = (body.token || "").trim();
      const emailDomain = (body.emailDomain || "tuquangnam.id.vn").trim()
                          || "tuquangnam.id.vn";
      const provision   = body.provision !== false; // default true
      const username    = (body.username || "").trim() || undefined;

      if (!token) return json({ ok: false, error: "missing token" }, 400);

      const out = provision
        ? await registerAndProvision(token, emailDomain, { username })
        : await registerOne(token, emailDomain);

      return json(out);
    }

    // ── Provision existing account ──
    if (url.pathname === "/api/provision" && request.method === "POST") {
      let body;
      try { body = await request.json(); }
      catch { return json({ ok: false, error: "invalid JSON body" }, 400); }

      const token    = (body.token || "").trim();
      const email    = (body.email || "").trim();
      const password = body.password || "";
      const username = (body.username || "").trim() || undefined;

      if (!token)    return json({ ok: false, error: "missing token" }, 400);
      if (!email || !password)
        return json({ ok: false, error: "missing email/password" }, 400);

      const auth = await signInWithPassword(email, password);
      if (!auth.ok) {
        return json({
          ok: false, stage: "auth", status: auth.status,
          error: auth.error, email,
        });
      }

      const prov = await provisionAccount(auth.idToken, token, { username });
      const info = {
        email,
        password,
        uid:               auth.uid,
        idToken:           auth.idToken,
        refreshToken:      auth.refreshToken,
        username:          prov.username,
        attemptedUsername: prov.attemptedUsername,
        name:              prov.name,
        finalizeStatus:    prov.finalize?.already ? "already" : "ok",
        finalizeConfirmed: prov.finalizeConfirmed,
        profileReady:      prov.profileReady,
        profile:           prov.profile,
        activated:         prov.activated,
        publicVerified:    prov.publicVerified,
        publicUid:         prov.publicUid,
        provisionedAt:     new Date().toISOString(),
      };
      if (prov.errors.length) info.provisionErrors = prov.errors;

      if (!prov.username) {
        return json({
          ok: false, stage: "finalize", status: "finalize_failed",
          email, errors: prov.errors,
        });
      }
      return json({ ok: true, info });
    }

    return json({ ok: false, error: "not found", path: url.pathname }, 404);
  },
};