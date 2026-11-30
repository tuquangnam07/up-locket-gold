/**
 * Locket Profile Finder - Cloudflare Worker (v3)
 *
 * Nâng cấp so với v2:
 *  - Thêm extractInviteId()      : lấy invite ID từ link locket.page.link (luôn có)
 *  - Thêm extractInitialsFromHtml(): lấy initials khi user không có avatar
 *  - Sửa điều kiện "tồn tại"     : dựa trên BẤT KỲ tín hiệu thật nào
 *  - Thêm firebasestorage.googleapis.com vào fallback avatar
 *  - Map HTTP status đúng        : 400 / 404 / 502 / 504
 *  - Thêm field: invite_id, limited
 *  - makeInitials() an toàn với emoji (dùng Array.from)
 *  - Regex "not found" chấp nhận cả dấu nháy cong ’
 *
 * Endpoints:
 *  GET /                       -> health check
 *  GET /health                 -> health check
 *  GET /api/user?username=...  -> tra cứu profile
 */

const LOCKET_PROFILE_BASE = "https://locket.cam";

// Ảnh mặc định của Locket (không phải avatar thật)
const DEFAULT_AVATAR_PATTERN = /invites%2Fen\.png|invites\/en\.png/i;

// Host CDN có thể chứa avatar thật
const AVATAR_CDN_HOSTS =
  /(?:cdn2?\.locketcamera\.com|locketcamera\.com|googleusercontent\.com|firebasestorage\.googleapis\.com)/i;

/* ============================================================
 * TRÍCH XUẤT DỮ LIỆU TỪ HTML
 * ============================================================ */

/**
 * Trích xuất avatar thật từ HTML.
 * Ưu tiên:
 *   1. <img class="profile-pic-img" src="...">
 *   2. og:image (nếu không phải ảnh mặc định / asset của Locket)
 *   3. URL CDN chứa "profile_pic" (Firebase Storage / locketcamera)
 */
function extractLocketAvatar(html = "") {
  // 1. <img class="profile-pic-img"> (avatar thật)
  const profileImgMatch =
    html.match(
      /<img[^>]+class=["'][^"']*profile-pic-img[^"']*["'][^>]+src=["']([^"']+)["']/i
    ) ||
    html.match(
      /<img[^>]+src=["']([^"']+)["'][^>]+class=["'][^"']*profile-pic-img[^"']*["']/i
    );
  if (profileImgMatch) {
    const url = profileImgMatch[1].replace(/&amp;/g, "&").trim();
    if (url && !DEFAULT_AVATAR_PATTERN.test(url)) return url;
  }

  // 2. og:image (nếu không phải ảnh mặc định / asset tĩnh)
  const ogMatch =
    html.match(
      /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i
    ) ||
    html.match(
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i
    );
  if (ogMatch) {
    const url = ogMatch[1].replace(/&amp;/g, "&").trim();
    if (
      url &&
      !DEFAULT_AVATAR_PATTERN.test(url) &&
      !/locket\.cam(era)?\/(assets|_next|static|favicon|og|images)/i.test(url)
    ) {
      return url;
    }
  }

  // 3. Fallback: URL CDN chứa "profile_pic"
  const cdnMatch = html.match(
    /https?:\/\/[^\s"'<>()]+(?:cdn2?\.locketcamera\.com|locketcamera\.com|googleusercontent\.com|firebasestorage\.googleapis\.com)[^\s"'<>()]*profile_pic[^\s"'<>()]*/i
  );
  if (cdnMatch) return cdnMatch[0].replace(/&amp;/g, "&").trim();

  return "";
}

/**
 * Trích xuất UID Firebase (string 20-40 ký tự) từ HTML.
 * Ưu tiên pattern path (an toàn hơn) trước, rồi mới tới JSON.
 * Ví dụ UID: HhKOSvr9nhS4wQy1PbPKPTs3Wy52
 */
function extractUid(html = "") {
  // users%2FHhKOSvr9nhS4wQy1PbPKPTs3Wy52%2Fpublic
  // users/HhKOSvr9nhS4wQy1PbPKPTs3Wy52/public
  const uidPath = html.match(
    /users(?:%2F|\/)([A-Za-z0-9]{15,40})(?:%2F|\/)/i
  );
  if (uidPath) return uidPath[1];

  // "uid": "HhKOSvr9nhS4wQy1PbPKPTs3Wy52"
  const uidJson = html.match(/"uid"\s*:\s*"([A-Za-z0-9]{15,40})"/i);
  if (uidJson) return uidJson[1];

  return "";
}

/**
 * Trích xuất invite ID từ link locket.page.link / locket.camera/invites/...
 * Đây là tín hiệu tồn tại ĐÁNG TIN NHẤT vì luôn có trên mọi trang profile public.
 * Ví dụ: HhKOSvr9nhS4wQy1PbPKPTs3Wy52de835b41002fd18f
 *        g9eCAk20sCW035omg6bZ6IftqX33813633e91a9a8680
 */
function extractInviteId(html = "") {
  // Dạng URL-encoded: locket.camera%2Finvites%2F<id>
  // Dạng thường:      locket.camera/invites/<id>
  const m = html.match(
    /locket\.camera(?:%2F|\/)invites(?:%2F|\/)([A-Za-z0-9]{16,80})/i
  );
  return m ? m[1] : "";
}

/**
 * Trích xuất initials từ HTML khi user chưa set avatar.
 * Ví dụ: <h2 class="profile-pic-initials">MT</h2>
 */
function extractInitialsFromHtml(html = "") {
  const m = html.match(
    /<h2[^>]*class=["'][^"']*profile-pic-initials[^"']*["'][^>]*>([^<]+)<\/h2>/i
  );
  return m ? m[1].trim() : "";
}

/* ============================================================
 * TIỆN ÍCH
 * ============================================================ */

/**
 * Tạo initials từ tên.
 * Dùng Array.from() để an toàn với emoji / surrogate pairs.
 */
function makeInitials(name) {
  const words = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return "L";

  const chars = words.slice(0, 2).map((w) => {
    const arr = Array.from(w);
    return arr.length ? arr[0].toUpperCase() : "";
  });

  const result = chars.join("").trim();
  return result || "L";
}

/**
 * Chuẩn hóa input username:
 *  - Bỏ URL, @, query, hash
 *  - Trim
 */
function normalizeUsername(rawInput) {
  return String(rawInput || "")
    .trim()
    .replace(/^https?:\/\/(www\.)?locket\.cam(era)?\//i, "")
    .replace(/^@+/, "")
    .split(/[/?#]/)[0]
    .trim();
}

/* ============================================================
 * TRA CỨU ACCOUNT
 * ============================================================ */

/**
 * Kiểm tra account Locket từ HTML công khai.
 * Trả về { ok, exists, data? , error?, errorType? }
 *   errorType: "invalid" | "not_found" | "timeout" | "upstream" | "network"
 */
async function checkLocketAccount(rawInput) {
  const username = normalizeUsername(rawInput);

  if (!username || !/^[a-zA-Z0-9._-]{2,40}$/.test(username)) {
    return {
      ok: false,
      exists: false,
      errorType: "invalid",
      error:
        "Username Locket không hợp lệ (chỉ gồm chữ, số, dấu chấm hoặc gạch dưới, 2-40 ký tự).",
    };
  }

  const profileLink = `${LOCKET_PROFILE_BASE}/${username}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(profileLink, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7",
      },
    });
    clearTimeout(timer);

    if (res.status === 404 || res.status === 410) {
      return {
        ok: false,
        exists: false,
        errorType: "not_found",
        error: `Tài khoản @${username} không tồn tại trên Locket.`,
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        exists: false,
        errorType: "upstream",
        error: `Không thể kiểm tra trang Locket (mã ${res.status}).`,
      };
    }

    const html = await res.text();
    const plainText = html
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    // Trang báo không tồn tại (chấp nhận cả dấu nháy cong ’)
    if (
      /user\s*not\s*found|account\s*not\s*found|page\s*not\s*found|không\s*tìm\s*thấy|doesn[’']?t\s*exist|does\s*not\s*exist/i.test(
        plainText
      )
    ) {
      return {
        ok: false,
        exists: false,
        errorType: "not_found",
        error: `Không tìm thấy tài khoản Locket @${username}.`,
      };
    }

    // ---- Title / og:title ----
    const ogTitleMatch =
      html.match(
        /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i
      ) ||
      html.match(
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i
      );
    const titleTagMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);

    const rawTitle = (
      (ogTitleMatch && ogTitleMatch[1]) ||
      (titleTagMatch && titleTagMatch[1]) ||
      ""
    ).trim();

    const cleanedTitle = rawTitle
      .replace(/\s*[-|–—]?\s*Locket(\s*Widget)?\s*$/i, "")
      .replace(/^Add me on Locket.*$/i, "")
      .trim();

    // ---- Trích xuất các tín hiệu ----
    const uid = extractUid(html);
    const avatarUrl = extractLocketAvatar(html);
    const inviteId = extractInviteId(html);
    const htmlInitials = extractInitialsFromHtml(html);

    const hasRealAvatar = !!avatarUrl;

    // Username có xuất hiện trong HTML không?
    const escapedUsername = username.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const hasUsernameInHtml = new RegExp(`@?${escapedUsername}`, "i").test(html);

    const isGenericBrandTitle =
      !cleanedTitle ||
      /^(locket(\s*widget)?|home|sign\s*in|log\s*in|404)$/i.test(cleanedTitle);

    // Tồn tại nếu có BẤT KỲ tín hiệu thật nào
    const hasAnySignal =
      !!uid ||
      hasRealAvatar ||
      !!inviteId ||
      !!htmlInitials ||
      hasUsernameInHtml;

    if (isGenericBrandTitle && !hasAnySignal) {
      return {
        ok: false,
        exists: false,
        errorType: "not_found",
        error: `Không tìm thấy tài khoản Locket @${username}.`,
      };
    }

    const displayName = !isGenericBrandTitle ? cleanedTitle : `@${username}`;

    return {
      ok: true,
      exists: true,
      data: {
        username,
        name: displayName,
        avatar_url: avatarUrl,
        uid,
        invite_id: inviteId,
        initials: htmlInitials || makeInitials(displayName.replace(/^@+/, "")),
        profile_link: profileLink,
        // limited = true khi không lấy được tên/avatar/uid thật
        limited: !uid && !avatarUrl && !cleanedTitle,
      },
    };
  } catch (err) {
    if (err.name === "AbortError") {
      return {
        ok: false,
        exists: false,
        errorType: "timeout",
        error: "Yêu cầu đến Locket quá thời gian (timeout 8 giây).",
      };
    }
    return {
      ok: false,
      exists: false,
      errorType: "network",
      error: `Lỗi kết nối Locket: ${err.message}`,
    };
  }
}

/* ============================================================
 * HTTP HELPERS
 * ============================================================ */

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}

/**
 * Map errorType -> HTTP status phù hợp.
 */
function statusFromErrorType(errorType) {
  switch (errorType) {
    case "invalid":
      return 400;
    case "timeout":
      return 504;
    case "upstream":
      return 502;
    case "network":
      return 502;
    case "not_found":
    default:
      return 404;
  }
}

/* ============================================================
 * WORKER ENTRY
 * ============================================================ */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // ---- CORS preflight ----
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    // ---- Health check ----
    if (url.pathname === "/" || url.pathname === "/health") {
      return jsonResponse({
        success: true,
        message: "Locket Profile Finder Worker v3 is running.",
        method: "public HTML parsing (avatar + uid + invite_id + initials)",
        endpoints: {
          lookup: "/api/user?username=YOUR_USERNAME",
        },
        time: new Date().toISOString(),
      });
    }

    // ---- Lookup ----
    if (url.pathname === "/api/user" && request.method === "GET") {
      const rawUsername = (url.searchParams.get("username") || "").trim();
      const username = rawUsername.replace(/^@/, "");

      if (!username) {
        return jsonResponse(
          { success: false, exists: false, error: "Vui lòng cung cấp username." },
          400
        );
      }

      const result = await checkLocketAccount(username);

      if (!result.ok) {
        return jsonResponse(
          {
            success: false,
            exists: false,
            error: result.error,
            error_type: result.errorType || "not_found",
          },
          statusFromErrorType(result.errorType)
        );
      }

      return jsonResponse(
        { success: true, exists: true, data: result.data },
        200
      );
    }

    // ---- Fallback ----
    return jsonResponse(
      {
        success: false,
        error:
          "Không tìm thấy đường dẫn. Hãy dùng /api/user?username=... hoặc /health.",
      },
      404
    );
  },
};