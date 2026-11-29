/**
 * Locket Web Viewer - Cloudflare Worker
 *
 * Routes:
 *   POST /api/login      { email, password }        -> { idToken, refreshToken, localId, email }
 *   POST /api/refresh    { refreshToken }           -> { idToken, refreshToken, expiresIn }
 *   GET  /api/profile    [?uid=UID]                 -> hồ sơ của mình hoặc của người khác
 *   GET  /api/feed                                  -> moments mới nhất
 *   GET  /api/friends                               -> trạng thái nhóm/bạn bè (getGroupsState)
 *   GET  /api/health
 *
 * Secret:  wrangler secret put FIREBASE_API_KEY
 * Biến tùy chọn: ALLOWED_ORIGIN (vd https://ten-mien-cua-ban.com) để chỉ cho phép 1 origin gọi worker.
 */

const LOCKET_API = 'https://api.locketcamera.com';
// Tiền tố đường dẫn endpoint. Đã dò thực tế: endpoint nằm ngay dưới gốc (không có /v1/).
// Chỉ đặt biến LOCKET_PATH_PREFIX nếu sau này Locket đổi đường dẫn.
let PATH_PREFIX = '';
// Firebase App ID của app iOS (gửi qua header X-Firebase-GMPID như app thật)
let FIREBASE_APP_ID = '1:641029076083:ios:cc8eb46290d69b234fa606';

const DEVICE = {
  installation_id: 'a1b2c3d4e5f6g7h8i9j0k1',
  bundle_id: 'com.locket.Locket',
  app_version: '2.68.0',
  build_number: '2523',
  model_info: { name: 'iPhone 15 Pro', model: 'iPhone16,1', hw: 'hw/iPhone16_1', ios: '18.1.0' }
};

const userAgent = () =>
  `${DEVICE.bundle_id}/${DEVICE.app_version} iPhone/${DEVICE.model_info.ios} ${DEVICE.model_info.hw}`;

const analyticsData = () => ({
  ios_version: `${DEVICE.app_version}.${DEVICE.build_number}`,
  experiments: {
    flag_18: { '@type': 'type.googleapis.com/google.protobuf.Int64Value', value: '1203' },
    flag_7: { '@type': 'type.googleapis.com/google.protobuf.Int64Value', value: '800' },
    flag_10: { '@type': 'type.googleapis.com/google.protobuf.Int64Value', value: '505' }
  },
  installation_id: DEVICE.installation_id,
  platform: 'ios'
});

const locketHeaders = (idToken) => ({
  'User-Agent': userAgent(),
  'Content-Type': 'application/json; charset=utf-8',
  'Accept': '*/*',
  'x-ios-bundle-identifier': DEVICE.bundle_id,
  'x-firebase-gmpid': FIREBASE_APP_ID,
  'Authorization': `Bearer ${idToken}`
});

const locketBody = (payload = {}) =>
  JSON.stringify({ data: { ...payload, analytics: analyticsData() } });

// Gọi một endpoint của Locket và trả về phản hồi JSON của Worker
async function callLocket(endpoint, payload, idToken, cors) {
  let res, text;
  try {
    res = await fetch(`${LOCKET_API}/${PATH_PREFIX}${endpoint}`, {
      method: 'POST',
      headers: locketHeaders(idToken),
      body: locketBody(payload)
    });
    text = await res.text();
  } catch (e) {
    return json({ error: 'Lỗi gọi Locket API', detail: e.message }, 502, cors);
  }
  if (!res.ok) {
    if (res.status === 401) {
      return json({
        error: 'Locket API 401 (Unauthenticated)',
        endpoint,
        token_firebase_project: decodeJwtClaim(idToken, 'aud'),
        hint: 'Token này phải được cấp bởi đúng project Firebase của Locket. Kiểm tra FIREBASE_API_KEY.',
        detail: text.slice(0, 300)
      }, 401, cors);
    }
    return json({ error: `Locket API ${res.status}`, endpoint, sent_url: `${LOCKET_API}/${PATH_PREFIX}${endpoint}`, detail: text.slice(0, 500) }, res.status, cors);
  }
  let data;
  try { data = JSON.parse(text); }
  catch { return json({ error: 'Phản hồi không phải JSON', endpoint, detail: text.slice(0, 300) }, 502, cors); }
  // Locket thường trả { result: { data: ... } }
  return json(data?.result?.data ?? data?.data ?? data?.result ?? data, 200, cors);
}

export default {
  async fetch(request, env) {
    if (env.FIREBASE_APP_ID) FIREBASE_APP_ID = env.FIREBASE_APP_ID;
    if (env.LOCKET_PATH_PREFIX !== undefined) {
      const v = String(env.LOCKET_PATH_PREFIX).trim();
      PATH_PREFIX = (v === '' || v === 'none' || v === '/') ? '' : v.replace(/^\/+/, '').replace(/\/?$/, '/');
    }
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin'
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    try {
      // ===== Đăng nhập =====
      if (path === '/api/login' && method === 'POST') {
        const body = await readJson(request);
        if (!body) return json({ error: 'Body không hợp lệ' }, 400, cors);
        const { email, password } = body;
        if (!email || !password) return json({ error: 'Thiếu email hoặc mật khẩu' }, 400, cors);
        if (!env.FIREBASE_API_KEY) return json({ error: 'Chưa cấu hình FIREBASE_API_KEY' }, 500, cors);

        let fb, fbData;
        try {
          fb = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${env.FIREBASE_API_KEY}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'X-Ios-Bundle-Identifier': DEVICE.bundle_id, 'X-Firebase-GMPID': FIREBASE_APP_ID },
              body: JSON.stringify({ email, password, returnSecureToken: true })
            }
          );
          fbData = await fb.json();
        } catch (e) {
          return json({ error: 'Lỗi gọi Firebase', detail: e.message }, 502, cors);
        }
        if (!fb.ok) return json({ error: mapFirebaseError(fbData?.error?.message) }, 401, cors);

        return json({
          idToken: fbData.idToken,
          refreshToken: fbData.refreshToken,
          localId: fbData.localId,
          email: fbData.email,
          firebaseProject: decodeJwtClaim(fbData.idToken, 'aud')
        }, 200, cors);
      }

      // ===== Làm mới token =====
      if (path === '/api/refresh' && method === 'POST') {
        const body = await readJson(request);
        if (!body?.refreshToken) return json({ error: 'Thiếu refresh token' }, 400, cors);
        let res, data;
        try {
          res = await fetch(`https://securetoken.googleapis.com/v1/token?key=${env.FIREBASE_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Ios-Bundle-Identifier': DEVICE.bundle_id, 'X-Firebase-GMPID': FIREBASE_APP_ID },
            body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(body.refreshToken)}`
          });
          data = await res.json();
        } catch (e) {
          return json({ error: 'Lỗi refresh', detail: e.message }, 502, cors);
        }
        if (!res.ok) return json({ error: 'Refresh token không hợp lệ' }, 401, cors);
        return json({
          idToken: data.id_token,
          refreshToken: data.refresh_token,
          expiresIn: data.expires_in
        }, 200, cors);
      }

      // ===== Các route cần token =====
      if (['/api/profile', '/api/feed', '/api/friends'].includes(path) && method === 'GET') {
        const idToken = getToken(request);
        if (!idToken) return json({ error: 'Thiếu token' }, 401, cors);

        if (path === '/api/profile') {
          const wanted = url.searchParams.get('uid');
          const uid = wanted || decodeJwtUid(idToken);
          if (!uid || !/^[A-Za-z0-9_-]{6,128}$/.test(uid)) {
            return json({ error: 'UID không hợp lệ' }, 400, cors);
          }
          return callLocket('fetchUserV2', { user_uid: uid }, idToken, cors);
        }
        if (path === '/api/feed') {
          return callLocket('getLatestMomentV2', { should_count_missed_moments: true }, idToken, cors);
        }
        return callLocket('getGroupsState', {}, idToken, cors);
      }

      // ===== Health =====
      if (path === '/' || path === '/api/health') {
        return json({
          status: 'ok',
          firebase_configured: !!env.FIREBASE_API_KEY,
          routes: [
            'POST /api/login', 'POST /api/refresh',
            'GET /api/profile[?uid=]', 'GET /api/feed', 'GET /api/friends'
          ]
        }, 200, cors);
      }

      return json({ error: 'Route không tồn tại', path }, 404, cors);
    } catch (err) {
      return json({ error: 'Lỗi không xác định', detail: err.message }, 500, cors);
    }
  }
};

// ===== Helpers =====
function json(data, status, extra) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra }
  });
}

async function readJson(request) {
  try { return await request.json(); } catch { return null; }
}

function getToken(req) {
  const h = req.headers.get('Authorization');
  return h?.startsWith('Bearer ') ? h.slice(7) : null;
}

function decodeJwtUid(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(atob(payload));
    return decoded.user_id || decoded.sub || null;
  } catch {
    return null;
  }
}

function decodeJwtClaim(token, claim) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload))[claim] ?? null;
  } catch {
    return null;
  }
}

function mapFirebaseError(code) {
  const map = {
    EMAIL_NOT_FOUND: 'Email không tồn tại',
    INVALID_PASSWORD: 'Mật khẩu sai',
    INVALID_LOGIN_CREDENTIALS: 'Email hoặc mật khẩu không đúng',
    TOO_MANY_ATTEMPTS_TRY_LATER: 'Quá nhiều lần thử, vui lòng đợi'
  };
  return map[code] || code || 'Đăng nhập thất bại';
}