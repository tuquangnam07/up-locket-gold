// ============================================================
// Locket Web Dashboard – Cloudflare Worker (proxy)
// Không cần Durable Object: WebSocket được proxy trực tiếp.
// ============================================================

const FIREBASE_API_KEY = "AIzaSyCQngaaXQIfJaH0aS2l7REgIjD7nL431So";
const FIREBASE_APP_ID = "1:641029076083:ios:cc8eb46290d69b234fa606";
const FIREBASE_AUTH_URL = "https://identitytoolkit.googleapis.com/v1/accounts";
const FIREBASE_TOKEN_URL = "https://securetoken.googleapis.com/v1/token";

const LOCKET_API = "https://api.locketcamera.com";
// Worker không fetch được "wss://" – phải dùng "https://" + header Upgrade
const LOCKET_WS = "https://api.locketcamera.com/wss_v2/chat";

const IOS_BUNDLE_ID = "com.locket.Locket";
const IOS_USER_AGENT = "Locket/2.70.0 (iPhone; iOS 17.0; Scale/3.00)";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

// Header Firebase iOS SDK luôn gửi (key bị giới hạn theo app iOS)
const firebaseHeaders = (extra = {}) => ({
  "X-Ios-Bundle-Identifier": IOS_BUNDLE_ID,
  "X-Firebase-GMPID": FIREBASE_APP_ID,
  "User-Agent": IOS_USER_AGENT,
  ...extra,
});

// ------------------------------------------------------------
// Gọi Locket API. Nếu body là FormData thì KHÔNG set Content-Type
// (fetch tự thêm boundary).
// ------------------------------------------------------------
async function callLocket(path, { method = "GET", body, idToken } = {}) {
  const headers = {
    "X-Ios-Bundle-Identifier": IOS_BUNDLE_ID,
    "X-Firebase-GMPID": FIREBASE_APP_ID,
    "User-Agent": IOS_USER_AGENT,
    Accept: "application/json",
  };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  if (body !== undefined && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = typeof body === "string" ? body : JSON.stringify(body);
  }

  const resp = await fetch(`${LOCKET_API}${path}`, { method, headers, body });
  const text = await resp.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text.slice(0, 500) };
  }
  return { status: resp.status, data };
}

const getToken = (request) => {
  const auth = request.headers.get("Authorization") || "";
  return auth.replace(/^Bearer\s+/i, "") || null;
};

// Trả lỗi upstream kèm chi tiết để dễ debug trên frontend
function relay({ status, data }) {
  if (status >= 400 && data && !data.error) {
    return json(
      { error: `Locket API trả về ${status}`, upstreamStatus: status, detail: data },
      status
    );
  }
  return json(data, status);
}

// ------------------------------------------------------------
// Auth
// ------------------------------------------------------------
async function handleLogin(request) {
  const { email, password } = await request.json().catch(() => ({}));
  if (!email || !password) return json({ error: "Thiếu email hoặc mật khẩu" }, 400);

  const resp = await fetch(
    `${FIREBASE_AUTH_URL}:signInWithPassword?key=${FIREBASE_API_KEY}`,
    {
      method: "POST",
      headers: firebaseHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    }
  );
  const data = await resp.json();
  if (!resp.ok) return json({ error: data.error?.message || "Đăng nhập thất bại" }, resp.status);

  return json({
    idToken: data.idToken,
    refreshToken: data.refreshToken,
    localId: data.localId,
    email: data.email,
    expiresIn: data.expiresIn,
  });
}

async function handleRefresh(request) {
  const { refreshToken } = await request.json().catch(() => ({}));
  if (!refreshToken) return json({ error: "Thiếu refreshToken" }, 400);

  const resp = await fetch(`${FIREBASE_TOKEN_URL}?key=${FIREBASE_API_KEY}`, {
    method: "POST",
    headers: firebaseHeaders({ "Content-Type": "application/x-www-form-urlencoded" }),
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }),
  });
  const data = await resp.json();
  if (!resp.ok) return json({ error: data.error?.message || "Làm mới token thất bại" }, resp.status);

  return json({
    idToken: data.id_token,
    refreshToken: data.refresh_token,
    localId: data.user_id,
    expiresIn: data.expires_in,
  });
}

// ------------------------------------------------------------
// Đăng moment: upload media -> tạo moment
// ------------------------------------------------------------
async function handlePostMoment(request, idToken) {
  const ctype = request.headers.get("Content-Type") || "";
  if (!ctype.includes("multipart/form-data")) {
    return json({ error: "Cần gửi multipart/form-data (image + caption)" }, 415);
  }

  const form = await request.formData();
  const image = form.get("image");
  const caption = form.get("caption") || "";
  if (!image || typeof image === "string") return json({ error: "Thiếu file ảnh" }, 400);

  // Bước 1: upload lên /api/media/upload
  const up = new FormData();
  up.append("file", image, image.name || "moment.jpg");
  const uploaded = await callLocket("/api/media/upload", { method: "POST", body: up, idToken });
  if (uploaded.status >= 400) {
    return json(
      { error: "Upload media thất bại", upstreamStatus: uploaded.status, detail: uploaded.data },
      502
    );
  }

  const d = uploaded.data;
  const imageUrl = d.url || d.imageUrl || d.image_url || d.mediaUrl || d.path || d.data?.url;
  if (!imageUrl) {
    return json({ error: "Locket không trả về URL ảnh", detail: d }, 502);
  }

  // Bước 2: tạo moment
  const moment = await callLocket("/api/moments", {
    method: "POST",
    body: { caption, imageUrl, image_url: imageUrl },
    idToken,
  });
  return relay(moment);
}

// ------------------------------------------------------------
// WebSocket proxy: /ws?token=...
// ------------------------------------------------------------
async function handleWebSocket(request, url) {
  if (request.headers.get("Upgrade") !== "websocket") {
    return new Response("Expected Upgrade: websocket", { status: 426 });
  }
  const token = url.searchParams.get("token");
  if (!token) return new Response("Missing token", { status: 401 });

  const upstream = await fetch(`${LOCKET_WS}?token=${encodeURIComponent(token)}`, {
    headers: {
      Upgrade: "websocket",
      Authorization: `Bearer ${token}`,
      "X-Ios-Bundle-Identifier": IOS_BUNDLE_ID,
      "User-Agent": IOS_USER_AGENT,
    },
  });
  const upWs = upstream.webSocket;
  if (upstream.status !== 101 || !upWs) {
    return new Response(`Upstream WebSocket failed (${upstream.status})`, { status: 502 });
  }

  const pair = new WebSocketPair();
  const [client, server] = Object.values(pair);
  server.accept();
  upWs.accept();

  server.addEventListener("message", (e) => upWs.send(e.data));
  upWs.addEventListener("message", (e) => server.send(e.data));
  server.addEventListener("close", () => { try { upWs.close(1000); } catch {} });
  upWs.addEventListener("close", () => { try { server.close(1000); } catch {} });
  upWs.addEventListener("error", () => { try { server.close(1011); } catch {} });

  return new Response(null, { status: 101, webSocket: client });
}

// ------------------------------------------------------------
// Router
// ------------------------------------------------------------
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method;

    if (method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    try {
      if (path === "/ws") return await handleWebSocket(request, url);

      if (path === "/api/login" && method === "POST") return await handleLogin(request);
      if ((path === "/api/token/refresh" || path === "/api/refresh") && method === "POST") {
        return await handleRefresh(request);
      }

      // Mọi route còn lại cần đăng nhập
      if (path.startsWith("/api/")) {
        const idToken = getToken(request);
        if (!idToken) return json({ error: "Chưa đăng nhập" }, 401);

        if (path === "/api/moments" && method === "POST") {
          return await handlePostMoment(request, idToken);
        }

        // Proxy trực tiếp: profile, profile/update, friends, friends/request,
        // moments/latest, moments/{uid}/react|views, DELETE moments/{uid},
        // chat/messages..., media/upload
        const hasBody = !["GET", "HEAD", "DELETE"].includes(method);
        let body;
        if (hasBody) {
          const ct = request.headers.get("Content-Type") || "";
          body = ct.includes("multipart/form-data") ? await request.formData() : await request.text();
          if (body === "") body = undefined;
        }
        const result = await callLocket(`${path}${url.search}`, { method, body, idToken });
        return relay(result);
      }

      return json({ error: "Không tìm thấy route" }, 404);
    } catch (err) {
      console.error(err);
      return json({ error: err.message || "Lỗi nội bộ" }, 500);
    }
  },
};
