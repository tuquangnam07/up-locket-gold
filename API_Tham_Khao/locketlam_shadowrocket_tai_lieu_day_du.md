# 📘 Phân Tích Chi Tiết Bộ Công Cụ "LocketLAM" — Mở Khóa Locket Gold Bằng Shadowrocket

> **Tài liệu phân tích kỹ thuật toàn diện**  
> Dành cho người muốn hiểu rõ: cấu trúc file, cơ chế hoạt động, URL Scheme, MITM, HTTP Script, keys/tokens/endpoints, và cách thức hoạt động tổng thể.

---

## 📑 Mục Lục

1. [Tổng Quan Dự Án](#1-tổng-quan-dự-án)
2. [Cấu Trúc Thư Mục & Vai Trò Từng File](#2-cấu-trúc-thư-mục--vai-trò-từng-file)
3. [Phân Tích Chi Tiết Từng File](#3-phân-tích-chi-tiết-từng-file)
   - 3.1. `conf.html` — Redirector cho file Config
   - 3.2. `module.html` — Redirector cho file Module
   - 3.3. `index.html` — Landing Page chính
   - 3.4. `locketlam.conf` — File cấu hình Shadowrocket
   - 3.5. `deleteHeader.js` — Script xóa header chống cache
   - 3.6. `README.md` — Tài liệu hướng dẫn
4. [Cơ Chế Hoạt Động Tổng Thể](#4-cơ-chế-hoạt-động-tổng-thể)
5. [Keys, Tokens, Endpoints & Hostnames](#5-keys-tokens-endpoints--hostnames)
6. [Shadowrocket URL Scheme — Cách Mở App Từ Trình Duyệt](#6-shadowrocket-url-scheme--cách-mở-app-từ-trình-duyệt)
7. [MITM & HTTPS Decryption — Trái Tim Của Cơ Chế](#7-mitm--https-decryption--trái-tim-của-cơ-chế)
8. [HTTP Script Hoạt Động Như Thế Nào?](#8-http-script-hoạt-động-như-thế-nào)
9. [Luồng Hoạt Động End-to-End (Từ Lúc Cài Đến Lúc Có Gold)](#9-luồng-hoạt-động-end-to-end)
10. [Rủi Ro & Lưu Ý Bảo Mật](#10-rủi-ro--lưu-ý-bảo-mật)
11. [Bảng Tra Cứu Nhanh](#11-bảng-tra-cứu-nhanh)

---

## 1. Tổng Quan Dự Án

**LocketLAM** là một bộ công cụ (toolkit) chạy trên **Shadowrocket** (ứng dụng proxy/VPN cho iOS) nhằm:

| Mục tiêu | Cách thực hiện |
|---|---|
| Mở khóa **Locket Gold VIP** (gói trả phí) | Can thiệp HTTP response từ RevenueCat API |
| Mở khóa **Remote Config** (tính năng VIP) | Can thiệp Firebase Remote Config |
| Giữ **Gold Badge** vĩnh viễn | Can thiệp API `api.locketcamera.com` |
| **Chống thu hồi** (revoke) | DNS DoH profile + xóa cache ETag |

**Thành phần chính:**

```
┌─────────────────────────────────────────────────────────┐
│  NGƯỜI DÙNG (iPhone)                                    │
│  ┌─────────────┐    ┌──────────────────┐                │
│  │  Safari     │───▶│  index.html      │                │
│  │  (Web)      │    │  (Landing Page)  │                │
│  └─────────────┘    └────────┬─────────┘                │
│                              │ URL Scheme                │
│                              ▼                           │
│  ┌──────────────────────────────────────────┐            │
│  │  Shadowrocket App                        │            │
│  │  ┌────────────────────────────────────┐  │            │
│  │  │  locketlam.conf (Config)           │  │            │
│  │  │  ├─ [MITM] intercept HTTPS         │  │            │
│  │  │  ├─ [Script] chèn JS xử lý         │  │            │
│  │  │  └─ [Header Rewrite] xóa ETag      │  │            │
│  │  └────────────────────────────────────┘  │            │
│  └──────────────────┬───────────────────────┘            │
│                     │ VPN Tunnel                         │
│                     ▼                                    │
│  ┌──────────────────────────────────────────┐            │
│  │  Locket App                              │            │
│  │  └─ Gọi API → Shadowrocket chặn & sửa   │            │
│  └──────────────────────────────────────────┘            │
└─────────────────────────────────────────────────────────┘
```

---

## 2. Cấu Trúc Thư Mục & Vai Trò Từng File

Dựa trên các file được cung cấp và tham chiếu trong `README.md`, cấu trúc dự án như sau:

```
locketlam/
├── index.html                  # Landing page hướng dẫn cài đặt
├── conf.html                   # Trang redirect → mở Config trong Shadowrocket
├── module.html                 # Trang redirect → mở Module trong Shadowrocket
├── locketlam.conf              # File cấu hình chính của Shadowrocket
├── locketlam.sgmodule          # (Được tham chiếu) Module tương đương
├── locketlam.mobileconfig      # (Được tham chiếu) Profile DNS chống thu hồi
├── deleteHeader.js             # Script xóa header ETag (đã cung cấp)
├── locketlam/
│   ├── locketlam.js            # Script chính mở khóa RevenueCat (KHÔNG cung cấp)
│   ├── locket_remote.js        # Script mở khóa Remote Config (KHÔNG cung cấp)
│   └── locket_profile.js       # Script giữ Gold Badge (KHÔNG cung cấp)
├── assets/
│   ├── banner.png              # Ảnh banner landing page
│   └── steps/
│       ├── step1_download.jpg
│       ├── step2_add_config.jpg
│       ├── step3_enable_https.jpg
│       ├── step4_generate_ca.jpg
│       ├── step5_install_profile.jpg
│       ├── step6_trust_cert.jpg
│       └── step7_connect_vpn.jpg
└── README.md
```

> ⚠️ **Lưu ý:** Các file `locketlam.js`, `locket_remote.js`, `locket_profile.js`, `locketlam.sgmodule`, `locketlam.mobileconfig` **không được cung cấp** trong prompt. Chúng được tải từ GitHub raw URL khi Shadowrocket chạy. Tài liệu này sẽ phân tích những gì có thể suy luận từ cấu hình và các file đã cho.

---

## 3. Phân Tích Chi Tiết Từng File

### 3.1. `conf.html` — Redirector cho file Config

**Mục đích:** Khi người dùng bấm nút "Thêm Config", trang này sẽ tự động mở Shadowrocket với URL scheme để nạp file `locketlam.conf`.

**Cơ chế hoạt động (2 lớp):**

```html
<!-- Lớp 1: Meta refresh (fallback nếu JS bị chặn) -->
<meta http-equiv="refresh" content="0;url=shadowrocket://config/add/https://raw.githubusercontent.com/leanhminh2104/locketlam/refs/heads/shadowrocket/locketlam.conf">

<!-- Lớp 2: JavaScript redirect (ưu tiên) -->
<script>
    window.location.href = "shadowrocket://config/add/https://raw.githubusercontent.com/leanhminh2104/locketlam/refs/heads/shadowrocket/locketlam.conf";
</script>
```

**Giải phẫu URL Scheme:**

```
shadowrocket://config/add/https://raw.githubusercontent.com/leanhminh2104/locketlam/refs/heads/shadowrocket/locketlam.conf
└─────┬─────┘ └──┬──┘ └┬┘ └─────────────────────────────────────────────────────────────────────────────────────────┘
      │          │     │
      │          │     └──► Tham số: URL raw của file .conf
      │          └────────► Hành động: "add" (thêm config)
      └───────────────────► Scheme: "shadowrocket" (mở app Shadowrocket)
```

| Thành phần | Giá trị | Ý nghĩa |
|---|---|---|
| Scheme | `shadowrocket://` | iOS gọi app Shadowrocket |
| Action | `config/add/` | Yêu cầu thêm cấu hình mới |
| Parameter | URL raw GitHub | Nguồn file `.conf` cần nạp |

**UI Fallback:** Nếu app không tự mở (ví dụ: người dùng đang dùng Chrome thay vì Safari), trang hiển thị nút bấm thủ công:

```html
<a href="shadowrocket://config/add/...">Mở Trong Shadowrocket</a>
```

**Style:** Nền `#ECFDF5` (xanh mint nhạt), box trắng, nút xanh `#10B981` — đồng bộ với branding Locket.

---

### 3.2. `module.html` — Redirector cho file Module

**Mục đích:** Tương tự `conf.html` nhưng dành cho file `.sgmodule`.

**URL Scheme khác biệt:**

```
shadowrocket://install?module=https://raw.githubusercontent.com/leanhminh2104/locketlam/refs/heads/shadowrocket/locketlam.sgmodule
└─────┬─────┘ └──┬──┘ └──┬───┘ └──────────────────────────────────────────────────────────────────────────────┘
      │          │     │
      │          │     └──► Key "module" + URL file .sgmodule
      │          └────────► Action: "install" (cài module)
      └───────────────────► Scheme
```

| Thành phần | Giá trị | Ý nghĩa |
|---|---|---|
| Scheme | `shadowrocket://` | Mở app |
| Action | `install` | Cài đặt module |
| Query Key | `module=` | Tham số module |
| Query Value | URL raw `.sgmodule` | Nguồn module |

**So sánh `conf.html` vs `module.html`:**

| | `conf.html` | `module.html` |
|---|---|---|
| Scheme path | `config/add/` | `install?module=` |
| File đích | `.conf` | `.sgmodule` |
| Cách Shadowrocket xử lý | Thêm vào tab Cấu hình | Cài như module (tự động bật/tắt) |
| Tính năng | Cần bật thủ công | Tự động áp dụng khi bật |

---

### 3.3. `index.html` — Landing Page Chính

Đây là trang web hướng dẫn hoàn chỉnh. Phân tích các phần chính:

#### 3.3.1. Tech Stack

| Thành phần | Vai trò |
|---|---|
| **Tailwind CSS (CDN)** | Framework CSS utility-first |
| **Google Fonts** | `Outfit` (display), `Plus Jakarta Sans` (body), `JetBrains Mono` (code) |
| **Feather Icons** | Bộ icon SVG nhẹ |
| **AOS (Animate On Scroll)** | Animation khi scroll |
| **Custom CSS** | Glass morphism, neon glow, bubble animation |

#### 3.3.2. Cấu Trúc Nội Dung

```
Header (sticky)
  ├─ Logo LAMDev + badge "VIP GOLD"
  └─ Link Telegram @dalymmocom

Main
  ├─ Hero Section (banner.png + 5 feature pills)
  ├─ Giới thiệu (tính năng tổng quan)
  ├─ Cài đặt nhanh 1-Click
  │   ├─ Module (.sgmodule) — khuyên dùng
  │   ├─ Config (.conf)
  │   └─ DNS Profile (.mobileconfig)
  ├─ Bảng sao chép thủ công (3 link raw)
  ├─ Danh sách 9 tính năng mở khóa
  ├─ Hướng dẫn 7 bước (có ảnh)
  ├─ Bước phụ: chống thu hồi
  ├─ FAQ (3 câu)
  └─ Footer

Floating
  ├─ Toast notification (copy thành công)
  ├─ Image lightbox modal
  └─ Back-to-top button
```

#### 3.3.3. Các Hàm JavaScript Quan Trọng

**`copyToClipboard(text)`** — Sao chép link:
```javascript
// Ưu tiên Clipboard API (cần HTTPS)
navigator.clipboard.writeText(text)
// Fallback: tạo input ẩn, select, execCommand('copy')
```

**`showToast(msg)`** — Hiển thị thông báo:
```javascript
// Thêm class opacity-100, translate-y-0
// Sau 2500ms đổi lại opacity-0, translate-y-3
```

**`openImageModal(src, caption)`** — Mở ảnh phóng to:
```javascript
// Gán src, caption, bỏ class "hidden", thêm class "flex"
```

**`toggleFaq(id)`** — Accordion FAQ:
```javascript
// Toggle class "hidden" trên faq-ans-{id}
// Xoay icon chevron 180deg
```

#### 3.3.4. Các Link Quan Trọng Trong `index.html`

| Mục đích | URL |
|---|---|
| Module 1-Click | `shadowrocket://install?module=https://raw.githubusercontent.com/.../locketlam.sgmodule` |
| Config 1-Click | `shadowrocket://config/add/https://raw.githubusercontent.com/.../locketlam.conf` |
| DNS Profile | `https://cdn.jsdelivr.net/gh/leanhminh2104/locketlam@shadowrocket/locketlam.mobileconfig` |
| Module redirect page | `https://raw.githack.com/leanhminh2104/locketlam/shadowrocket/module.html` |
| Config redirect page | `https://raw.githack.com/leanhminh2104/locketlam/shadowrocket/conf.html` |

> 💡 **raw.githack.com** vs **raw.githubusercontent.com**: `raw.githack.com` phục vụ file với đúng `Content-Type` (HTML render được), còn `raw.githubusercontent.com` trả về `text/plain` (không render HTML). Vì vậy redirect page phải dùng githack.

---

### 3.4. `locketlam.conf` — File Cấu Hình Shadowrocket

Đây là **trái tim** của bộ công cụ. Phân tích từng section:

#### 3.4.1. Metadata (Comment Headers)

```
#!name=Locket Gold
#!desc=Cấu hình Shadowrocket mở khóa Locket Gold. Phát hành bởi LAMDev x duyvinh09.
#!author=LAMDev x duyvinh09
#!upstream=https://github.com/duyvinh09/Module_IOS
#!homepage=https://dalymmo.com
#!homeprofileduyvinh09=https://duyvinh09.io.vn
#!tgchannel=https://t.me/dalymmocom
#!configUrl=https://raw.githubusercontent.com/leanhminh2104/locketlam/refs/heads/shadowrocket/locketlam.conf
#!icon=https://raw.githubusercontent.com/leanhminh2104/shadowrocket/refs/heads/locketlam/assets/img/shadowrocket.webp
#!howtouse=Shadowrocket
```

| Key | Ý nghĩa |
|---|---|
| `name` | Tên hiển thị trong Shadowrocket |
| `desc` | Mô tả ngắn |
| `author` | Tác giả (LAMDev x duyvinh09) |
| `upstream` | Repo gốc (credit) |
| `homepage` | Website chính |
| `homeprofileduyvinh09` | Profile tác giả gốc |
| `tgchannel` | Kênh Telegram hỗ trợ |
| `configUrl` | URL self-reference (để update) |
| `icon` | Icon hiển thị trong app |
| `howtouse` | App khuyến nghị dùng |

> Các key `#!` này là **metadata chuẩn của Shadowrocket**, giúp app hiển thị thông tin đẹp và cho phép update config sau này.

#### 3.4.2. `[General]` — Cấu Hình Mạng Chung

```ini
bypass-system = true
skip-proxy = 127.0.0.1, 192.168.0.0/16, 10.0.0.0/8, 172.16.0.0/12, localhost, *.local, *.crashlytics.com
tun-excluded-routes = 192.168.0.0/16, 10.0.0.0/8, 172.16.0.0/12
dns-server = system, 1.1.1.1, 8.8.8.8
ipv6 = false
```

| Directive | Giá trị | Giải thích |
|---|---|---|
| `bypass-system` | `true` | Bỏ qua các kết nối hệ thống (Apple services) |
| `skip-proxy` | Danh sách IP/domain | **Không proxy** các địa chỉ nội bộ, localhost, crashlytics |
| `tun-excluded-routes` | Dải IP private | Không route qua TUN interface (tránh xung đột mạng LAN) |
| `dns-server` | `system, 1.1.1.1, 8.8.8.8` | DNS ưu tiên: hệ thống → Cloudflare → Google |
| `ipv6` | `false` | Tắt IPv6 (tránh lỗi kết nối trên một số mạng) |

> **Tại sao `skip-proxy` lại có `*.crashlytics.com`?** Crashlytics (Firebase) dùng certificate pinning, nếu MITM sẽ gây crash app. Nên loại trừ để tránh lỗi.

#### 3.4.3. `[Rule]` — Quy Tắc Định Tuyến

```ini
FINAL,DIRECT
```

| Rule | Ý nghĩa |
|---|---|
| `FINAL,DIRECT` | **Tất cả traffic còn lại đi thẳng** (không qua proxy) |

> Đây là điểm mấu chốt: **Cấu hình này KHÔNG dùng để vượt tường lửa / proxy**. Nó chỉ dùng **MITM + Script** để can thiệp HTTP. Mọi traffic đều `DIRECT` (đi trực tiếp). VPN chỉ để bật TUN interface cho MITM hoạt động.

#### 3.4.4. `[Header Rewrite]` — Xóa ETag Khỏi Response

```ini
^https?://api.revenuecat.com/.+/(receipts$|subscribers/?(.*?)*$) header-del x-revenuecat-etag
^https?://api.revenuecat.com/.+/(receipts$|subscribers/?(.*?)*$) header-del X-RevenueCat-ETag
```

**Giải phẫu regex:**

```
^https?://api.revenuecat.com/.+/(receipts$|subscribers/?(.*?)*$)
└─┬─┘└┬┘   └──────┬─────────┘└┬┘└─┬─┘ └──────────┬──────────┘
  │   │           │            │   │              │
  │   │           │            │   │              └─ Nhóm 2: "subscribers" + path tùy chọn
  │   │           │            │   └─ Nhóm 1: "receipts" hoặc "subscribers"
  │   │           │            └─ Bất kỳ path trung gian
  │   │           └─ Host RevenueCat
  │   └─ http hoặc https
  └─ Bắt đầu chuỗi
```

**Hành động `header-del`:** Xóa header `x-revenuecat-etag` (và biến thể viết hoa) khỏi **response** trả về cho Locket.

**Tại sao cần xóa ETag?**
- RevenueCat dùng ETag để cache response.
- Nếu client gửi `If-None-Match` khớp ETag → server trả `304 Not Modified` → client dùng cache cũ (không có Gold).
- Xóa ETag → server luôn trả `200 OK` với body mới → script có thể sửa body → Locket nhận Gold.

#### 3.4.5. `[Script]` — 5 HTTP Scripts Can Thiệp

Đây là phần **quan trọng nhất**. Mỗi script có cú pháp:

```
<tên> = type=<loại>, pattern=<regex>, script-path=<URL>, requires-body=<bool>, max-size=<int>, timeout=<int>
```

**Script 1 — `revenuecat` (Mở khóa gói VIP):**
```ini
revenuecat = type=http-response, pattern=^https:\/\/api\.(revenuecat|rc-backup)\.com\/.+\/(receipts$|subscribers\/[^/]+$), script-path=https://raw.githubusercontent.com/leanhminh2104/locketlam/refs/heads/shadowrocket/locketlam/locketlam.js, requires-body=true, max-size=-1, timeout=60
```

| Thuộc tính | Giá trị | Ý nghĩa |
|---|---|---|
| `type` | `http-response` | Chạy **sau khi** nhận response từ server |
| `pattern` | `^https:\/\/api\.(revenuecat\|rc-backup)\.com\/.+\/(receipts$\|subscribers\/[^/]+$)` | Khớp endpoint kiểm tra subscription |
| `script-path` | `.../locketlam.js` | Script JS xử lý |
| `requires-body` | `true` | Script cần đọc body response |
| `max-size` | `-1` | Không giới hạn kích thước body |
| `timeout` | `60` | Timeout 60 giây |

**Chức năng (suy luận):** Sửa JSON response từ RevenueCat để báo rằng user có gói `locket_gold` active đến năm 9999.

**Script 2 — `deleteHeader` (Xóa header request):**
```ini
deleteHeader = type=http-request, pattern=^https:\/\/api\.(revenuecat|rc-backup)\.com\/.+\/(receipts|subscribers), script-path=https://raw.githubusercontent.com/leanhminh2104/locketlam/refs/heads/shadowrocket/locketlam/deleteHeader.js, timeout=60
```

| Thuộc tính | Giá trị |
|---|---|
| `type` | `http-request` (chạy **trước khi** gửi request) |
| `pattern` | Khớp endpoint receipts/subscribers |
| `script-path` | `.../deleteHeader.js` |

**Chức năng:** Xóa `If-None-Match`, `X-RevenueCat-ETag` khỏi request → server không thể trả `304`.

> 📌 **Đây là file DUY NHẤT được cung cấp đầy đủ** (dù bị obfuscate). Xem phân tích chi tiết ở mục 3.5.

**Script 3 — `locket_rc` (Mở khóa Remote Config):**
```ini
locket_rc = type=http-response, pattern=^https:\/\/firebaseremoteconfig\.googleapis\.com\/v1\/projects\/locket-4252a\/.+, script-path=https://raw.githubusercontent.com/leanhminh2104/locketlam/refs/heads/shadowrocket/locketlam/locket_remote.js, requires-body=true, max-size=-1, timeout=60
```

| Thuộc tính | Giá trị |
|---|---|
| `type` | `http-response` |
| `pattern` | `firebaseremoteconfig.googleapis.com/v1/projects/locket-4252a/...` |
| `script-path` | `.../locket_remote.js` |

**Chức năng (suy luận):** Sửa response Remote Config để bật các flag `isPremium = true`, `goldEnabled = true`, v.v. — mở khóa tính năng VIP trong app.

> 🔑 **`locket-4252a`** là **Firebase Project ID** của Locket (public, không phải secret).

**Script 4 & 5 — `locket_badge` + `locket_user` (Giữ Gold Badge):**
```ini
locket_badge = type=http-request, pattern=^https:\/\/api\.locketcamera\.com\/changeProfileInfo, script-path=.../locket_profile.js, timeout=60
locket_user = type=http-response, pattern=^https:\/\/api\.locketcamera\.com\/.+, script-path=.../locket_profile.js, requires-body=true, max-size=-1, timeout=60
```

| Script | Type | Pattern | Chức năng |
|---|---|---|---|
| `locket_badge` | `http-request` | `/changeProfileInfo` | Sửa request đổi profile → luôn set `isGoldBadge = true` |
| `locket_user` | `http-response` | Mọi API `api.locketcamera.com` | Sửa response user info → luôn trả `goldBadge: true`, `isGold: true` |

> Hai script này dùng **cùng một file** `locket_profile.js`, nhưng chạy ở 2 thời điểm khác nhau (request vs response).

#### 3.4.6. `[MITM]` — Bật Giải Mã HTTPS

```ini
hostname = %APPEND% api.revenuecat.com, api.rc-backup.com, firebaseremoteconfig.googleapis.com, api.locketcamera.com
```

| Hostname | Mục đích |
|---|---|
| `api.revenuecat.com` | API chính RevenueCat (subscription) |
| `api.rc-backup.com` | API backup RevenueCat (fallback) |
| `firebaseremoteconfig.googleapis.com` | Firebase Remote Config |
| `api.locketcamera.com` | API backend của Locket |

**`%APPEND%`** = giữ nguyên danh sách MITM cũ (nếu có) và **thêm** các hostname này vào.

> ⚠️ **MITM (Man-In-The-Middle)** yêu cầu cài **CA Certificate** của Shadowrocket vào iPhone và **bật trust** trong `Settings → General → About → Certificate Trust Settings`. Nếu không, HTTPS sẽ bị chặn hoàn toàn (không decrypt được).

---

### 3.5. `deleteHeader.js` — Script Xóa Header Chống Cache

Đây là file **bị obfuscate nặng** bằng kỹ thuật:

1. **Mảng chuỗi mã hóa base64** (`a0_0x375c()`)
2. **Hàm giải mã** (`a0_0x31e4()`)
3. **Vòng lặp xáo trộn mảng** (IIFE đầu file)
4. **Alias biến** (`var a0_0x157e36 = a0_0x31e4;`)

#### 3.5.1. Deobfuscate — Dịch Ngược

Sau khi giải mã các chuỗi, code tương đương như sau:

```javascript
// Lấy headers từ request (nếu có)
var modifiedHeaders = $request && $request.headers ? $request.headers : {};

// Hàm set header (xử lý case-insensitive)
function setHeaderValue(headers, name, value) {
    var lowerName = name.toLowerCase();
    lowerName in headers ? headers[lowerName] = value : headers[name] = value;
}

// Đặt các header cache thành chuỗi rỗng
setHeaderValue(modifiedHeaders, "X-RevenueCat-ETag", "");
setHeaderValue(modifiedHeaders, "x-revenuecat-etag", "");
setHeaderValue(modifiedHeaders, "If-None-Match", "");
setHeaderValue(modifiedHeaders, "if-none-match", "");

// Xóa hẳn các header cache
delete modifiedHeaders["X-RevenueCat-ETag"];
delete modifiedHeaders["x-revenuecat-etag"];
delete modifiedHeaders["If-None-Match"];
delete modifiedHeaders["if-none-match"];

// Trả về request đã sửa
var result = {};
result.headers = modifiedHeaders;
$done(result);
```

#### 3.5.2. Giải Thích Logic

| Bước | Hành động | Mục đích |
|---|---|---|
| 1 | `setHeaderValue(..., "")` | Đặt header thành rỗng (nếu chưa tồn tại thì tạo mới) |
| 2 | `delete modifiedHeaders[...]` | Xóa hoàn toàn header khỏi object |
| 3 | `$done({headers: modifiedHeaders})` | Trả request đã sửa cho Shadowrocket |

**Tại sao vừa set vừa delete?**
- `setHeaderValue` xử lý trường hợp key tồn tại với **case khác** (X-RevenueCat-ETag vs x-revenuecat-etag).
- Sau đó `delete` để đảm bảo **không còn header nào** dù là biến thể nào.
- Kết quả cuối: **request không còn bất kỳ header cache nào** → server luôn trả full response.

#### 3.5.3. API Shadowrocket Cho Script

| Biến/Hàm | Mô tả |
|---|---|
| `$request` | Object request hiện tại (chỉ có ở `http-request` script) |
| `$response` | Object response (chỉ có ở `http-response` script) |
| `$done(obj)` | Kết thúc script, trả object đã sửa |
| `$done({})` | Kết thúc không sửa gì |

> Script này chạy ở **`http-request`** (trước khi gửi request) → chỉ có `$request`, không có `$response`.

---

### 3.6. `README.md` — Tài Liệu Hướng Dẫn

File README cung cấp:

1. **Giới thiệu** — LocketLAM là gì, ai phát triển
2. **Bảng 9 tính năng** mở khóa (VIP, badge, icon, camera, views, caption, widget, streak, ad-free)
3. **Link cài đặt 1-Click** (module, config, DNS)
4. **Bảng sao chép thủ công** (3 link raw)
5. **Hướng dẫn 7 bước** có ảnh minh họa
6. **Bước phụ chống thu hồi** (DNS profile)
7. **FAQ 3 câu**
8. **Credit & license**

**Điểm đáng chú ý trong README:**

- **Nguồn gốc:** Phát triển dựa trên `duyvinh09/Module_IOS` → đây là **fork/cải tiến**.
- **DNS chống thu hồi:** Dùng **DoH (DNS over HTTPS)** riêng của `LAMDev x DaLyMMO.com`, chuẩn **RFC 8484**, không giới hạn 300.000 lượt truy vấn.
- **Split DNS:** Chỉ route truy vấn của Locket qua DNS riêng, còn lại dùng DNS gốc → không lag.

---

## 4. Cơ Chế Hoạt Động Tổng Thể

### 4.1. Sơ Đồ Luồng Dữ Liệu

```
┌──────────────┐
│  Locket App  │
│  (iOS)       │
└──────┬───────┘
       │ 1. Gọi API (VD: GET api.revenuecat.com/v1/subscribers/xxx)
       ▼
┌──────────────────────────────────────────────────────┐
│  Shadowrocket (VPN Tunnel)                           │
│                                                      │
│  2. [Rule] FINAL,DIRECT → đi thẳng                   │
│  3. [MITM] hostname khớp? → Decrypt HTTPS            │
│  4. [Script] http-request khớp pattern?              │
│     └─ Chạy deleteHeader.js → xóa If-None-Match      │
│  5. Gửi request đến server thật                      │
│  6. Nhận response (200 OK, body JSON)                │
│  7. [Header Rewrite] xóa ETag khỏi response          │
│  8. [Script] http-response khớp pattern?             │
│     └─ Chạy locketlam.js → sửa JSON → Gold active    │
│  9. Encrypt lại HTTPS → trả cho Locket               │
└──────────────────────────────────────────────────────┘
       │
       ▼
┌──────────────┐
│  Locket App  │
│  Nhận Gold!  │
└──────────────┘
```

### 4.2. Tại Sao Phải Dùng Cả 3 Lớp (Header Rewrite + deleteHeader + Script)?

| Lớp | Vị trí | Tác dụng |
|---|---|---|
| `[Header Rewrite]` | Response | Xóa ETag khỏi response → client không lưu cache |
| `deleteHeader.js` | Request | Xóa If-None-Match khỏi request → server không trả 304 |
| `locketlam.js` | Response body | Sửa JSON → báo Gold active |

> **Nếu thiếu 1 lớp:**
> - Thiếu `[Header Rewrite]`: response có ETag → lần sau client gửi If-None-Match → server trả 304 → script không chạy được (không có body).
> - Thiếu `deleteHeader.js`: client vẫn gửi If-None-Match cũ → server trả 304.
> - Thiếu `locketlam.js`: response gốc trả `isActive: false` → không có Gold.

### 4.3. Cơ Chế "Chống Thu Hồi" (DNS Profile)

Sau khi đã có Gold, nếu tắt VPN Shadowrocket:
- Locket vẫn gọi API kiểm tra subscription định kỳ.
- Nếu không có MITM → nhận response thật → **mất Gold**.

**Giải pháp:** Cài **DNS Profile** (`locketlam.mobileconfig`):
- Profile cấu hình **DNS DoH** riêng cho domain `api.revenuecat.com`, `api.locketcamera.com`...
- Khi Locket gọi API → DNS trả về **IP của server giả** (do LAMDev kiểm soát).
- Server giả trả response **đã sửa sẵn** (Gold active) → không cần VPN.
- **Split DNS:** Chỉ domain Locket bị ảnh hưởng, còn lại dùng DNS thường → không lag.

```
Không có DNS Profile:        Có DNS Profile:
Locket → API thật → false    Locket → DNS DoH → Server giả → Gold
```

> ⚠️ Đây là lý do **DNS profile nguy hiểm hơn VPN**: nó ảnh hưởng đến **mọi truy vấn DNS** của các domain được cấu hình, kể cả khi không bật VPN. Người dùng cần tin tưởng nhà cung cấp DNS (LAMDev).

---

## 5. Keys, Tokens, Endpoints & Hostnames

### 5.1. Bảng Tổng Hợp

| Loại | Giá Trị | File | Ghi Chú |
|---|---|---|---|
| **Firebase Project ID** | `locket-4252a` | `locketlam.conf` | Public, dùng trong URL Remote Config |
| **RevenueCat API** | `api.revenuecat.com` | `conf`, `index` | Endpoint subscription chính |
| **RevenueCat Backup** | `api.rc-backup.com` | `locketlam.conf` | Fallback |
| **Firebase Remote Config** | `firebaseremoteconfig.googleapis.com` | `locketlam.conf` | Endpoint config |
| **Locket API** | `api.locketcamera.com` | `locketlam.conf` | Backend Locket |
| **GitHub Raw Base** | `raw.githubusercontent.com/leanhminh2104/locketlam/refs/heads/shadowrocket/` | Tất cả | Nơi chứa script & config |
| **jsDelivr CDN** | `cdn.jsdelivr.net/gh/leanhminh2104/locketlam@shadowrocket/` | `index.html` | CDN cho mobileconfig |
| **raw.githack** | `raw.githack.com/leanhminh2104/locketlam/shadowrocket/` | `index.html` | Render HTML redirect page |
| **Telegram** | `t.me/dalymmocom` | `index`, `README` | Kênh hỗ trợ |
| **Website** | `dalymmo.com` | `index`, `README` | Trang chủ |
| **GitHub Repo** | `github.com/leanhminh2104/locketlam` | `index`, `README` | Source code |

### 5.2. Có "Secret Key" / "Token" Nào Không?

**Trả lời: KHÔNG có secret key/token nào trong các file được cung cấp.**

Lý do:
- Các script xử lý logic (`locketlam.js`, `locket_remote.js`, `locket_profile.js`) được **tải động** từ GitHub, không nhúng trong config.
- Không có API key, bearer token, hay private key nào trong `locketlam.conf`, `deleteHeader.js`, hay HTML.
- `locket-4252a` là **Firebase Project ID** — thông tin công khai, không phải secret (ai cũng có thể thấy trong app Locket gốc).

> 🔍 **Nếu muốn tìm secret:** phải xem trong các file JS không được cung cấp (`locketlam.js` etc.). Tuy nhiên, các script này thường chỉ **sửa JSON response**, không cần secret.

### 5.3. Các Endpoint Bị Can Thiệp — Chi Tiết Regex

| Script | Pattern Regex | Endpoint thực tế bị chặn |
|---|---|---|
| `revenuecat` | `^https:\/\/api\.(revenuecat\|rc-backup)\.com\/.+\/(receipts$\|subscribers\/[^/]+$)` | `GET /v1/subscribers/{app_user_id}` |
| `deleteHeader` | `^https:\/\/api\.(revenuecat\|rc-backup)\.com\/.+\/(receipts\|subscribers)` | `POST /v1/receipts`, `GET /v1/subscribers/...` |
| `locket_rc` | `^https:\/\/firebaseremoteconfig\.googleapis\.com\/v1\/projects\/locket-4252a\/.+` | `POST /v1/projects/locket-4252a/namespaces/firebase:fetch` |
| `locket_badge` | `^https:\/\/api\.locketcamera\.com\/changeProfileInfo` | `POST /changeProfileInfo` |
| `locket_user` | `^https:\/\/api\.locketcamera\.com\/.+` | Mọi API user info |

---

## 6. Shadowrocket URL Scheme — Cách Mở App Từ Trình Duyệt

### 6.1. Các Scheme Được Dùng

| Scheme đầy đủ | Action | Tham số | Dùng trong |
|---|---|---|---|
| `shadowrocket://config/add/<URL>` | Thêm config | URL file `.conf` | `conf.html`, `index.html` |
| `shadowrocket://install?module=<URL>` | Cài module | URL file `.sgmodule` | `module.html`, `index.html` |

### 6.2. Điều Kiện Hoạt Động

| Điều kiện | Ghi chú |
|---|---|
| Phải mở bằng **Safari** | Chrome/Firefox trên iOS không xử lý tốt custom scheme |
| App Shadowrocket **đã cài** | Nếu chưa, scheme không mở được |
| iOS **không chặn** scheme | Một số cài đặt MDM có thể chặn |
| Có **user gesture** (bấm nút) | Một số phiên bản iOS yêu cầu tương tác người dùng |

### 6.3. Tại Sao Cần `conf.html` / `module.html`?

- Link raw `shadowrocket://...` **không thể chia sẻ trực tiếp** trên web (nhiều nền tảng chặn custom scheme).
- Dùng **trang HTML trung gian** (githack) → khi user bấm link web → trang HTML tự redirect → Safari gọi scheme.
- Có **fallback button** nếu auto-redirect thất bại.

---

## 7. MITM & HTTPS Decryption — Trái Tim Của Cơ Chế

### 7.1. MITM Là Gì Trong Ngữ Cảnh Này?

**MITM (Man-In-The-Middle)** ở đây **không phải tấn công độc hại**, mà là **tính năng hợp pháp của Shadowrocket** cho phép:

1. **Chặn** kết nối HTTPS.
2. **Giả mạo certificate** (do CA của Shadowrocket ký).
3. **Decrypt** traffic → đọc/sửa body.
4. **Encrypt lại** bằng certificate giả → gửi cho app.

```
App Locket ──HTTPS──► Shadowrocket ──HTTPS──► Server thật
             (cert giả)    │      (cert thật)
                           │
                    Decrypt → Sửa → Encrypt
```

### 7.2. Yêu Cầu Cài Đặt CA Certificate

Để MITM hoạt động, user phải:

1. **Tạo CA** trong Shadowrocket (`Cấu hình → Chứng chỉ CA → Tạo mới`).
2. **Cài profile CA** vào iPhone (`Cài đặt → Đã tải về hồ sơ → Cài đặt`).
3. **Bật trust** (`Cài đặt → Cài đặt chung → Giới thiệu → Cài đặt tin cậy chứng nhận → BẬT Shadowrocket`).

> ⚠️ **Bước 6 trong hướng dẫn là quan trọng nhất** — nếu không bật trust, HTTPS sẽ bị chặn hoàn toàn (app không kết nối được).

### 7.3. Rủi Ro Của MITM

| Rủi ro | Mô tả |
|---|---|
| **Toàn bộ traffic HTTPS bị decrypt** | Không chỉ Locket — mọi app dùng các hostname trong `[MITM]` đều bị can thiệp |
| **CA certificate có thể bị lạm dụng** | Nếu CA private key bị lộ, kẻ xấu có thể giả mạo website |
| **Phụ thuộc vào script từ xa** | Script tải từ GitHub → nếu GitHub bị hack hoặc repo bị thay đổi, mã độc có thể chạy |
| **Vi phạm ToS** | Có thể vi phạm điều khoản dịch vụ của Locket/RevenueCat |

---

## 8. HTTP Script Hoạt Động Như Thế Nào?

### 8.1. Vòng Đời Script Trong Shadowrocket

```
Request của app
    │
    ▼
┌─────────────────────────┐
│ http-request script     │  ← Chạy TRƯỚC khi gửi đến server
│ (deleteHeader.js)       │     Có thể sửa $request
└──────────┬──────────────┘
           │
           ▼
    Gửi đến server thật
           │
           ▼
┌─────────────────────────┐
│ http-response script    │  ← Chạy SAU khi nhận response
│ (locketlam.js, etc.)    │     Có thể sửa $response
└──────────┬──────────────┘
           │
           ▼
    Trả về cho app
```

### 8.2. Các Loại Script

| Type | Khi nào chạy | Biến có sẵn | Dùng để |
|---|---|---|---|
| `http-request` | Trước khi gửi request | `$request` | Sửa header, body, URL request |
| `http-response` | Sau khi nhận response | `$response` | Sửa header, body response |
| `cron` | Theo lịch | (không có) | Tác vụ định kỳ |
| `rule` | Khi khớp rule | (không có) | Xử lý rule động |

### 8.3. API `$done()`

```javascript
// Trả về object đã sửa
$done({ headers: modifiedHeaders });      // Chỉ sửa headers
$done({ body: modifiedBody });            // Chỉ sửa body
$done({ headers: h, body: b });           // Sửa cả hai
$done({});                                 // Không sửa gì
$done({ status: 200, body: "..." });      // Giả lập response hoàn toàn
```

### 8.4. Script `deleteHeader.js` — Phân Tích Dòng Chảy

```javascript
// 1. Lấy headers (nếu $request tồn tại)
var modifiedHeaders = $request && $request.headers ? $request.headers : {};

// 2. Set empty (xử lý case)
setHeaderValue(modifiedHeaders, "X-RevenueCat-ETag", "");
setHeaderValue(modifiedHeaders, "x-revenuecat-etag", "");
setHeaderValue(modifiedHeaders, "If-None-Match", "");
setHeaderValue(modifiedHeaders, "if-none-match", "");

// 3. Xóa hẳn
delete modifiedHeaders["X-RevenueCat-ETag"];
delete modifiedHeaders["x-revenuecat-etag"];
delete modifiedHeaders["If-None-Match"];
delete modifiedHeaders["if-none-match"];

// 4. Trả về
$done({ headers: modifiedHeaders });
```

**Tại sao `setHeaderValue` kiểm tra `lowerName in headers`?**
- HTTP headers **case-insensitive**.
- Nếu object đã có key `x-revenuecat-etag` (lowercase), thì `headers["X-RevenueCat-ETag"] = value` sẽ tạo **key mới** (không ghi đè).
- Hàm này đảm bảo ghi đè đúng key đang tồn tại.

---

## 9. Luồng Hoạt Động End-to-End

### 9.1. Giai Đoạn Cài Đặt (7 Bước)

| Bước | Hành động | Kết quả |
|---|---|---|
| 1 | Tải Shadowrocket từ App Store | App sẵn sàng |
| 2 | Bấm "Cài Module/Config" trên `index.html` | Shadowrocket mở, nạp config |
| 3 | Bật **HTTPS Decryption** trong config | MITM sẵn sàng |
| 4 | Tạo **CA Certificate** | Có cert để giả mạo |
| 5 | Cài **profile CA** vào iPhone | iOS biết cert |
| 6 | **Bật trust** cho Shadowrocket cert | iOS tin cert |
| 7 | Bật **VPN** + mở lại Locket | Gold được kích hoạt |

### 9.2. Giai Đoạn Runtime (Khi Locket Chạy)

```
1. Locket khởi động → gọi GET api.revenuecat.com/v1/subscribers/{user_id}
2. Shadowrocket chặn (do MITM)
3. [deleteHeader.js] xóa If-None-Match, ETag khỏi request
4. Request đến RevenueCat thật
5. RevenueCat trả 200 OK với JSON (isActive: false)
6. [Header Rewrite] xóa ETag khỏi response
7. [locketlam.js] sửa JSON → isActive: true, expires: 9999
8. Shadowrocket encrypt lại → trả cho Locket
9. Locket đọc JSON → thấy Gold active → hiển thị Gold UI
```

### 9.3. Giai Đoạn "Chống Thu Hồi" (Sau Khi Tắt VPN)

```
1. User tắt VPN Shadowrocket
2. Locket gọi API kiểm tra (định kỳ)
3. DNS query cho api.revenuecat.com → được DNS Profile chặn
4. DNS trả về IP server giả của LAMDev
5. Locket kết nối server giả → nhận response "Gold active"
6. Locket tiếp tục hiển thị Gold (không cần VPN)
```

---

## 10. Rủi Ro & Lưu Ý Bảo Mật

### 10.1. Rủi Ro Kỹ Thuật

| Rủi ro | Mức độ | Giải thích |
|---|---|---|
| **Script từ xa bị thay đổi** | 🔴 Cao | `locketlam.js` tải từ GitHub → nếu repo bị compromise, mã độc chạy trên máy |
| **DNS Profile ảnh hưởng toàn hệ thống** | 🟠 Trung bình | DoH profile route mọi truy vấn của domain cấu hình |
| **CA Certificate bị lộ** | 🔴 Cao | Nếu private key CA lộ, kẻ xấu giả mạo mọi website |
| **MITM decrypt toàn bộ** | 🟠 Trung bình | Không chỉ Locket — mọi app dùng hostname trong `[MITM]` |
| **Vi phạm ToS** | 🟡 Thấp | Có thể bị Locket/RevenueCat khóa tài khoản |
| **Không tương thích iOS mới** | 🟡 Thấp | Apple có thể thay đổi cơ chế trust cert |

### 10.2. Khuyến Nghị

1. **Chỉ dùng trên tài khoản phụ** — không dùng tài khoản Locket chính.
2. **Kiểm tra script trước khi dùng** — tải `locketlam.js` về đọc (dù khó vì obfuscate).
3. **Tắt VPN sau khi có Gold** — giảm thời gian MITM hoạt động.
4. **Cân nhắc DNS Profile** — chỉ cài nếu thực sự cần chống thu hồi.
5. **Cập nhật iOS** — theo dõi nếu Apple thay đổi chính sách cert.
6. **Backup dữ liệu Locket** — đề phòng mất tài khoản.

### 10.3. Dấu Hiệu Cần Cảnh Giác

- Script tải từ **domain lạ** (không phải GitHub chính thức).
- Config có thêm `[MITM]` hostname **không liên quan** đến Locket.
- DNS Profile trỏ đến **IP lạ** ngoài dải LAMDev.
- Yêu cầu cung cấp **Apple ID / mật khẩu** (không bao giờ cần).

---

## 11. Bảng Tra Cứu Nhanh

### 11.1. URL Quan Trọng

| Mục đích | URL |
|---|---|
| Config raw | `https://raw.githubusercontent.com/leanhminh2104/locketlam/refs/heads/shadowrocket/locketlam.conf` |
| Module raw | `https://raw.githubusercontent.com/leanhminh2104/locketlam/refs/heads/shadowrocket/locketlam.sgmodule` |
| DNS Profile | `https://cdn.jsdelivr.net/gh/leanhminh2104/locketlam@shadowrocket/locketlam.mobileconfig` |
| Script chính | `https://raw.githubusercontent.com/leanhminh2104/locketlam/refs/heads/shadowrocket/locketlam/locketlam.js` |
| Script xóa header | `https://raw.githubusercontent.com/leanhminh2104/locketlam/refs/heads/shadowrocket/locketlam/deleteHeader.js` |
| Script Remote Config | `https://raw.githubusercontent.com/leanhminh2104/locketlam/refs/heads/shadowrocket/locketlam/locket_remote.js` |
| Script profile | `https://raw.githubusercontent.com/leanhminh2104/locketlam/refs/heads/shadowrocket/locketlam/locket_profile.js` |
| Landing page | `https://raw.githack.com/leanhminh2104/locketlam/shadowrocket/index.html` |
| Config redirect | `https://raw.githack.com/leanhminh2104/locketlam/shadowrocket/conf.html` |
| Module redirect | `https://raw.githack.com/leanhminh2104/locketlam/shadowrocket/module.html` |

### 11.2. URL Scheme

| Mục đích | Scheme |
|---|---|
| Thêm config | `shadowrocket://config/add/<URL_CONF>` |
| Cài module | `shadowrocket://install?module=<URL_SGMODULE>` |

### 11.3. Hostname MITM

```
api.revenuecat.com
api.rc-backup.com
firebaseremoteconfig.googleapis.com
api.locketcamera.com
```

### 11.4. Cấu Trúc `locketlam.conf`

| Section | Vai trò |
|---|---|
| `#!...` | Metadata |
| `[General]` | Cấu hình mạng (bypass, DNS, IPv6) |
| `[Rule]` | Định tuyến (`FINAL,DIRECT`) |
| `[Header Rewrite]` | Xóa ETag khỏi response |
| `[Script]` | 5 script can thiệp HTTP |
| `[MITM]` | Danh sách hostname decrypt |

### 11.5. Các Loại Script

| Tên | Type | File | Chức năng |
|---|---|---|---|
| `revenuecat` | response | `locketlam.js` | Sửa JSON subscription → Gold |
| `deleteHeader` | request | `deleteHeader.js` | Xóa cache header |
| `locket_rc` | response | `locket_remote.js` | Sửa Remote Config |
| `locket_badge` | request | `locket_profile.js` | Set Gold badge khi đổi profile |
| `locket_user` | response | `locket_profile.js` | Trả Gold badge trong user info |

---

## 📌 Kết Luận

**LocketLAM** là một bộ công cụ **MITM + HTTP Script** tinh vi, khai thác tính năng hợp pháp của Shadowrocket để:

1. **Can thiệp response** từ RevenueCat → báo Gold active.
2. **Can thiệp Remote Config** → bật flag VIP.
3. **Can thiệp Locket API** → giữ Gold badge.
4. **Xóa cache header** (ETag) → đảm bảo script luôn chạy được.
5. **DNS DoH profile** → chống thu hồi khi tắt VPN.

**Điểm mạnh:**
- Tinh gọn, chỉ can thiệp đúng endpoint cần thiết.
- Có fallback (backup domain, raw.githack, jsDelivr).
- UI hướng dẫn đẹp, chi tiết 7 bước.

**Điểm yếu / Rủi ro:**
- Phụ thuộc script từ xa (GitHub) → rủi ro supply chain.
- Yêu cầu cài CA certificate + bật trust → giảm bảo mật tổng thể.
- DNS Profile ảnh hưởng toàn hệ thống.
- Có thể vi phạm ToS của Locket/RevenueCat.

**Không có secret key/token nào** trong các file được cung cấp — logic xử lý nằm trong các script JS tải động từ GitHub (không được cung cấp đầy đủ trong prompt).

---

> 📝 **Tài liệu này được tạo dựa trên phân tích các file được cung cấp.** Các script không được cung cấp (`locketlam.js`, `locket_remote.js`, `locket_profile.js`) được suy luận chức năng từ tên file, pattern regex, và ngữ cảnh. Để hiểu đầy đủ, cần tải và deobfuscate các script đó từ GitHub.