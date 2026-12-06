# 📚 TÀI LIỆU TỔNG HỢP ĐẦY ĐỦ — THƯ VIỆN `locketlam`

> Tổng hợp từ toàn bộ source code thực tế (`client.py`, `device.py`, `session.py`, `user.py`,
> `friends.py`, `chat.py`, `moments.py`, `caption_presets.json`, `__init__.py`, `exceptions.py`)
> và tài liệu đi kèm (`README`, `FEATURES`, `INTEGRATION`) mà bạn đã upload.
>
> **Phiên bản:** 1.0.2 · **Tác giả:** LAMDev x DaLyMMO.com · **License:** MIT
> **Bản chất:** Đây là thư viện **dịch ngược (reverse-engineered)**, không chính thức, không
> thuộc sở hữu hay được Locket Camera, Inc. bảo trợ. Dùng để học tập/tích hợp cá nhân, cần tuân
> thủ Điều khoản Dịch vụ của Locket.

---

## MỤC LỤC

1. [Kiến trúc tổng thể](#1-kiến-trúc-tổng-thể)
2. [Cài đặt](#2-cài-đặt)
3. [Cơ chế hoạt động cốt lõi](#3-cơ-chế-hoạt-động-cốt-lõi)
   - 3.1 [Giả lập thiết bị iOS — `DeviceProfile`](#31-giả-lập-thiết-bị-ios--deviceprofile)
   - 3.2 [Xác thực & phiên — `SessionManager`](#32-xác-thực--phiên--sessionmanager)
   - 3.3 [Cơ chế gọi API — `LocketClient.post_api()`](#33-cơ-chế-gọi-api--locketclientpost_api)
4. [Danh mục API đầy đủ theo module](#4-danh-mục-api-đầy-đủ-theo-module)
   - 4.1 [`client.user` — UserModule](#41-clientuser--usermodule)
   - 4.2 [`client.moments` — MomentsModule](#42-clientmoments--momentsmodule)
   - 4.3 [`client.friends` — FriendsModule](#43-clientfriends--friendsmodule)
   - 4.4 [`client.chat` — ChatModule](#44-clientchat--chatmodule)
5. [Hệ thống nhãn màu / Caption Presets](#5-hệ-thống-nhãn-màu--caption-presets)
6. [Pipeline nén video H.265/HEVC](#6-pipeline-nén-video-h265hevc)
7. [Hệ thống Exception](#7-hệ-thống-exception)
8. [Lưu trữ phiên & lịch sử cục bộ (file-based cache)](#8-lưu-trữ-phiên--lịch-sử-cục-bộ-file-based-cache)
9. [Danh sách endpoint Locket API đã biết (Cloud Functions)](#9-danh-sách-endpoint-locket-api-đã-biết-cloud-functions)
10. [Ví dụ sử dụng tổng hợp](#10-ví-dụ-sử-dụng-tổng-hợp)
11. [Giới hạn kỹ thuật & lưu ý quan trọng](#11-giới-hạn-kỹ-thuật--lưu-ý-quan-trọng)
12. [Đóng gói & phát hành (packaging)](#12-đóng-gói--phát-hành-packaging)
13. [Lưu ý trách nhiệm sử dụng](#13-lưu-ý-trách-nhiệm-sử-dụng)

---

## 1. KIẾN TRÚC TỔNG THỂ

```
locketlam/
├── __init__.py              -> Export công khai: LocketClient, DeviceProfile, SessionManager,
│                                NoteType, ReactionEmoji, các exception
├── client.py                -> LocketClient (entry point chính) + post_api()
├── device.py                -> DeviceProfile (giả lập phần cứng/headers iOS)
├── session.py                -> SessionManager (JWT idToken, refreshToken, lưu/nạp session)
├── exceptions.py             -> LocketError, AuthenticationError, LocketAPIError, StorageUploadError
├── caption_presets.json      -> 158 preset nhãn màu/caption (database tĩnh)
└── modules/
    ├── user.py                -> UserModule     (client.user)
    ├── moments.py              -> MomentsModule  (client.moments)   [lớn nhất: ~1390 dòng]
    ├── friends.py              -> FriendsModule  (client.friends)
    └── chat.py                 -> ChatModule     (client.chat)
```

`LocketClient` là điểm khởi tạo duy nhất. Khi tạo `LocketClient(...)`, nó tự động khởi tạo:
- `self.device` → một `DeviceProfile` (giả lập iPhone)
- `self.session` → một `SessionManager` (quản lý JWT token, gắn với `self.device`)
- `self.user`, `self.moments`, `self.friends`, `self.chat` → 4 module dịch vụ, **mỗi module
  giữ tham chiếu ngược lại `client`** (`self.client = client`) để tự lấy token/device khi cần.

Toàn bộ 4 module dịch vụ đều gọi ngược lại 1 trong 2 con đường networking:
1. **`client.post_api(endpoint, payload)`** — gọi các Cloud Function nghiệp vụ của Locket
   (đăng bài, kết bạn, nhắn tin...) qua `https://api.locketcamera.com/<endpoint>`.
2. **Gọi thẳng Firestore REST API** (`firestore.googleapis.com`) — dùng cho các thao tác đọc
   dữ liệu thời gian thực mà Locket không expose qua Cloud Function chính thức: danh sách bạn
   bè, lời mời kết bạn, hội thoại, tin nhắn, reaction của moment...

---

## 2. CÀI ĐẶT

### Từ PyPI (khuyến nghị)
```bash
pip install locketlam
```
Yêu cầu Python >= 3.8. Thư viện đã **đóng gói sẵn FFmpeg** qua `imageio-ffmpeg` cho
Windows/macOS/Linux — không cần cài FFmpeg thủ công.

### Từ source (GitHub)
```bash
git clone https://github.com/leanhminh2104/locketlam.git
cd locketlam
pip install -e .
```

### Dependencies khai báo trong `pyproject.toml`
```toml
dependencies = [
    "requests>=2.28.0",
    "websockets>=11.0",
    "pillow>=9.0.0",
    "imageio-ffmpeg>=0.4.8"
]
```
> Lưu ý: `colorama` (dùng trong các script ví dụ CLI) **không** nằm trong dependency chính
> thức của gói — cần cài riêng (`pip install colorama`) nếu chạy các script ví dụ/manage.py.

### Build & publish (dành cho người maintain)
```bash
pip install --upgrade build twine
python -m build                 # sinh wheel + sdist
python -m twine check dist/*    # kiểm tra gói hợp lệ
python -m twine upload dist/*   # đẩy lên PyPI
```
`setup.py` chỉ là shim tương thích ngược — toàn bộ config thật nằm trong `pyproject.toml`
(`setuptools.build_meta` backend).

---

## 3. CƠ CHẾ HOẠT ĐỘNG CỐT LÕI

### 3.1 Giả lập thiết bị iOS — `DeviceProfile`

Đây là lớp nền tảng quyết định **mọi request gửi đi trông có giống iPhone thật hay không**.
Mục đích: tránh bị hệ thống chống bot của Locket/Firebase App Check chặn.

**5 preset iPhone có sẵn** (chọn ngẫu nhiên khi `auto_emulate=True`):

| Model | Tên hiển thị | Hardware tag | iOS |
|---|---|---|---|
| iPhone14,2 | iPhone 13 Pro | `hw/iPhone14_2` | 17.4.1 |
| iPhone14,5 | iPhone 13 | `hw/iPhone14_5` | 17.5.1 |
| iPhone15,2 | iPhone 14 Pro | `hw/iPhone15_2` | 17.6.1 |
| iPhone15,3 | iPhone 14 Pro Max | `hw/iPhone15_3` | 18.0.1 |
| iPhone16,1 | iPhone 15 Pro | `hw/iPhone16_1` | 18.1.0 |

**2 chế độ vận hành:**
- `auto_emulate=True` (mặc định): tự chọn 1 preset ngẫu nhiên + tự sinh `installation_id`
  (UUID hex 22 ký tự), `bundle_id = "com.locket.Locket"`, `app_version = "2.68.0"`,
  `build_number = "2523"`.
- `auto_emulate=False`: cho phép người dùng tự truyền từng tham số thật
  (`installation_id`, `hardware_model`, `ios_version`, `app_version`, `custom_user_agent`,
  `custom_analytics`, `appcheck_token`, `instance_id_token`...). **Tham số nào không truyền
  thì vẫn fallback về giá trị mặc định thực tế**, không bị để trống.

**Các thuộc tính quan trọng (property, tính động mỗi lần gọi):**

| Thuộc tính | Kiểu | Nội dung |
|---|---|---|
| `user_agent` | `str` | `"{bundle_id}/{app_version} iPhone/{ios} {hw_tag}"` — hoặc `custom_user_agent` nếu có |
| `analytics_data` | `dict` | Payload Google Protobuf giả `experiments` (`flag_18`, `flag_7`, `flag_10`), `installation_id`, `platform: "ios"` |
| `default_headers` | `dict` | `User-Agent`, `Content-Type`, `Accept`, `x-ios-bundle-identifier`, và nếu có: `X-Firebase-AppCheck`, `Firebase-Instance-Id-Token` |

**Methods:**
- `set_custom_device(**kwargs)` → chuyển sang `auto_emulate=False`, cập nhật từng field được
  truyền vào, giữ nguyên field không truyền.
- `enable_auto_emulation()` → quay lại chế độ tự động, xoá `custom_user_agent`/`custom_analytics`.
- `to_dict()` / `from_dict(data)` → serialize/deserialize để lưu vào file session JSON.

> **Lưu ý thực tế quan trọng:** `appcheck_token` (Firebase App Check JWT) **không tự sinh
> được** bởi thư viện — người dùng phải tự lấy từ thiết bị/app thật của mình và dán vào. Đây
> chính là token mà các script ví dụ của bạn đang dán cứng vào biến `FIREBASE_APP_CHECK_TOKEN`.

---

### 3.2 Xác thực & phiên — `SessionManager`

Quản lý toàn bộ vòng đời JWT: đăng nhập, lưu, nạp lại, tự làm mới.

**Hằng số cấu hình (hard-coded trong thư viện):**
```python
FIREBASE_API_KEY = "AIzaSyCQngaaXQIfJaH0aS2l7REgIjD7nL431So"
FIREBASE_AUTH_URL = "https://identitytoolkit.googleapis.com/v1/accounts"
FIREBASE_TOKEN_URL = "https://securetoken.googleapis.com/v1/token"
FIREBASE_APP_ID = "1:641029076083:ios:cc8eb46290d69b234fa606"
```
Đây chính là Firebase Project ID công khai của ứng dụng Locket Camera (`locket-4252a` /
project number `641029076083`) — không phải thông tin bí mật riêng của thư viện.

**Luồng đăng nhập (`login(email, password)`):**
1. `POST {FIREBASE_AUTH_URL}:signInWithPassword?key={FIREBASE_API_KEY}` với headers từ
   `device.default_headers` và payload `{email, password, returnSecureToken: True}`.
2. Nếu status != 200 → ném `AuthenticationError` kèm message lỗi gốc từ Firebase.
3. Nếu thành công → lưu `uid` (`localId`), `email`, `id_token` (`idToken`),
   `refresh_token` (`refreshToken`), tính `expires_at` (ms epoch = now + `expiresIn`×1000).
4. Gọi `self.save()` → ghi toàn bộ session (bao gồm cả `device.to_dict()`) ra file JSON
   tại `session_path`.

**Luồng làm mới token (`refresh()`):**
- `POST {FIREBASE_TOKEN_URL}?key={FIREBASE_API_KEY}` dạng `x-www-form-urlencoded`,
  `grant_type=refresh_token`.
- Cập nhật lại `id_token`, `refresh_token`, `expires_at`, rồi `save()`.

**`get_valid_token()`** — hàm trung tâm mọi module gọi trước khi request:
```python
if now_ms >= (expires_at - 60000):   # còn < 60s là hết hạn -> tự refresh ngầm
    self.refresh()
return self.id_token
```
→ Đây là cơ chế **auto-refresh hoàn toàn trong suốt**, người dùng không bao giờ phải tự gọi
`refresh()` trừ khi muốn ép buộc ngay lập tức.

**Lưu trữ file session (`save()` / `load()`):**
File JSON tại `session_path` (mặc định `"locketlam_session.json"`) chứa:
```json
{
  "uid": "...", "email": "...", "idToken": "...", "refreshToken": "...",
  "expiresAt": 1234567890000,
  "device": { "auto_emulate": true, "installation_id": "...", ... }
}
```
Nếu khởi tạo `LocketClient(session_path="file.json")` và file đã tồn tại, `SessionManager.load()`
tự động nạp lại toàn bộ phiên (kể cả device fingerprint cũ) → **không cần đăng nhập lại**,
`client.is_authenticated()` trả `True` ngay.

Truyền `session_path=None` → không đọc/ghi file nào cả (dùng tốt cho multi-account, mỗi
tài khoản 1 `LocketClient` độc lập trong RAM, không lưu đĩa).

---

### 3.3 Cơ chế gọi API — `LocketClient.post_api()`

Đây là **hub trung tâm** mà gần như mọi method nghiệp vụ (đăng bài, kết bạn, nhắn tin...) đi qua:

```python
def post_api(self, endpoint, payload=None):
    token = self.session.get_valid_token()          # tự refresh nếu cần
    url = f"{self.API_BASE}/{endpoint}"               # https://api.locketcamera.com/<endpoint>
    headers = {
        **self.device.default_headers,
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json; charset=utf-8"
    }
    body = {
        "data": {
            **(payload or {}),
            "analytics": self.device.analytics_data   # LUÔN đính kèm analytics giả
        }
    }
    # Gửi bằng urllib.request thô (KHÔNG dùng `requests`)
    # -> né fingerprint chặn theo thư viện HTTP client (403)
```

**3 điểm kỹ thuật quan trọng cần nhớ:**
1. **Endpoint KHÔNG có dấu `/` ở đầu** — ví dụ đúng là `"fetchUserV2"`, không phải
   `"/fetchUserV2"` (vì f-string đã có `/` nối sẵn: `f"{API_BASE}/{endpoint}"`).
2. **Payload luôn được bọc trong `{"data": {...}}`** và **luôn tự động chèn thêm field
   `"analytics"`** — đây chính là format Cloud Functions callable chuẩn của Firebase
   (`functions.https.onCall`), không phải REST API thường.
3. Dùng `urllib.request` (built-in) thay vì thư viện `requests` cho riêng hàm này — có vẻ là
   để giả lập chữ ký TLS/HTTP client gần với `NSURLSession` của iOS hơn, tránh bị chặn 403
   do fingerprint của `requests`/`urllib3`.

**Xử lý lỗi:** Bắt `urllib.error.HTTPError`, cố parse JSON lỗi trả về (`{"result": {...}}`
hoặc `{"status": code, "error": str}`), nếu parse thất bại thì trả `{"error": str(e)}`.

**Response thường có cấu trúc:**
```json
{ "result": { "data": { ... }, "status": 200 } }
```
`post_api()` đã tự unwrap `"result"` ra ngoài, nên các method gọi nó chỉ cần tiếp tục
`.get("data", res)` để lấy phần dữ liệu thật.

---

## 4. DANH MỤC API ĐẦY ĐỦ THEO MODULE

### 4.1 `client.user` — UserModule

| Method | Tham số | Mô tả & endpoint thật |
|---|---|---|
| `get_profile(user_uid=None)` | `user_uid` optional | `post_api("fetchUserV2", {"user_uid": target})`. Nếu `user_uid=None` → lấy `session.uid` của chính mình. **Nếu là lấy profile của chính mình**, còn tự động gọi thêm `POST {FIREBASE_AUTH_URL}:lookup` để enrich `profile_picture_url` và `email` thật từ Firebase Auth (không chỉ Firestore). |
| `get_profile_by_username(username)` | `username` | Gọi `friends.resolve_invite_token_from_username()` lấy invite token từ `https://locket.cam/<username>`, sau đó `friends.fetch_user_by_invite_token()`. Trả `{"error": "..."}` nếu không resolve được. |
| `update_profile(**kwargs)` | bất kỳ field | `post_api("changeProfileInfo", kwargs)` — hàm nền cho các hàm đổi tên/ngày sinh bên dưới. |
| `update_name(first_name, last_name)` | | Gọi `update_profile(first_name=..., last_name=...)`. |
| `update_birthdate(birthdate)` | `"YYYY-MM-DD"` | Gọi `update_profile(birthdate=...)`. |
| `update_avatar(image_or_url)` | path / bytes / URL | Nếu không phải URL `http...` thì gọi `upload_avatar()` trước để lấy URL, sau đó `POST {FIREBASE_AUTH_URL}:update` để set `photoUrl` **trên chính Firebase Auth profile** (không qua `changeProfileInfo`). Cập nhật lại `id_token`/`refresh_token` mới trả về từ Firebase (đổi avatar làm token bị re-issue). |
| `upload_avatar(file_path_or_bytes)` | | Convert ảnh sang WebP (Pillow, quality 85) → upload resumable lên bucket `locket-img` tại path `users/{uid}/public/profile_pic.webp` → trả URL có `downloadTokens`. |
| `sync_client_data(push_notifications=True, auto_sync=True, extra_data=None)` | | `post_api("setClientData", {"client_data": {...}})`. `auto_sync=True` tự gắn `ios_version` giả. |
| `set_notification_token(fcm_token=None, auto_fake=True)` | | `post_api("setNotificationToken", {...})`. `auto_fake=True` tự sinh 1 chuỗi FCM token giả dạng `"{installation_id}:APA91b{random 140 ký tự}"`. |

> **`fetchUserV2` trả về những field gì?** Dựa trên cách script dùng nó: `first_name`,
> `last_name`, `username`, `uid`, `birthdate`, `profile_picture_url`. Không có field
> `is_temporary`/`friends`/`friend_count` trong response này (đã kiểm chứng qua thực tế chạy
> ở báo cáo trước) — muốn đếm bạn bè phải dùng `client.friends.get_all_friends()` riêng.

---

### 4.2 `client.moments` — MomentsModule

Module lớn nhất (~1390 dòng), chia làm 4 nhóm: upload media, đăng bài, đọc feed, tương tác.

#### a) Upload ảnh/video (Firebase Storage Resumable Protocol)

| Method | Mô tả |
|---|---|
| `upload_image(file_path_or_bytes, content_type="image/webp")` | Convert sang WebP, upload resumable lên bucket `locket-img`, path `users/{uid}/moments/thumbnails/{random20}.webp`. Hỗ trợ: local path, raw bytes, **hoặc URL ảnh online** (tự tải về bằng `requests` giả User-Agent trình duyệt trước khi upload lại). |
| `extract_thumbnail(video_input, timestamp_sec=1.0)` | Dùng FFmpeg (`imageio_ffmpeg.get_ffmpeg_exe()` hoặc `ffmpeg` hệ thống) trích 1 frame tại giây `timestamp_sec`, convert WebP. Hỗ trợ input là path, bytes, hoặc URL video. |
| `optimize_video(video_input, target_size_bytes=5650000, max_dimension=1080, preserve_resolution=True, priority="balanced", progress_callback=None)` | **Pipeline nén thông minh** — chi tiết đầy đủ ở [Mục 6](#6-pipeline-nén-video-h265hevc). |
| `upload_video(video_path_or_bytes, content_type="video/mp4", auto_compress=True, priority="balanced", progress_callback=None)` | Tự kiểm tra nếu `len(bytes) >= 6291456` (6MB) → gọi `optimize_video()` nếu `auto_compress=True`, ngược lại ném `StorageUploadError`. Upload resumable lên bucket `locket-video`, path `users/{uid}/moments/videos/{random20}.mp4`. |

#### b) Đăng bài (`post()`)

```python
client.moments.post(
    image=None, caption="", video=None,
    note_type=NoteType.STANDARD, icon=None, colors=None, text_color=None,
    is_private=False, recipients=None,
    auto_compress=True, priority="balanced", progress_callback=None
) -> dict
```

**Luồng xử lý nội bộ chi tiết:**
1. Nếu có `video` mà không có `image` → tự `extract_thumbnail(video)` làm ảnh đại diện.
2. Ảnh: nếu đã là URL Firebase Storage hợp lệ (`firebasestorage.googleapis.com` + `alt=media`)
   thì dùng thẳng, không upload lại; ngược lại gọi `upload_image()`.
3. Video: tương tự — URL Firebase hợp lệ dùng thẳng, URL ngoài (TikTok, CDN...) hoặc path/bytes
   đều qua `upload_video()`.
4. Nếu có `caption`/`note_type != STANDARD`/`colors`/`icon` → gọi `build_overlay()` để dựng
   payload `overlays` (xem chi tiết Mục 5).
5. Build payload cuối và gọi `post_api("postMomentV2", payload)`:
   ```python
   {
     "thumbnail_url": ..., "overlays": [...],
     "sent_to_self_only": is_private,
     "sent_to_all": not is_private and not recipients,
     "recipients": recipients or [],
     "md5": f"{uuid4().hex}_{timestamp}",
     "video_url": ...   # nếu có video
   }
   ```
6. Nếu response có `errors` hoặc status khác 200/None → ném `LocketAPIError`.
7. Lưu lại lịch sử bài đã đăng vào file cục bộ `my_moments_{uid}.json` (dùng cho
   `get_all_my_moments()` sau này nhận diện bài của chính mình).

`recipients=[]` (hoặc không truyền) + `is_private=False` → `sent_to_all=True` (gửi cho tất cả
bạn bè). Truyền `recipients=["uid1","uid2"]` → chỉ gửi riêng những người đó.
`is_private=True` → chỉ lưu cho chính mình (`sent_to_self_only`).

#### c) Đọc Feed

| Method | Mô tả |
|---|---|
| `get_latest()` | `post_api("getLatestMomentV2", {"should_count_missed_moments": True})` — feed mới nhất từ bạn bè. |
| `get_shared_moments_by_username(username, limit=None)` *(alias: `get_posts_by_username`)* | Resolve username → uid rồi gọi hàm dưới. |
| `get_shared_moments_by_user(user_uid, limit=None)` *(alias: `get_posts_by_user`)* | **Kỹ thuật phức tạp nhất module này**: phân trang `getLatestMomentV2` bằng `sync_token`, loại trừ các bạn bè khác (`excluded_users`) để feed trả về gần như chỉ còn moment của `user_uid` mục tiêu, lọc thêm theo `m.get("user") == user_uid`. Dừng khi không còn moment mới hoặc đạt `limit`. |
| `get_filters()` | `post_api("getFilters", {})` — danh sách bộ lọc camera. |
| `get_rollcall_posts(week_of_year=None, year=None, source="banner")` | `post_api("getRollcallPosts", {...})`. Tự tính tuần/năm ISO hiện tại nếu không truyền. |
| `get_all_my_moments(limit=None, start_date=None, end_date=None)` | Kết hợp 2 nguồn: (1) lịch sử cục bộ các bài đã đăng qua `post()`, (2) quét toàn bộ `conversations` của chính mình trên Firestore, lọc message có `thumbnail_url` chứa path `users/{uid}/moments` để nhận diện moment do mình đăng. Enrich mỗi moment với `get_views()`. Hỗ trợ lọc theo khoảng ngày ISO-8601. |

#### d) Tương tác

| Method | Endpoint thật | Mô tả |
|---|---|---|
| `mark_as_viewed(moment_uid)` | `markMomentAsViewed` | Đánh dấu đã xem 1 moment. |
| `react(moment_uid, reaction="❤️", from_memory=False)` | `reactToMoment` | Thả cảm xúc emoji vào moment. |
| `get_views(moment_uid)` | `getMomentViews` + Firestore `moments/{mid}/reactions` | Trả `{count, moment_views: [...], reactions: [...]}`. Reactions được lấy **trực tiếp từ Firestore**, không qua Cloud Function. |
| `comment(moment_uid, receiver_uid, text, from_memory=False)` | `sendChatMessageV2` | **Bình luận thực chất là 1 tin nhắn chat** có kèm `moment_uid` — Locket không có API comment riêng, mọi comment đều nhảy vào hộp thoại chat với người đăng. |
| `delete(moment_uid)` | `deleteMomentV2` | Xoá bài đã đăng (truyền cả `moment_uid` lẫn `canonical_uid` giống nhau trong payload). |

---

### 4.3 `client.friends` — FriendsModule

| Method | Nguồn dữ liệu | Mô tả |
|---|---|---|
| `get_groups_and_friends()` | `post_api("getGroupsState", {})` | Danh sách nhóm đang tham gia. |
| `get_all_friends()` | **Firestore** `users/{uid}/friends` (subcollection) | Lấy danh sách UID bạn bè từ Firestore, sau đó **gọi `user.get_profile(fuid)` cho từng người** để lấy đủ thông tin (tên, username, avatar...). → **Tốn N+1 request**, càng nhiều bạn càng chậm. |
| `get_friend_requests()` | Firestore `users/{uid}/incoming_friend_requests` + `outgoing_friend_requests` | Trả `{"incoming": [...], "outgoing": [...]}`, mỗi phần tử cũng được enrich qua `get_profile()`. |
| `resolve_invite_token_from_username(username)` | HTML scraping `https://locket.cam/{username}` | Regex tìm `locket.camera%2Finvites%2F([a-zA-Z0-9]+)` (dạng URL-encoded) hoặc `locket.camera/invites/([a-zA-Z0-9]+)` trong HTML trả về, để lấy invite token thật. |
| `fetch_user_by_invite_token(invite_token)` | `post_api("fetchUserForInviteToken", {...})` | Lấy profile chi tiết từ invite token. |
| `send_request(user_uid, source="inviteCardPopup")` | `post_api("sendFriendRequest", {...})` | Payload đầy đủ giả client iOS gồm `platform: "iOS"`, `rollcall: False`, `invite_variant` (protobuf Int64Value `"1002"`)... |
| `send_request_by_username(username)` | | Tự resolve invite token → `fetch_user_by_invite_token` → lấy `uid` → `send_request()`. Fallback: nếu resolve token thất bại, thử `user.get_profile_by_username()`. Ném `Exception` nếu không tìm thấy user. |
| `accept_request(user_uid)` | `post_api("acceptFriendRequest", {...})` | Kèm `during_signup: False` và `ios_version` thật của device đang emulate. |
| `remove(user_uid)` | `post_api("removeFriend", {...})` | Hỗ trợ truyền username (tự resolve qua `_resolve_target_uid()`). |
| `block(user_uid)` | `post_api("blockFriend", {...})` | ⚠️ Theo comment trong code: **block tự động huỷ kết bạn** (chuyển `friendship_status` về `"none"` và đưa vào `blocked_users`). |
| `unblock(user_uid)` | `post_api("unblockUser", {...})` | |
| `suggest_friends(phone_contacts=None)` | `post_api("suggestFriends", {...})` | Gợi ý bạn bè từ danh bạ điện thoại (`smart_friend_suggestions` protobuf). |

**Helper nội bộ `_resolve_target_uid(user_or_uid)`:** nếu chuỗi truyền vào dài đúng 28 ký tự
và là alphanumeric hỗn hợp (không toàn chữ, không toàn số) → coi là UID Firebase chuẩn, dùng
thẳng. Ngược lại thử resolve như username qua `get_profile_by_username()`.

---

### 4.4 `client.chat` — ChatModule

#### a) `ReactionEmoji` — palette emoji chính thức
```python
DEFAULT_QUICK_REACTIONS = ["💛", "🔥", "😍", "💕"]
OFFICIAL_PALETTE = ["💛", "💖", "🥰", "😂", "🔥", "💋", "🫶", "❤️", "😍", "💕"]
```
`ChatModule.get_supported_reactions()` (staticmethod) trả về bản copy của `OFFICIAL_PALETTE`.

#### b) Nhắn tin

| Method | Endpoint | Mô tả |
|---|---|---|
| `send_message(receiver_uid, text=None, moment_uid=None)` | `sendChatMessageV2` | Sinh `client_token` (UUID viết hoa) để chống trùng. Nếu gửi `moment_uid` mà không có `text`, tự chèn ký tự **zero-width space** (`\u200b`) làm nội dung tin nhắn để "lách" validate bắt buộc có text của server. |
| `send_moment(receiver_uid, moment_uid, text=None)` | → gọi `send_message` | Alias tiện dụng để chia sẻ moment vào chat. |
| `get_conversations()` | **Firestore** `users/{uid}/conversations` | Trả về danh sách hội thoại: `conversation_id`, `peer_uid`, `members`, `unread_count`, `is_read`, `other_last_read_at`, `latest_message {text, sender_uid, timestamp}`. |
| `get_messages(other_user_id=None, conversation_id=None, fetch_server=True)` | **Firestore** `conversations/{cid}/messages` (qua `fetch_messages_from_server`) | Nếu không biết `conversation_id`, tự dò tìm bằng cách quét `users/{uid}/conversations` rồi so khớp `members` chứa `other_user_id`. Nếu `fetch_server=False` hoặc server rỗng → fallback đọc cache cục bộ `chat_history.json`. |
| `mark_as_read(conversation_uid=None, other_user_id=None, send_read_receipt=True)` | `post_api("markAsRead", {...})` | **`send_read_receipt=False` = chế độ "xem ẩn danh"** — đánh dấu đã đọc phía client nhưng không gửi receipt "Đã xem" cho người gửi. |

#### c) Reaction & xoá tin nhắn (có validate phía client trước khi gọi API)

| Method | Endpoint | Validate nội bộ |
|---|---|---|
| `send_reaction(conversation_id, message_id, emoji, validate_receiver=True)` | `sendChatMessageReaction` | Nếu `validate_receiver=True`, kiểm tra cache lịch sử: nếu tin nhắn đó là do **chính mình gửi** (`is_me=True`) → ném `ValueError` ngay (vì Locket chỉ cho thả cảm xúc vào tin của bạn bè, không phải tin của mình). |
| `remove_reaction(conversation_id, message_id)` | `removeChatMessageReaction` | Gỡ reaction đã thả. |
| `delete_message(conversation_uid, message_uid, validate_ownership=True)` | `deleteChatMessage` | Nếu `validate_ownership=True`, kiểm tra cache: nếu tin nhắn **không phải do mình gửi** (`is_me=False`) → ném `ValueError` (chỉ được thu hồi tin của chính mình). |

#### d) WebSocket thời gian thực

```python
async def listen_realtime(self, other_user_id: str, on_message): ...
```
- Yêu cầu cài thêm `websockets` (`pip install websockets`) — import lazy, báo lỗi rõ ràng nếu thiếu.
- Tự nhận diện `other_user_id` là username hay UID: nếu chuỗi **không có ký tự hoa** và
  **ngắn hơn 28 ký tự** → coi là username, tự resolve sang UID thật trước khi kết nối.
- Kết nối tới: `wss://api.locketcamera.com/wss_v2/chat?otherUserId={uid}&userId={my_uid}`
  với header `Authorization: Bearer {token}` + User-Agent/bundle-id giả của device.
- `on_message` callback có thể là **sync hoặc async** — thư viện tự detect bằng
  `asyncio.iscoroutinefunction()`.

#### e) Lưu trữ lịch sử chat cục bộ (private helper, không public API)
- File: `chat_history.json` (cùng thư mục với `session_path`).
- `record_message()` — chống trùng theo `client_token` hoặc `message_id`, tự sort theo
  timestamp sau mỗi lần ghi.
- Mọi message lấy từ Firestore qua `fetch_messages_from_server()` đều được **tự động ghi đè
  vào cache này** để đồng bộ 2 chiều.

---

## 5. HỆ THỐNG NHÃN MÀU / CAPTION PRESETS

### Cấu trúc `caption_presets.json`
File JSON tĩnh gồm **158 preset**, mỗi preset có cấu trúc:
```json
"halloween_2026": {
  "overlay_id": "caption:halloween_2026",
  "type": "static_content",
  "text": "Halloween",
  "icon": "🎃",
  "colors": ["#150804", "#C8540D"],
  "text_color": "#FFB182",
  "max_lines": 1,
  "section": "🎨 Holiday Caption"
}
```
Các `section` chính: 🎨 General, 🎨 Holiday Caption, 🎨 Decorative by Locket, In Love 💘,
Gen Z Life 🩻, Wordsmith 📖, 🌸 Độc lạ, 🌸 Trend TikTok, 🌸 Meme vui nhộn, 🌸 Đời sống,
🌸 Gen Z Slay, 🌸 Bất ổn & Khó đỡ, 🌸 Check VAR & Hóng hớt, 🌸 Góc Deadline & Đi Làm.

Class `NoteType` trong `moments.py` định nghĩa **hằng số Python ánh xạ tới key JSON này**.
Có 2 kiểu giá trị:
- Preset "chính thức" của Locket Remote Config: giá trị là chuỗi `custom_<số âm/dương rất lớn>`
  (ví dụ `DANG_BAN_TUONG_TU = "custom_4278420056830692855"`) — đây là ID thật lấy từ Remote
  Config server của Locket.
- Preset do thư viện tự đặt tên: giá trị là slug tiếng Việt không dấu (ví dụ
  `CHAY_NGAY_DI = "chay_ngay_di"`).

### Cơ chế dựng overlay — `build_overlay()`
1. Tra `clean_key = note_type.replace("caption:", "")` trong `caption_presets.json`.
2. Nếu tìm thấy preset: lấy `text`/`colors`/`text_color`/`icon` mặc định từ preset — **nhưng
   tham số người dùng truyền vào luôn được ưu tiên hơn** (chỉ dùng giá trị preset khi tham số
   tương ứng là `None`/rỗng).
3. Xác định `overlay_id` thật gửi lên server:
   - `NoteType.STANDARD` → cố định `"caption:standard"`.
   - Có preset với `overlay_id` riêng → dùng `overlay_id` đó.
   - `note_type` đã có tiền tố `"caption:"` → dùng nguyên.
   - Còn lại → tự ghép `f"caption:{note_type}"`.
4. `max_lines` tự động = `"1"` nếu có preset hoặc loại là `static_content`/`streak`/`time`/`review`,
   ngược lại `"4"` dòng cho caption tự do dài.
5. Trả về payload overlay hoàn chỉnh dạng:
   ```json
   {
     "overlay_type": "caption",
     "overlay_id": "...",
     "alt_text": "🎃 Halloween",
     "data": {
       "text": "...", "type": "...", "text_color": "...",
       "max_lines": {"value": "1", "@type": "type.googleapis.com/google.protobuf.Int64Value"},
       "background": {"material_blur": "regular", "colors": [...]},
       "icon": {"data": "🎃", "type": "emoji"}
     }
   }
   ```

---

## 6. PIPELINE NÉN VIDEO H.265/HEVC

Locket giới hạn cứng video **< 6.291.455 bytes (~6 MB)**. `optimize_video()` xử lý theo
3 tầng ưu tiên, **không đơn giản chỉ hạ bitrate đều**:

**Bước 1 — Probe video bằng FFmpeg:** đọc stderr của `ffmpeg -i` để lấy `Duration` (regex
`Duration:\s*(\d+):(\d+):(\d+\.\d+)`) và kiểm tra có audio stream hay không (`"Audio:" in err`).

**Bước 2 — Phân bổ bitrate audio theo `priority` và độ dài video:**

| priority | ≤45s | 45-120s | 120-300s | >300s |
|---|---|---|---|---|
| `audio`/`music` | 160 kbps | 128 | 96 | 64 |
| `video`/`resolution` | 64 | 48 | 32 | 24 |
| `balanced` (mặc định) | 128 | 96 | 64 | 32 |

**Bước 3 — Chọn FPS & GOP:**
- Video ≤ 120s: giữ nguyên FPS gốc (`fps_target=None`), `mux_overhead=0.94`.
- 120s–300s: ép về 30 FPS, `mux_overhead=0.91`.
- > 300s (5-10 phút): ép về **24 FPS** (chuẩn điện ảnh, tăng độ nét từng frame ~20%),
  `mux_overhead=0.88`.
- `gop_size = fps_target(hoặc 30) × 2` → khoá keyframe mỗi 2 giây, chống giật khi stream.

**Bước 4 — Tính bitrate video còn lại:**
```python
net_bitrate_kbps = (target_size_bytes*8/duration/1000) * mux_overhead
video_kbps = clamp(net_bitrate_kbps - audio_kbps, 35, 4000)
```

**Bước 5 — Chọn codec:** Kiểm tra `ffmpeg -encoders` có `libx265` không:
- **Có HEVC** (`use_hevc=True`): encode bằng `libx265` + `-tag:v hvc1` (tag chuẩn Apple để
  QuickTime/iOS nhận diện đúng), `-x265-params no-open-gop=1:repeat-headers=1`, **giữ nguyên
  100% độ phân giải gốc** (chỉ scale cho chẵn số pixel: `scale=trunc(iw/2)*2:trunc(ih/2)*2`).
- **Không có HEVC**: fallback `libx264`. Nếu `preserve_resolution=False` còn tự động hạ độ
  phân giải xuống tối đa 720p (video >45s) hoặc `max_dimension` (video ngắn) để bù bitrate thấp.
- Preset encode: `"veryfast"` nếu video > 180s (tránh timeout), ngược lại `"fast"`.

**Bước 6 — Encode có theo dõi tiến trình real-time:** parse dòng `time=HH:MM:SS.ms` từ
stderr của FFmpeg đang chạy, tính % hoàn thành, gọi `progress_callback(pct, "Nén video HEVC (x%)...")`
mỗi khi % thay đổi — không dùng polling cố định mà đọc trực tiếp stream output của tiến trình con.

---

## 7. HỆ THỐNG EXCEPTION

```
LocketError (Exception gốc)
├── AuthenticationError     — sai email/password, token hết hạn, bị chặn đăng nhập
├── StorageUploadError       — lỗi upload ảnh/video lên Firebase Storage, hoặc lỗi nén video
└── LocketAPIError           — server trả lỗi nghiệp vụ, có 2 thuộc tính thêm:
                                 - status_code: int
                                 - response_data: dict (nguyên văn response lỗi)
```
Tất cả import được qua top-level: `from locketlam.exceptions import ...` hoặc
`from locketlam import ...` (vì `__init__.py` re-export sẵn).

**Khuyến nghị bắt lỗi theo thứ tự cụ thể → tổng quát** (vì `AuthenticationError` và
`LocketAPIError` đều là con của `LocketError`):
```python
try:
    ...
except AuthenticationError as e:     # bắt riêng lỗi đăng nhập
    ...
except StorageUploadError as e:      # bắt riêng lỗi upload
    ...
except LocketAPIError as e:          # bắt riêng lỗi API (có status_code)
    print(e.status_code, e.response_data)
except LocketError as e:             # bắt mọi lỗi còn lại của thư viện
    ...
```

---

## 8. LƯU TRỮ PHIÊN & LỊCH SỬ CỤC BỘ (file-based cache)

Thư viện dùng **3 loại file JSON cục bộ độc lập**, không phải database:

| File | Module ghi | Nội dung | Vị trí |
|---|---|---|---|
| `{session_path}` (mặc định `locketlam_session.json`) | `SessionManager` | uid, email, idToken, refreshToken, expiresAt, device profile | Đường dẫn do người dùng chỉ định lúc khởi tạo `LocketClient` |
| `chat_history.json` | `ChatModule` | Toàn bộ tin nhắn đã gửi/nhận theo từng `conversation_id`, kèm reaction | Cùng thư mục với `session_path` |
| `my_moments_{uid}.json` | `MomentsModule` | Danh sách moment đã đăng qua `post()` (uid, thumbnail, video_url, caption, created_at) | Cùng thư mục với `session_path`, hoặc thư mục hiện tại nếu `session_path` không có thư mục cha |

**Hệ quả quan trọng khi dùng `session_path=None`:** cả 3 loại cache trên **đều không được ghi
ra đĩa** (vì `SessionManager.save()` return sớm nếu không có `session_path`, và 2 module kia
tự fallback tên file theo `uid`/thư mục hiện tại — nhưng không ai dùng được tiếp ở lần chạy
sau nếu bạn tạo client mới mỗi lần). Phù hợp cho kịch bản quét nhiều tài khoản 1 lần rồi thoát
(không cần giữ lại gì), **không phù hợp** nếu muốn giữ lịch sử chat/moments lâu dài cho từng
tài khoản — khi đó nên đặt `session_path` riêng biệt theo từng email.

---

## 9. DANH SÁCH ENDPOINT LOCKET API ĐÃ BIẾT (Cloud Functions)

Tổng hợp toàn bộ chuỗi endpoint xuất hiện trong các lệnh gọi `client.post_api("<endpoint>", ...)`
xuyên suốt source code (đều gọi tới `https://api.locketcamera.com/<endpoint>`):

| Endpoint | Module gọi | Chức năng |
|---|---|---|
| `fetchUserV2` | user.py | Lấy profile user (chính mình hoặc UID khác) |
| `changeProfileInfo` | user.py | Đổi tên / ngày sinh / các field profile khác |
| `setClientData` | user.py | Đồng bộ cấu hình app client |
| `setNotificationToken` | user.py | Đăng ký FCM push token |
| `getGroupsState` | friends.py | Lấy danh sách nhóm |
| `fetchUserForInviteToken` | friends.py | Lấy profile từ invite token |
| `sendFriendRequest` | friends.py | Gửi lời mời kết bạn |
| `acceptFriendRequest` | friends.py | Chấp nhận lời mời kết bạn |
| `removeFriend` | friends.py | Huỷ kết bạn |
| `blockFriend` | friends.py | Chặn người dùng |
| `unblockUser` | friends.py | Bỏ chặn |
| `suggestFriends` | friends.py | Gợi ý bạn bè từ danh bạ |
| `postMomentV2` | moments.py | Đăng bài (ảnh/video) |
| `getLatestMomentV2` | moments.py | Lấy feed mới nhất (hỗ trợ `sync_token` phân trang) |
| `getFilters` | moments.py | Lấy bộ lọc camera |
| `markMomentAsViewed` | moments.py | Đánh dấu đã xem moment |
| `reactToMoment` | moments.py | Thả cảm xúc vào moment |
| `getMomentViews` | moments.py | Lấy lượt xem moment |
| `getRollcallPosts` | moments.py | Lấy bài đăng Rollcall theo tuần |
| `deleteMomentV2` | moments.py | Xoá moment |
| `sendChatMessageV2` | chat.py, moments.py (comment) | Gửi tin nhắn / comment (comment = tin nhắn kèm moment_uid) |
| `deleteChatMessage` | chat.py | Thu hồi tin nhắn |
| `sendChatMessageReaction` | chat.py | Thả reaction vào tin nhắn |
| `removeChatMessageReaction` | chat.py | Gỡ reaction khỏi tin nhắn |
| `markAsRead` | chat.py | Đánh dấu đã đọc hội thoại |

**Các endpoint KHÔNG qua `post_api()` mà gọi thẳng REST khác:**

| Dịch vụ | URL gốc | Dùng cho |
|---|---|---|
| Firestore REST | `https://firestore.googleapis.com/v1/projects/locket-4252a/databases/(default)/documents/...` | `get_all_friends`, `get_friend_requests`, `get_conversations`, `get_messages`, `get_views` (reactions), `get_all_my_moments` |
| Firebase Auth Identity Toolkit | `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword` / `:lookup` / `:update` | Đăng nhập, enrich profile, đổi avatar |
| Firebase Secure Token | `https://securetoken.googleapis.com/v1/token` | Refresh idToken |
| Firebase Storage | `https://firebasestorage.googleapis.com/v0/b/locket-img/o/...` và `.../locket-video/o/...` | Upload ảnh/video/avatar |
| WebSocket | `wss://api.locketcamera.com/wss_v2/chat` | Chat real-time |
| Public web | `https://locket.cam/<username>` | Resolve invite token từ username |

> **Project Firebase của Locket:** `locket-4252a` (project number `641029076083`) — xuất hiện
> xuyên suốt cả URL Firestore lẫn `FIREBASE_APP_ID` trong `session.py`.

---

## 10. VÍ DỤ SỬ DỤNG TỔNG HỢP

### 10.1 Đăng nhập & giữ phiên
```python
from locketlam import LocketClient
from locketlam.exceptions import AuthenticationError, LocketError

client = LocketClient(session_path="session.json")

if client.is_authenticated():
    print("Đã có phiên:", client.session.uid)
else:
    try:
        client.login("user@example.com", "password123")
    except AuthenticationError as e:
        print("Sai thông tin đăng nhập:", e)
```

### 10.2 Cấu hình thiết bị
```python
client.set_device(auto_emulate=True)   # ngẫu nhiên 1 trong 5 preset iPhone

client.set_device(
    auto_emulate=False,
    installation_id="A1B2C3D4-E5F6-7890-ABCD-EF1234567890",
    hardware_model="iPhone16,2",
    ios_version="18.2.0",
    app_version="2.69.0",
    appcheck_token="<token App Check thật của bạn>"
)
```

### 10.3 Xem & sửa hồ sơ
```python
me = client.user.get_profile()
print(me.get("first_name"), me.get("username"))

client.user.update_name(first_name="Minh", last_name="Lê")
client.user.update_birthdate("2002-10-20")
client.user.update_avatar("avatar.png")
```

### 10.4 Đăng ảnh với preset có sẵn
```python
from locketlam import NoteType

client.moments.post(
    image="photo.jpg",
    caption="Đang bận tương tư người lạ...",
    note_type=NoteType.DANG_BAN_TUONG_TU
)
```

### 10.5 Đăng ảnh với màu gradient tự chọn
```python
client.moments.post(
    image="coding.jpg",
    caption="Late night coding 💻",
    icon="⚡",
    colors=["#FF416C", "#8A2387"],
    text_color="#FFFFFF"
)
```

### 10.6 Đăng video dài tự động nén
```python
def progress(pct, msg):
    print(f"\r[{pct:3d}%] {msg}", end="")

client.moments.post(
    video="travel_clip.mp4",      # có thể >6MB, tự nén
    caption="Scenic summer getaway 🏖️",
    priority="balanced",
    progress_callback=progress
)
```

### 10.7 Tương tác & lấy lượt xem
```python
feed = client.moments.get_latest()
client.moments.react(moment_uid="MOMENT_UID", reaction="❤️")
client.moments.comment(moment_uid="MOMENT_UID", receiver_uid="AUTHOR_UID", text="Đẹp quá!")
views = client.moments.get_views("MOMENT_UID")
print(views["count"], views["reactions"])
```

### 10.8 Bạn bè
```python
friends = client.friends.get_all_friends()
client.friends.send_request_by_username("username_target")
client.friends.accept_request("SENDER_UID")
client.friends.block("UID_OR_USERNAME")
```

### 10.9 Chat
```python
client.chat.send_message(receiver_uid="FRIEND_UID", text="Chào bạn!")
client.chat.send_moment(receiver_uid="FRIEND_UID", moment_uid="MOMENT_UID")   # không kèm text
client.chat.send_reaction(conversation_id="CONV_ID", message_id="MSG_ID", emoji="🔥")
client.chat.mark_as_read(other_user_id="FRIEND_UID", send_read_receipt=False)  # chế độ ẩn danh

def on_msg(m): print("Tin mới:", m)
await client.chat.listen_realtime(other_user_id="FRIEND_UID", on_message=on_msg)
```

### 10.10 Xử lý lỗi đầy đủ
```python
from locketlam.exceptions import AuthenticationError, StorageUploadError, LocketAPIError, LocketError

try:
    client.moments.post(image="photo.jpg", caption="Test")
except AuthenticationError as e:
    print("Lỗi xác thực:", e)
except StorageUploadError as e:
    print("Lỗi upload:", e)
except LocketAPIError as e:
    print(f"Server trả lỗi [{e.status_code}]:", e.response_data)
except LocketError as e:
    print("Lỗi chung của thư viện:", e)
```

---

## 11. GIỚI HẠN KỸ THUẬT & LƯU Ý QUAN TRỌNG

1. **Video tối đa 6.291.455 bytes (~6 MB)** — giới hạn cứng từ Firebase Storage phía Locket,
   không phải do thư viện tự đặt. `auto_compress=False` + video ≥ 6MB → ném `StorageUploadError`
   ngay, không cố upload.
2. **App Check token không tự sinh được** — phải lấy thủ công từ thiết bị/app thật, là JWT có
   hạn dùng (field `exp`), hết hạn thì mọi request kèm header `X-Firebase-AppCheck` có thể bị
   từ chối tùy mức độ enforcement phía server.
3. **`get_all_friends()` và `get_friend_requests()` tốn N+1 request** — mỗi bạn bè/lời mời đều
   gọi riêng `get_profile()`, nên tài khoản có nhiều bạn sẽ chậm và dễ bị rate-limit hơn.
4. **Reaction/xoá tin nhắn có validate 2 chiều phía client** (`send_reaction` chặn tự thả vào
   tin của mình, `delete_message` chặn xoá tin của người khác) — đây là giới hạn **thực tế của
   server Locket**, thư viện chỉ đang chặn sớm ở phía client để tránh gọi API vô ích, không
   phải giới hạn tự thư viện đặt ra.
5. **`send_message`/`send_moment` dùng ký tự zero-width space** khi gửi moment không kèm text
   — đây là một "mẹo" lách validate bắt buộc có nội dung text của server, không phải hành vi
   chính thức được Locket công bố.
6. **`post_api()` dùng `urllib.request` thay vì `requests`** riêng cho các lệnh gọi API nghiệp
   vụ (khác với các hàm upload Storage vẫn dùng `requests` bình thường) — có chủ đích tránh bị
   nhận diện qua fingerprint của thư viện HTTP client.
7. **Thư viện là reverse-engineered, không chính thức** — mọi payload (protobuf Int64Value giả,
   cấu trúc overlay, format Cloud Function...) được suy ra từ việc bắt gói tin ứng dụng thật,
   **có thể ngừng hoạt động bất cứ lúc nào** nếu Locket đổi API, đổi cấu trúc Firestore, hoặc
   siết chặt App Check.
8. **Không có cơ chế retry/backoff tự động** cho rate-limit (429) — các script ví dụ của bạn tự
   thêm `time.sleep()` giữa các request để giảm rủi ro, nhưng bản thân thư viện không tự xử lý.

---

## 12. ĐÓNG GÓI & PHÁT HÀNH (packaging)

Từ `pyproject.toml`:
```toml
[project]
name = "locketlam"
version = "1.0.2"
requires-python = ">=3.8"
license = "MIT"
classifiers = [... "Development Status :: 4 - Beta" ...]
```
`[tool.setuptools.packages.find]` giới hạn include `locketlam*`, exclude `tests*`/`__pycache__*`.
`[tool.setuptools.package-data]` cho phép đóng gói kèm file `*.json` (chính là
`caption_presets.json`) vào wheel khi publish.

`setup.py` chỉ là shim rỗng giữ `author`/`author_email` cho tương thích pip/toolchain cũ —
toàn bộ metadata thật nằm ở `pyproject.toml` với backend `setuptools.build_meta`.

Bộ test đi kèm:
- `test_client.py` — unittest cơ bản: tạo `DeviceProfile`, kiểm tra `user_agent`/`analytics_data`;
  tạo `LocketClient` không session, kiểm tra `is_authenticated() == False`.
- `test_video_upload.py` — test tích hợp nén video thật: kiểm tra 2 file mẫu
  (`tiktok_video_58s.mp4` ~3.91MB và `tiktok_video_10p.mp4` ~41.3MB) sau khi qua pipeline
  upload/nén đều phải `< 6291456 bytes`, cộng với test trích xuất thumbnail.

---

## 13. LƯU Ý TRÁCH NHIỆM SỬ DỤNG

Thư viện này **dịch ngược giao thức riêng của Locket Camera**, không được hãng cấp phép hay
bảo trợ. Theo đúng tinh thần disclaimer trong chính README của thư viện: dùng cho mục đích học
tập/tích hợp cá nhân, và người dùng tự chịu trách nhiệm tuân thủ Điều khoản Dịch vụ của Locket.

Một số nhóm tính năng có khả năng bị lạm dụng cao (gửi hàng loạt lời mời kết bạn, đăng bài/nhắn
tin tự động trên quy mô lớn, vận hành nhiều tài khoản giả để thao túng tương tác) — mình tổng
hợp tài liệu kỹ thuật này để bạn hiểu rõ **cơ chế hoạt động**, nhưng không hỗ trợ viết thêm
script tự động hoá tương tác hàng loạt giữa nhiều tài khoản, như đã nói ở các lượt trước.
