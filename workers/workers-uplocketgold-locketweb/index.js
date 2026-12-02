/**
 * FIREBASE_API_KEY: Chuỗi API Key của Firebase Identity Toolkit (Identity Platform)
 * Locket Web Viewer - Cloudflare Worker Backend Complete
 * 
 * Secret cấu hình trên Cloudflare:
 *   npx wrangler secret put FIREBASE_API_KEY
 */

const LOCKET_API = 'https://api.locketcamera.com';
let PATH_PREFIX = '';
let FIREBASE_APP_ID = '1:641029076083:ios:cc8eb46290d69b234fa606';

// Thiết bị giả lập khớp chuẩn theo log ProxyPin HAR
const DEVICE = {
  installation_id: 'a1b2c3d4e5f6g7h8i9j0k1',
  bundle_id: 'com.locket.Locket',
  app_version: '2.75.0',
  build_number: '5188',
  model_info: { name: 'iPhone 13 Pro Max', model: 'iPhone13,4', hw: 'hw/iPhone13_4', ios: '18.7.8' }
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
    return json({ error: 'Lỗi kết nối Locket API', detail: e.message }, 502, cors);
  }
  if (!res.ok) {
    if (res.status === 401) {
      return json({
        error: 'Locket API 401 (Unauthenticated)',
        endpoint,
        token_project: decodeJwtClaim(idToken, 'aud'),
        detail: text.slice(0, 300)
      }, 401, cors);
    }
    return json({ error: `Locket API HTTP ${res.status}`, endpoint, detail: text.slice(0, 500) }, res.status, cors);
  }
  let data;
  try { data = JSON.parse(text); }
  catch { return json({ error: 'Phản hồi không phải JSON', endpoint, detail: text.slice(0, 300) }, 502, cors); }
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
      // 1. Đăng nhập qua Firebase Identity Toolkit
      if (path === '/api/login' && method === 'POST') {
        const body = await readJson(request);
        if (!body || !body.email || !body.password) {
          return json({ error: 'Thiếu email hoặc mật khẩu' }, 400, cors);
        }
        if (!env.FIREBASE_API_KEY) return json({ error: 'Chưa cấu hình FIREBASE_API_KEY' }, 500, cors);

        let fb, fbData;
        try {
          fb = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${env.FIREBASE_API_KEY}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'X-Ios-Bundle-Identifier': DEVICE.bundle_id, 'X-Firebase-GMPID': FIREBASE_APP_ID },
              body: JSON.stringify({ email: body.email, password: body.password, returnSecureToken: true })
            }
          );
          fbData = await fb.json();
        } catch (e) {
          return json({ error: 'Lỗi gọi Firebase API', detail: e.message }, 502, cors);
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

      // 2. Refresh Token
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
          return json({ error: 'Lỗi refresh token', detail: e.message }, 502, cors);
        }
        if (!res.ok) return json({ error: 'Refresh token đã hết hạn hoặc không hợp lệ' }, 401, cors);
        return json({
          idToken: data.id_token,
          refreshToken: data.refresh_token,
          expiresIn: data.expires_in
        }, 200, cors);
      }

      // 3. Lấy thông tin cá nhân (Profile)
      if (path === '/api/profile' && method === 'GET') {
        const idToken = getToken(request);
        if (!idToken) return json({ error: 'Thiếu Authorization Token' }, 401, cors);
        const wanted = url.searchParams.get('uid');
        const uid = wanted || decodeJwtUid(idToken);
        if (!uid) return json({ error: 'UID không hợp lệ' }, 400, cors);
        return callLocket('fetchUserV2', { user_uid: uid }, idToken, cors);
      }

      // 4. Lấy Feed Moments
      if (path === '/api/feed' && method === 'GET') {
        const idToken = getToken(request);
        if (!idToken) return json({ error: 'Thiếu Authorization Token' }, 401, cors);
        return callLocket('getLatestMomentV2', { should_count_missed_moments: true }, idToken, cors);
      }

      // 5. Lấy thông tin Bạn bè / Nhóm
      if (path === '/api/friends' && method === 'GET') {
        const idToken = getToken(request);
        if (!idToken) return json({ error: 'Thiếu Authorization Token' }, 401, cors);
        return callLocket('getGroupsState', {}, idToken, cors);
      }

      // 6. Upload Ảnh trực tiếp lên Firebase Storage (Log HAR)
      if (path === '/api/upload' && method === 'POST') {
        const idToken = getToken(request);
        if (!idToken) return json({ error: 'Thiếu Authorization Token' }, 401, cors);
        const body = await readJson(request);
        if (!body?.imageBase64) return json({ error: 'Thiếu dữ liệu tệp Base64' }, 400, cors);

        const fileName = `invite_link_previews/${Date.now()}.png`;
        const storageUrl = `https://firebasestorage.googleapis.com/v0/b/locket-img/o/${encodeURIComponent(fileName)}`;
        const binaryData = Uint8Array.from(atob(body.imageBase64), c => c.charCodeAt(0));

        const uploadRes = await fetch(storageUrl, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${idToken}`,
            'Content-Type': 'image/png'
          },
          body: binaryData
        });

        if (!uploadRes.ok) {
          return json({ error: `Upload Firebase Storage thất bại (HTTP ${uploadRes.status})` }, uploadRes.status, cors);
        }
        const data = await uploadRes.json();
        return json({ 
          success: true, 
          url: `${storageUrl}?alt=media&token=${data.downloadTokens}`
        }, 200, cors);
      }

      // 7. Đổi App Icon (Amplitude Log)
      if (path === '/api/customize-icon' && method === 'POST') {
        const idToken = getToken(request);
        if (!idToken) return json({ error: 'Thiếu Authorization Token' }, 401, cors);
        const { iconName } = await readJson(request);
        
        await fetch('https://analytics.locketcamera.com/2/httpapi', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            api_key: 'locket_amplitude_key',
            events: [{
              event_type: 'Customize the app icon',
              user_id: decodeJwtUid(idToken),
              event_properties: { icon: iconName || 'neon_pink' }
            }]
          })
        });
        return json({ success: true, icon: iconName }, 200, cors);
      }

      // 8. Custom Endpoint Execution Console (Dev)
      if (path === '/api/call' && method === 'POST') {
        const idToken = getToken(request);
        if (!idToken) return json({ error: 'Thiếu Authorization Token' }, 401, cors);
        const { endpoint, payload } = await readJson(request);
        if (!endpoint) return json({ error: 'Thiếu tên endpoint' }, 400, cors);
        return callLocket(endpoint, payload || {}, idToken, cors);
      }

      // 9. Healthcheck
      if (path === '/' || path === '/api/health') {
        return json({
          status: 'ok',
          firebase_configured: !!env.FIREBASE_API_KEY,
          device: DEVICE.model_info.name,
          app_version: DEVICE.app_version
        }, 200, cors);
      }

      return json({ error: 'Route không tồn tại', path }, 404, cors);
    } catch (err) {
      return json({ error: 'Lỗi máy chủ nội bộ', detail: err.message }, 500, cors);
    }
  }
};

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
  } catch { return null; }
}

function decodeJwtClaim(token, claim) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload))[claim] ?? null;
  } catch { return null; }
}

function mapFirebaseError(code) {
  const map = {
    EMAIL_NOT_FOUND: 'Tài khoản email không tồn tại',
    INVALID_PASSWORD: 'Mật khẩu không chính xác',
    INVALID_LOGIN_CREDENTIALS: 'Thông tin đăng nhập không hợp lệ',
    TOO_MANY_ATTEMPTS_TRY_LATER: 'Quá nhiều lần thử thất bại, thử lại sau'
  };
  return map[code] || code || 'Đăng nhập thất bại';
}