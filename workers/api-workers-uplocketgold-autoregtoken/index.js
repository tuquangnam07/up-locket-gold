// worker.js
// Cloudflare Worker: Locket Firebase AppCheck Token Generator (API only)

// ================== CONFIG ==================
const FIREBASE_URL =
  "https://firebaseappcheck.googleapis.com/v1/projects/locket-4252a/apps/1:641029076083:ios:cc8eb46290d69b234fa606:exchangeDeviceCheckToken";

const API_KEY = "AIzaSyCQngaaXQIfJaH0aS2l7REgIjD7nL431So";

const DEFAULT_DEVICE_TOKEN =
  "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";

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
  https://tuquangnam-test.tuquangnamht2007.workers.dev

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
     curl "https://tuquangnam-test.tuquangnamht2007.workers.dev/api/tokens?count=3"

6) POST /api/tokens
   Body JSON: { "count": 3, "device_token": "..." }  (device_token tuỳ chọn)
   Hoặc:      { "count": 3, "device_tokens": ["...", "..."] }
   Nếu có nhiều device_token, Worker xoay vòng.

   Ví dụ:
     curl -X POST "https://tuquangnam-test.tuquangnamht2007.workers.dev/api/tokens" \\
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