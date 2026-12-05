// worker.js
// Cloudflare Worker: Locket Firebase AppCheck Token Generator (API only)

// ================== CONFIG ==================
const FIREBASE_URL =
  "https://firebaseappcheck.googleapis.com/v1/projects/locket-4252a/apps/1:641029076083:ios:cc8eb46290d69b234fa606:exchangeDeviceCheckToken";

const API_KEY = "AIzaSyCQngaaXQIfJaH0aS2l7REgIjD7nL431So";

const DEFAULT_DEVICE_TOKEN = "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";

// Delay giữa các lần gọi Firebase (ms) — quan trọng để tránh trùng token
const DELAY_BETWEEN_CALLS = 1000;

// ================== HELPERS ==================
function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type, authorization",
      "cache-control": "no-store",
      ...extraHeaders,
    },
  });
}

function text(body, status = 200, contentType = "text/plain; charset=utf-8") {
  return new Response(body, {
    status,
    headers: {
      "content-type": contentType,
      "access-control-allow-origin": "*",
      "cache-control": "no-store",
    },
  });
}

function cors() {
  return new Response(null, {
    status: 204,
    headers: {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type, authorization",
    },
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Base64URL decode → string
function b64urlDecode(str) {
  try {
    str = str.replace(/-/g, "+").replace(/_/g, "/");
    const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
    const bin = atob(str + pad);
    // decode UTF-8
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

// Decode JWT (không verify signature — chỉ đọc payload)
function decodeJwt(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const header = b64urlDecode(parts[0]);
  const payload = b64urlDecode(parts[1]);
  if (!header || !payload) return null;

  let headerObj, payloadObj;
  try {
    headerObj = JSON.parse(header);
    payloadObj = JSON.parse(payload);
  } catch {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  const exp = payloadObj.exp ?? null;
  const iat = payloadObj.iat ?? null;
  const expiresIn = exp != null ? exp - now : null;

  return {
    header: headerObj,
    payload: payloadObj,
    // Trường tóm tắt cho client hiển thị
    sub: payloadObj.sub ?? null,
    aud: payloadObj.aud ?? null,
    iss: payloadObj.iss ?? null,
    provider: payloadObj.provider ?? null,
    iat,
    exp,
    jti: payloadObj.jti ?? null,
    // Thời gian thực
    now,
    issued_at: iat != null ? new Date(iat * 1000).toISOString() : null,
    expires_at: exp != null ? new Date(exp * 1000).toISOString() : null,
    expires_in: expiresIn, // giây còn lại
    valid: exp != null ? exp > now : null,
  };
}

// ================== FIREBASE ==================
async function fetchToken(deviceToken) {
  const res = await fetch(FIREBASE_URL, {
    method: "POST",
    headers: {
      "Host": "firebaseappcheck.googleapis.com",
      "Content-Type": "application/json",
      "User-Agent": "Locket/5188 CFNetwork/3826.600.41.2.1 Darwin/24.6.0",
      "X-Ios-Bundle-Identifier": "com.locket.Locket",
      "X-Goog-Api-Key": API_KEY,
      "Accept": "*/*",
      "Accept-Language": "vi-VN,vi;q=0.9",
    },
    body: JSON.stringify({ device_token: deviceToken, limited_use: false }),
  });

  const txt = await res.text();
  let data;
  try { data = JSON.parse(txt); } catch { data = { raw: txt }; }

  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: data?.error?.message || data?.error || "unknown error",
      raw: data,
    };
  }
  return {
    ok: true,
    status: res.status,
    token: data.token,
    ttl: data.ttl,
  };
}

// Lấy N token tuần tự, delay giữa các lần để tránh trùng
async function fetchTokensSequential(count, deviceToken, { delay = DELAY_BETWEEN_CALLS } = {}) {
  const results = [];
  for (let i = 0; i < count; i++) {
    if (i > 0) await sleep(delay);
    const r = await fetchToken(deviceToken);
    results.push(r);
    // Nếu lỗi nặng (401/403/429) thì dừng sớm
    if (!r.ok && [401, 403, 429].includes(r.status)) break;
  }
  return results;
}

// Build kết quả cuối cùng
function buildTokensResponse(results) {
  const tokens = [];
  const errors = [];
  const seen = new Set();

  results.forEach((r, i) => {
    if (!r.ok) {
      errors.push({ index: i, status: r.status, error: r.error });
      return;
    }
    const decoded = decodeJwt(r.token);
    const key = decoded?.jti || r.token;
    const duplicate = seen.has(key);
    seen.add(key);

    tokens.push({
      index: i,
      token: r.token,
      ttl: r.ttl,
      duplicate,
      jwt: decoded
        ? {
            sub: decoded.sub,
            aud: decoded.aud,
            iss: decoded.iss,
            provider: decoded.provider,
            iat: decoded.iat,
            exp: decoded.exp,
            jti: decoded.jti,
            issued_at: decoded.issued_at,
            expires_at: decoded.expires_at,
            expires_in: decoded.expires_in,
            valid: decoded.valid,
          }
        : null,
    });
  });

  const duplicates = tokens.filter((t) => t.duplicate).length;
  return { tokens, errors, duplicates };
}

// ================== ROUTES ==================
const HELP_TEXT = `Locket Firebase AppCheck Token Generator — API Help
======================================================

BASE URL
  https://api-workers-uplocketgold-autoregtoken.tuquangnamht2007.workers.dev

ENDPOINTS
---------

1) GET  /
   Thông tin Worker (JSON). Không trả token.

2) GET  /help
   Trang hướng dẫn này (text/plain).

3) GET  /health
   Health check. Trả { status: "ok", time: ... }.

4) GET  /api/info
   Thông tin cấu hình: delay giữa các lần gọi, endpoint Firebase,
   giới hạn count, ... (không lộ device_token).

5) GET  /api/tokens?count=N
   Lấy N token tuần tự (delay 1s giữa các lần để tránh trùng).
   - count: 1..50 (mặc định 1)
   - Mỗi token trả kèm JWT decode (sub, exp, iat, jti, provider, expires_in, ...)

   Ví dụ:
     curl "https://api-workers-uplocketgold-autoregtoken.tuquangnamht2007.workers.dev/api/tokens?count=3"

6) POST /api/tokens
   Body JSON: { "count": 3, "device_token": "..." }  (device_token tuỳ chọn)
   Hoặc:      { "count": 3, "device_tokens": ["...", "..."] }
   Nếu có nhiều device_token, Worker xoay vòng.

   Ví dụ:
     curl -X POST "https://api-workers-uplocketgold-autoregtoken.tuquangnamht2007.workers.dev/api/tokens" \\
       -H "Content-Type: application/json" \\
       -d '{"count": 3}'

7) GET  /api/validate?token=JWT
   Kiểm tra token còn hạn không (decode, không verify signature).
   Trả: { valid: true/false, expires_in, expires_at, ... }

8) POST /api/validate
   Body JSON: { "token": "JWT" } hoặc { "tokens": ["JWT1", "JWT2"] }
   Trả mảng kết quả.

9) GET  /api/decode?token=JWT
   Decode JWT, trả header + payload + thông tin thời gian.

10) POST /api/decode
    Body JSON: { "token": "JWT" } hoặc { "tokens": [...] }

RESPONSE FORMAT — /api/tokens
-----------------------------
{
  "requested": 3,
  "success": 3,
  "failed": 0,
  "duplicates": 0,
  "delay_ms": 1000,
  "generated_at": "2025-...",
  "tokens": [
    {
      "index": 0,
      "token": "eyJ...",
      "ttl": "3600s",
      "duplicate": false,
      "jwt": {
        "sub": "1:641029076083:ios:cc8eb46290d69b234fa606",
        "aud": ["projects/641029076083", "projects/locket-4252a"],
        "iss": "https://firebaseappcheck.googleapis.com/641029076083",
        "provider": "device_check_device_identification",
        "iat": 1796221625,
        "exp": 1796225225,
        "jti": "i9V4Lr3ooBfbv0azq3M-BY7JWuN-rMlSInDD83TIf8U",
        "issued_at": "2025-...",
        "expires_at": "2025-...",
        "expires_in": 3600,
        "valid": true
      }
    }
  ],
  "errors": []
}

GHI CHÚ
-------
- Worker gọi Firebase TUẦN TỰ với delay 1000ms để tránh Firebase trả
  cùng 1 token cho các request đến quá gần nhau.
- Nếu thấy "duplicate": true → token trùng với token trước đó trong
  cùng response (Firebase vẫn trả cùng jti). Tăng delay hoặc giảm count.
- Token có hạn 3600s (1 giờ). Client nên kiểm tra expires_in trước khi dùng.
- Signature JWT KHÔNG được verify (Worker không có public key của Firebase).
  Chỉ decode để đọc metadata.
`;

function buildInfo(env) {
  return {
    name: "locket-appcheck-token-generator",
    version: "2.0.0",
    endpoints: [
      "GET  /",
      "GET  /help",
      "GET  /health",
      "GET  /api/info",
      "GET  /api/tokens?count=N",
      "POST /api/tokens",
      "GET  /api/validate?token=JWT",
      "POST /api/validate",
      "GET  /api/decode?token=JWT",
      "POST /api/decode",
    ],
    firebase_endpoint: FIREBASE_URL.split("/exchangeDeviceCheckToken")[0] + "/exchangeDeviceCheckToken",
    delay_between_calls_ms: DELAY_BETWEEN_CALLS,
    max_count: 50,
    default_count: 1,
    token_ttl: "3600s",
    jwt_verify_signature: false,
    jwt_decode_fields: ["sub", "aud", "iss", "provider", "iat", "exp", "jti", "issued_at", "expires_at", "expires_in", "valid"],
    note: "Worker gọi Firebase tuần tự với delay để tránh trùng token.",
  };
}

// ================== MAIN ==================
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (method === "OPTIONS") return cors();

    try {
      // ---- GET / ----
      if (path === "/" && method === "GET") {
        return json({
          service: "Locket AppCheck Token Generator",
          version: "2.0.0",
          help: "/help",
          endpoints: [
            "GET  /help",
            "GET  /health",
            "GET  /api/info",
            "GET  /api/tokens?count=N",
            "POST /api/tokens",
            "GET  /api/validate?token=JWT",
            "POST /api/validate",
            "GET  /api/decode?token=JWT",
            "POST /api/decode",
          ],
        });
      }

      // ---- GET /help ----
      if (path === "/help" && method === "GET") {
        return text(HELP_TEXT, 200, "text/plain; charset=utf-8");
      }

      // ---- GET /health ----
      if (path === "/health" && method === "GET") {
        return json({ status: "ok", time: new Date().toISOString() });
      }

      // ---- GET /api/info ----
      if (path === "/api/info" && method === "GET") {
        return json(buildInfo(env));
      }

      // ---- /api/tokens ----
      if (path === "/api/tokens") {
        let count = 1;
        let deviceTokens = [];

        if (method === "GET") {
          count = parseInt(url.searchParams.get("count") || "1", 10);
          deviceTokens = url.searchParams.getAll("device_token");
        } else if (method === "POST") {
          const body = await request.json().catch(() => ({}));
          count = parseInt(body.count ?? 1, 10);
          if (Array.isArray(body.device_tokens)) deviceTokens = body.device_tokens;
          else if (typeof body.device_token === "string") deviceTokens = [body.device_token];
        } else {
          return json({ error: "Method not allowed" }, 405);
        }

        if (!Number.isFinite(count) || count < 1) count = 1;
        if (count > 50) count = 50;

        const delay = parseInt(url.searchParams.get("delay") || String(DELAY_BETWEEN_CALLS), 10);
        const safeDelay = Number.isFinite(delay) && delay >= 0 ? Math.min(delay, 10000) : DELAY_BETWEEN_CALLS;

        if (deviceTokens.length === 0) deviceTokens = [DEFAULT_DEVICE_TOKEN];

        // Gọi tuần tự: nếu có nhiều device_token thì xoay vòng
        const results = [];
        for (let i = 0; i < count; i++) {
          if (i > 0) await sleep(safeDelay);
          const dt = deviceTokens[i % deviceTokens.length];
          const r = await fetchToken(dt);
          results.push(r);
          if (!r.ok && [401, 403, 429].includes(r.status)) break;
        }

        const { tokens, errors, duplicates } = buildTokensResponse(results);

        return json({
          requested: count,
          success: tokens.length,
          failed: errors.length,
          duplicates,
          delay_ms: safeDelay,
          generated_at: new Date().toISOString(),
          tokens,
          errors,
          note:
            duplicates > 0
              ? "Có token trùng (cùng jti). Tăng ?delay= hoặc giảm count."
              : undefined,
        });
      }

      // ---- /api/validate ----
      if (path === "/api/validate") {
        let inputTokens = [];

        if (method === "GET") {
          const t = url.searchParams.get("token");
          if (t) inputTokens = [t];
        } else if (method === "POST") {
          const body = await request.json().catch(() => ({}));
          if (Array.isArray(body.tokens)) inputTokens = body.tokens;
          else if (typeof body.token === "string") inputTokens = [body.token];
        } else {
          return json({ error: "Method not allowed" }, 405);
        }

        if (inputTokens.length === 0) {
          return json({ error: "Missing token. Dùng ?token=... hoặc body { token }" }, 400);
        }

        const results = inputTokens.map((t) => {
          const d = decodeJwt(t);
          if (!d) return { valid: false, error: "Invalid JWT format" };
          return {
            valid: d.valid,
            expires_in: d.expires_in,
            expires_at: d.expires_at,
            issued_at: d.issued_at,
            sub: d.sub,
            jti: d.jti,
            provider: d.provider,
          };
        });

        if (method === "GET") return json(results[0]);
        return json({ count: results.length, results });
      }

      // ---- /api/decode ----
      if (path === "/api/decode") {
        let inputTokens = [];

        if (method === "GET") {
          const t = url.searchParams.get("token");
          if (t) inputTokens = [t];
        } else if (method === "POST") {
          const body = await request.json().catch(() => ({}));
          if (Array.isArray(body.tokens)) inputTokens = body.tokens;
          else if (typeof body.token === "string") inputTokens = [body.token];
        } else {
          return json({ error: "Method not allowed" }, 405);
        }

        if (inputTokens.length === 0) {
          return json({ error: "Missing token. Dùng ?token=... hoặc body { token }" }, 400);
        }

        const results = inputTokens.map((t) => {
          const d = decodeJwt(t);
          if (!d) return { error: "Invalid JWT format" };
          return d;
        });

        if (method === "GET") return json(results[0]);
        return json({ count: results.length, results });
      }

      return json({ error: "Not found", path, help: "/help" }, 404);
    } catch (e) {
      return json({ error: e?.message || String(e) }, 500);
    }
  },
};