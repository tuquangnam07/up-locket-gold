// =====================================================================
// LOCKET REGISTER — Cloudflare Worker (single file, no imports, no DO)
// 1 request = 1 lần thử tạo account. Không state, không KV.
// Frontend tự lo vòng lặp / delay / token cooldown / retry.
// =====================================================================

const LOCKET_API = "https://api.locketcamera.com/createAccountWithEmailPassword";

const BASE_HEADERS = {
  Accept: "*/*",
  "Accept-Language": "vi-VN,vi;q=0.9",
  "User-Agent": "com.locket.Locket/1.121.1 iPhone/18.2 hw/iPhone12_1",
  "Firebase-Instance-ID-Token":
    "d7ChZwJHhEtsluXwXxbjmj:APA91bFoMIgxwf-2tmY9QLy82lKMEWL6S4d8vb9ctY3JxLLTQB1k6312TcgtqJjWFhQVz_J4wIFvE0Kfroztu1vbZDOFc65s0vvj68lNJM4XuJg1onEODiBG3r7YGrQLiHkBV1gEoJ5f",
  "Content-Type": "application/json",
  // ❌ KHÔNG set Host / Connection — bị Workers chặn
};

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

// ---------- Utils ----------
function decodeJwt(token) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    let b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    return JSON.parse(atob(b64));
  } catch {
    return null;
  }
}

const CH = "abcdefghijklmnopqrstuvwxyz0123456789";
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

// ---------- Core: 1 lần thử ----------
async function registerOne(appcheckToken, emailDomain) {
  const email = randEmail(emailDomain);
  const password = randPassword();
  const t0 = Date.now();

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
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 10_000);
    res = await fetch(LOCKET_API, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    clearTimeout(tid);
    text = await res.text();
  } catch (e) {
    return {
      ok: false,
      status: "network_error",
      error: String(e && e.message ? e.message : e),
      email,
      password,
    };
  }

  const elapsedMs = Date.now() - t0;

  // HTTP 401 → token chết
  if (res.status === 401) {
    return { ok: false, status: "token_dead", http: 401, email, password };
  }

  // HTTP 429 → rate limit
  if (res.status === 429) {
    return {
      ok: false,
      status: "rate_limit",
      http: 429,
      email,
      password,
      elapsedMs,
    };
  }

  // HTTP 502/503/504 → server/proxy lỗi, có thể retry
  if ([502, 503, 504].includes(res.status)) {
    return {
      ok: false,
      status: "retry_exhausted",
      http: res.status,
      email,
      password,
      elapsedMs,
    };
  }

  // HTTP khác
  if (res.status !== 200) {
    return {
      ok: false,
      status: "other",
      http: res.status,
      body: (text || "").slice(0, 200),
      email,
      password,
      elapsedMs,
    };
  }

  // HTTP 200 → parse body
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return {
      ok: false,
      status: "other",
      error: "invalid_json",
      body: (text || "").slice(0, 200),
      email,
      password,
      elapsedMs,
    };
  }

  const result = data.result || {};
  const bodyStatus = result.status;

  if (bodyStatus === 200 && result.token) {
    const p = decodeJwt(result.token) || {};
    return {
      ok: true,
      info: {
        email,
        password,
        uid: p.uid || "",
        customToken: result.token,
        idToken: "",
        refreshToken: "",
        displayName: p.name || "",
        elapsedMs,
        createdAt: new Date().toISOString(),
        customExp: p.exp || null,
      },
    };
  }

  if (bodyStatus === 429) {
    return {
      ok: false,
      status: "rate_limit",
      http: 429,
      body: "body_status_429",
      email,
      password,
      elapsedMs,
    };
  }

  return {
    ok: false,
    status: "other",
    bodyStatus,
    body: (text || "").slice(0, 200),
    email,
    password,
    elapsedMs,
  };
}

// ---------- HTTP handler ----------
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    // Health / info
    if (url.pathname === "/" || url.pathname === "/api/health") {
      return json({
        ok: true,
        service: "locket-register",
        version: "2.0-workers-stateless",
        time: new Date().toISOString(),
        endpoints: {
          "POST /api/register": {
            body: {
              token: "AppCheck JWT (bắt buộc)",
              emailDomain: "tuquangnam.id.vn (tuỳ chọn)",
            },
            returns:
              "{ ok:true, info:{...} } hoặc { ok:false, status:'rate_limit'|'token_dead'|'retry_exhausted'|'other'|'network_error' }",
          },
          "GET /api/decode?token=...":
            "Decode AppCheck JWT để xem exp / uid / name",
        },
      });
    }

    // Decode JWT helper
    if (url.pathname === "/api/decode" && request.method === "GET") {
      const token = url.searchParams.get("token") || "";
      const p = decodeJwt(token);
      if (!p)
        return json({ ok: false, error: "invalid JWT" }, 400);
      const now = Math.floor(Date.now() / 1000);
      return json({
        ok: true,
        payload: p,
        remaining_seconds: p.exp ? Math.max(0, p.exp - now) : 0,
        expired: p.exp ? p.exp < now : true,
      });
    }

    // Register 1 account
    if (url.pathname === "/api/register" && request.method === "POST") {
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ ok: false, error: "invalid JSON body" }, 400);
      }

      const token = (body.token || "").trim();
      const emailDomain =
        (body.emailDomain || "tuquangnam.id.vn").trim() || "tuquangnam.id.vn";

      if (!token) return json({ ok: false, error: "missing token" }, 400);

      const result = await registerOne(token, emailDomain);
      return json(result);
    }

    return json(
      { ok: false, error: "not found", path: url.pathname },
      404
    );
  },
};