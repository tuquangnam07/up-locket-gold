/**
 * Locket Profile Finder - Cloudflare Worker (v4)
 *
 * Nâng cấp so với v3:
 *  - extractUid() có fallback từ INVITE SLUG (luôn có) -> lấy được UID
 *    ngay cả khi user KHÔNG có avatar (trường hợp v3 bị miss)
 *  - Thêm parseInviteSlug(): tách UID (28 ký tự) + suffix hex (16 ký tự)
 *  - Thêm extractInviteType(): lấy type=UsernameLink
 *  - Thêm field: invite_suffix, invite_type, uid_source
 *  - HTML entity decode (&amp;) cho invite slug
 *
 * Endpoints:
 *  GET /                       -> health check
 *  GET /health                 -> health check
 *  GET /api/user?username=...  -> tra cứu profile
 */

const LOCKET_PROFILE_BASE = "https://locket.cam";

const DEFAULT_AVATAR_PATTERN = /invites%2Fen\.png|invites\/en\.png/i;

const AVATAR_CDN_HOSTS =
  /(?:cdn2?\.locketcamera\.com|locketcamera\.com|googleusercontent\.com|firebasestorage\.googleapis\.com)/i;

/* ============================================================
 * TRÍCH XUẤT DỮ LIỆU TỪ HTML
 * ============================================================ */

function extractLocketAvatar(html = "") {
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

  const cdnMatch = html.match(
    /https?:\/\/[^\s"'<>()]+(?:cdn2?\.locketcamera\.com|locketcamera\.com|googleusercontent\.com|firebasestorage\.googleapis\.com)[^\s"'<>()]*profile_pic[^\s"'<>()]*/i
  );
  if (cdnMatch) return cdnMatch[0].replace(/&amp;/g, "&").trim();

  return "";
}

/**
 * Trích xuất invite slug từ HTML.
 * Hỗ trợ cả 2 dạng URL-encoded và raw:
 *   locket.camera%2Finvites%2F<slug>%3F...
 *   locket.camera/invites/<slug>?...
 *
 * Ví dụ slug: HhKOSvr9nhS4wQy1PbPKPTs3Wy52de835b41002fd18f (44 ký tự)
 */
function extractInviteId(html = "") {
  const m = html.match(
    /locket\.camera(?:%2F|\/)invites(?:%2F|\/)([A-Za-z0-9]{16,80})/i
  );
  return m ? m[1].replace(/&amp;/g, "&") : "";
}

/**
 * Phân tích invite slug để tách UID + suffix.
 *
 * Định dạng chuẩn (theo tài liệu Locket):
 *   [ UID 28 ký tự alnum ][ Suffix 16 ký tự hex ] = 44 ký tự
 *
 * Fallback: nếu không khớp 28+16 chuẩn, vẫn thử tách theo 16 hex suffix
 * (prefix 20-40 alnum) để chống vỡ nếu Locket đổi độ dài UID.
 *
 * Trả về: { uid, suffix, isStandard, isParsed }
 */
function parseInviteSlug(slug) {
  if (!slug) return { uid: "", suffix: "", isStandard: false, isParsed: false };

  // Chuẩn: 28 alnum + 16 hex
  let m = slug.match(/^([A-Za-z0-9]{28})([0-9a-f]{16})$/);
  if (m) {
    return { uid: m[1], suffix: m[2], isStandard: true, isParsed: true };
  }

  // Fallback: prefix 20-40 alnum + 16 hex suffix
  m = slug.match(/^([A-Za-z0-9]{20,40})([0-9a-f]{16})$/);
  if (m) {
    return { uid: m[1], suffix: m[2], isStandard: false, isParsed: true };
  }

  return { uid: "", suffix: "", isStandard: false, isParsed: false };
}

/**
 * Trích xuất UID Firebase từ HTML.
 * Thứ tự ưu tiên:
 *   1. Path users/<UID>/public      (chắc chắn nhất, khi có avatar)
 *   2. JSON "uid":"..."             (khi có metadata nhúng)
 *   3. Invite slug (28 ký tự đầu)   (luôn có, kể cả khi không avatar) ⭐
 */
function extractUid(html = "") {
  // 1. Path
  const uidPath = html.match(/users(?:%2F|\/)([A-Za-z0-9]{15,40})(?:%2F|\/)/i);
  if (uidPath) return { uid: uidPath[1], source: "path" };

  // 2. JSON
  const uidJson = html.match(/"uid"\s*:\s*"([A-Za-z0-9]{15,40})"/i);
  if (uidJson) return { uid: uidJson[1], source: "json" };

  // 3. Fallback: invite slug (28 ký tự đầu)
  const slug = extractInviteId(html);
  if (slug) {
    const parsed = parseInviteSlug(slug);
    if (parsed.uid) return { uid: parsed.uid, source: "invite_slug" };
  }

  return { uid: "", source: "" };
}

/**
 * Trích xuất type của invite (vd: UsernameLink).
 * Hỗ trợ: ...invites/<slug>%3Ftype%3DUsernameLink
 *         ...invites/<slug>?type=UsernameLink
 */
function extractInviteType(html = "") {
  const m = html.match(
    /invites(?:%2F|\/)[A-Za-z0-9]+(?:%3F|\?)type(?:%3D|=)([A-Za-z0-9_]+)/i
  );
  return m ? m[1] : "";
}

function extractInitialsFromHtml(html = "") {
  const m = html.match(
    /<h2[^>]*class=["'][^"']*profile-pic-initials[^"']*["'][^>]*>([^<]+)<\/h2>/i
  );
  return m ? m[1].trim() : "";
}

/* ============================================================
 * TIỆN ÍCH
 * ============================================================ */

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
    const { uid, source: uidSource } = extractUid(html);
    const avatarUrl = extractLocketAvatar(html);
    const inviteSlug = extractInviteId(html);
    const inviteParsed = parseInviteSlug(inviteSlug);
    const inviteType = extractInviteType(html);
    const htmlInitials = extractInitialsFromHtml(html);

    const hasRealAvatar = !!avatarUrl;

    const escapedUsername = username.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const hasUsernameInHtml = new RegExp(`@?${escapedUsername}`, "i").test(html);

    const isGenericBrandTitle =
      !cleanedTitle ||
      /^(locket(\s*widget)?|home|sign\s*in|log\s*in|404)$/i.test(cleanedTitle);

    const hasAnySignal =
      !!uid ||
      hasRealAvatar ||
      !!inviteSlug ||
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
        uid_source: uidSource,          // "path" | "json" | "invite_slug" | ""
        invite_id: inviteSlug,
        invite_suffix: inviteParsed.suffix,
        invite_type: inviteType,
        invite_parsed: inviteParsed.isParsed,
        invite_standard_format: inviteParsed.isStandard,
        initials: htmlInitials || makeInitials(displayName.replace(/^@+/, "")),
        profile_link: profileLink,
        // limited = true CHỈ khi không lấy được UID VÀ không avatar VÀ không tên
        // (v4: hiếm khi true vì invite slug luôn có UID)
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

function statusFromErrorType(errorType) {
  switch (errorType) {
    case "invalid":
      return 400;
    case "timeout":
      return 504;
    case "upstream":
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

    if (url.pathname === "/" || url.pathname === "/health") {
      return jsonResponse({
        success: true,
        message: "Locket Profile Finder Worker v4 is running.",
        method: "public HTML parsing (avatar + uid + invite_slug + initials)",
        endpoints: {
          lookup: "/api/user?username=YOUR_USERNAME",
        },
        time: new Date().toISOString(),
      });
    }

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