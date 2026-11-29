# Đánh giá mã nguồn và tài liệu thư viện locketlam

*Phiên bản 1.0.2 · Rà soát tĩnh từ 30 file đã tải lên (tài liệu, ví dụ, mã nguồn, test, preset)*

## Phạm vi và giới hạn

Đã đọc: `README*`, `FEATURES*`, `INTEGRATION*`, các ví dụ 01–07, `interactive_demo.py`, `client.py`, `device.py`, `session.py`, `user.py`, `friends.py`, `chat.py`, `moments.py`, `exceptions.py`, `__init__.py`, `caption_presets.json`, hai file test, `pyproject.toml`, `requirements.txt`, `setup.py`, `LICENSE`. File `interactive_demo_1.py` giống hệt `interactive_demo.py`.

Đây là rà soát tĩnh: tôi đọc code và chạy một script đối chiếu `NoteType` với JSON, nhưng **không chạy thư viện với Locket** (không có mạng và tài khoản). Riêng điểm về phiên bản `websockets` là từ trí nhớ, cần kiểm tra lại.

## Lỗi trong code (đã xác nhận bằng cách đọc)

1. **Thiết bị giả lập thay đổi mỗi lần chạy từ lần thứ 2.** `SessionManager.load()` thay `session.device` bằng bản đọc từ file, nhưng `client.device` vẫn là bản mới tạo ngẫu nhiên. `post_api` dùng `client.device`, còn đăng nhập và refresh dùng `session.device`, nên hai nơi dùng hai thiết bị khác nhau và `installation_id` đổi mỗi lần chạy. `set_device()` sửa `client.device` nhưng `session.save()` lại lưu `session.device`. Điều này mâu thuẫn với lời hứa "giả lập nhất quán, tránh bị gắn cờ" trong tài liệu.
2. **`post_api` nuốt mọi lỗi HTTP** và trả về dict lỗi, không có timeout. Hệ quả: `block`, `remove`, `react`... trả dict lỗi mà các ví dụ vẫn in "thành công".
3. **Token hết hạn bị che giấu.** `get_conversations` và `fetch_messages_from_server` dùng `session.id_token` thẳng (không qua `get_valid_token()`) và nuốt exception, nên khi token hết hạn chúng trả về `[]` im lặng. `is_authenticated()` chỉ kiểm tra có token, không kiểm tra còn hạn.
4. **Lịch sử tin nhắn không phân trang.** Firestore REST mặc định trả 20 document và code bỏ qua `nextPageToken`. Docs nói "toàn bộ lịch sử" thì không đúng.
5. **Video.** Sau khi nén, code không kiểm tra kích thước < 6 MB. Ngân sách 5,65 MB cho video 10 phút chỉ khoảng 75 kbps cho cả hình và tiếng, nên "giữ nét tối đa 10–15 phút" là quá lời. Thiếu `libx265` thì code lặng lẽ chuyển sang H.264. Nếu trích thumbnail thất bại, bài vẫn được đăng với thumbnail rỗng.
6. **WebSocket.** `listen_realtime` dùng `additional_headers`, tham số này theo trí nhớ chỉ có từ `websockets` 14, trong khi `pyproject` cho phép ≥ 11 (cần kiểm tra).
7. **Ngoại lệ trần.** `send_request_by_username` và `upload_avatar` ném `Exception` thường, nên `except LocketError` trong ví dụ 06 không bắt được.
8. **`get_profile_by_username` khi lỗi trả `{"error": ...}`** thay vì ném lỗi, nên `if user_info:` trong ví dụ 02 luôn đúng.
9. **Session và lịch sử chat lưu plaintext** (`idToken`, `refreshToken` trong JSON). `INTEGRATION.md` nói token "được mã hóa", điều này sai.
10. **`interactive_demo.py`.** `menu_friends` có `import json` trong nhánh 9, làm `json` thành biến cục bộ của cả hàm, nên nhánh 2 ("Xem trạng thái nhóm") luôn lỗi `UnboundLocalError` (bị bắt và in "Lỗi: ..."). Các preset dự phòng như `dang_ban_tuong_tu` và `doi_roi` không có trong JSON (key thật là `custom_...`).

## Tài liệu so với code

| Tài liệu nói | Code thực tế |
| --- | --- |
| INTEGRATION: `react(moment_id=, emoji=)`, `comment(moment_id=, text=)`, `delete(moment_id=)` | `moment_uid`, `reaction`; `comment` bắt buộc `receiver_uid`. Các lệnh này báo `TypeError` |
| INTEGRATION: `get_views` trả list | Trả dict gồm `count`, `moment_views`, `reactions` |
| FEATURES và INTEGRATION: `listen_realtime(..., callback=)` chạy không cần await | Là `async def` với tham số `on_message`; cách gọi trong INTEGRATION không chạy được |
| README\_VI: `chat.listen(on_message=)` | Không tồn tại |
| FEATURES.md: `NoteType.IN_LOVE_*` | Không có hằng nào như vậy, báo `AttributeError` |
| README: `DeviceProfile(model_info={...})` | Constructor không có tham số này |
| Ví dụ 07 và demo: `id`, `other_user_id`, `last_message`, `participants`, `sender_id`/`sender` | Code trả `conversation_id`, `peer_uid`, `latest_message`, `members`, `sender_uid`, `is_me` |
| Ví dụ 03 và 04: `res.get('data', {})...` | `post()` trả thẳng dict dữ liệu |
| FEATURES: `hw/iPhone14_2` | Code tạo `hw/iPhone14,2` (dấu phẩy) |

`FEATURES.md` cũng thiếu một số hàm có trong code: `get_friend_requests`, `get_all_my_moments(limit, start_date, end_date)`, `build_overlay`, `extract_thumbnail`, `optimize_video`, `ReactionEmoji`. Ngoài ra, `get_all_my_moments` chủ yếu dựa vào file lịch sử cục bộ do chính thư viện ghi, cộng thêm quét hội thoại. Nó không "lấy toàn bộ bài đăng của tài khoản" như docs mô tả, và rất chậm vì mỗi bài gọi thêm hai request.

## Preset và test

- **Preset:** `caption_presets.json` có đúng 158 mục và khớp 1-1 với 158 hằng của `NoteType`. Trong đó 12 mục là loại ghi chú chức năng (standard, review, music...), còn 146 là nhãn màu thật. Có khoảng 15 cặp trùng tên với hậu tố `_2`.
- **`test_client.py`:** chỉ có 2 test rất cơ bản.
- **`test_video_upload.py`:** không kiểm tra nén. Nó chỉ xác nhận các file `*_after_upload.mp4` đã tồn tại và nhỏ hơn 6 MB, nên kết quả phụ thuộc vào file tạo sẵn, không phụ thuộc vào code.

## Còn thiếu

- `locketlam/modules/__init__.py` chưa được tải lên. Nếu thiếu, `find` trong `pyproject` sẽ không đóng gói `locketlam.modules`.
- Thư mục `tests/videos/` chưa có.

## Lưu ý rủi ro sử dụng

Thư viện cố ý giả mạo thiết bị, dùng `urllib` "để tránh bị chặn 403" và tạo FCM token giả. Rủi ro khóa tài khoản và vi phạm điều khoản dịch vụ vẫn còn, kể cả khi lỗi số 1 được sửa.

## Bước tiếp theo đề xuất

1. Sửa lỗi 1–4 và 7–8 trong code (độ ưu tiên cao nhất vì ảnh hưởng độ tin cậy).
2. Đồng bộ lại `FEATURES*`, `INTEGRATION*` và các ví dụ theo chữ ký hàm thật.
3. Viết test cho các hàm thuần như `build_overlay` và `optimize_video`.

## Phụ lục: API, token và thông tin nhạy cảm trong các file

Tôi đã quét toàn bộ file bằng grep (khóa, ID, endpoint, token, email, số tài khoản). Kết luận ngắn: **không có mật khẩu hay token của người dùng nào được viết cứng trong code**, nhưng có khóa Firebase của ứng dụng Locket, nhiều endpoint nội bộ, và thông tin cá nhân của tác giả trong README.

### 1. Khóa và ID viết cứng trong code

| Giá trị | Vị trí | Ghi chú |
| --- | --- | --- |
| Firebase API key `AIzaSyCQ``ng…` (đã rút gọn) | `session.py` dòng 15 | Đây là khóa công khai của ứng dụng Locket iOS (trích từ app), không phải bí mật riêng của tác giả hay người dùng. Nó dùng để gọi Identity Toolkit (đăng nhập, refresh) |
| Firebase App ID `1:641029076083:ios:cc8eb4…` | `session.py` dòng 18 | Gửi trong header `x-firebase-gmpid` khi upload ảnh, video, avatar |
| Project number `641029076083` | trong App ID |  |
| Firestore project ID `locket-4252a` | `chat.py`, `friends.py`, `moments.py`, `interactive_demo.py` | 11 chỗ gọi Firestore REST |
| Storage bucket `locket-img` và `locket-video` | `moments.py` dòng 254–255, `user.py` | Nơi lưu ảnh, video, avatar |
| Bundle ID `com.locket.Locket`, app version `2.68.0`, build `2523`, storage version `ios/12.12.1` | `device.py`, `moments.py`, `user.py` | Dùng để giả lập client iOS |
|  |  |  |

### 2. Token và dữ liệu đăng nhập lúc chạy (không viết cứng)

| Thứ | Nằm ở đâu | Rủi ro |
| --- | --- | --- |
| `idToken`, `refreshToken`, `uid`, `email`, `expiresAt`, cùng toàn bộ thông tin thiết bị | `locketlam_session.json` (plaintext) | Ai có file này có thể dùng tài khoản. `refreshToken` sống lâu. Không có mã hóa dù `INTEGRATION.md` nói có |
| Lịch sử chat | `chat_history.json` cạnh file session (plaintext) | Chứa nội dung tin nhắn |
| Lịch sử bài đăng | `my_moments_<uid>.json` (plaintext). `_load_history` còn đọc cả `../my_moments_<uid>.json` |  |
| `appcheck_token`, `instance_id_token` (tùy chọn) | `DeviceProfile`, được lưu cùng session | Gửi trong header `X-Firebase-AppCheck` và `Firebase-Instance-Id-Token` |
| Download token của Firebase Storage | Trong URL ảnh/video (`?alt=media&token=...`) | Ai có URL đều xem được media |
| FCM token giả | `set_notification_token(auto_fake=True)` sinh chuỗi ngẫu nhiên có tiền tố `APA91b` | Không phải token thật |

Các ví dụ chỉ dùng giá trị mẫu `your_email@example.com` và `your_password_here`. Demo nhập mật khẩu bằng `getpass`.

### 3. Cách token được gửi đi

- `https://api.locketcamera.com/<tên hàm>` dùng header `Authorization: Bearer <idToken>` kèm body có `analytics` (client.py).
- Firestore REST dùng `Authorization: Bearer <idToken>`.
- Firebase Storage dùng `Authorization: Firebase <idToken>`.
- WebSocket dùng `Authorization: Bearer <idToken>` trong header khi kết nối.
- Trong code, `post_api` và upload dùng `get_valid_token()` (tự refresh), nhưng một số hàm Firestore trong `chat.py` dùng thẳng `session.id_token` (xem lỗi số 3 ở trên).

### 4. Endpoint được gọi

| Dịch vụ | Địa chỉ |
| --- | --- |
| API Locket | `https://api.locketcamera.com/<hàm>` |
| WebSocket chat | `wss://api.locketcamera.com/wss_v2/chat?otherUserId=...&userId=...` |
| Đăng nhập Firebase | `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword`, `:lookup`, `:update` |
| Refresh token | `https://securetoken.googleapis.com/v1/token` |
| Firestore | `https://firestore.googleapis.com/v1/projects/locket-4252a/databases/(default)/documents/...` (users, friends, conversations, messages, blocked\_users, moments/reactions, incoming/outgoing\_friend\_requests) |
| Storage | `https://firebasestorage.googleapis.com/v0/b/locket-img/o` và `.../locket-video/o` |
| Link mời | `https://locket.cam/<username>` (đọc HTML để lấy invite token) |
| Ảnh mẫu | `https://picsum.photos/1080/1080` (ví dụ 03) |

25 hàm API Locket được gọi qua `post_api`: `acceptFriendRequest`, `blockFriend`, `changeProfileInfo`, `deleteChatMessage`, `deleteMomentV2`, `fetchUserForInviteToken`, `fetchUserV2`, `getFilters`, `getGroupsState`, `getLatestMomentV2`, `getMomentViews`, `getRollcallPosts`, `markAsRead`, `markMomentAsViewed`, `postMomentV2`, `reactToMoment`, `removeChatMessageReaction`, `removeFriend`, `sendChatMessageReaction`, `sendChatMessageV2`, `sendFriendRequest`, `setClientData`, `setNotificationToken`, `suggestFriends`, `unblockUser`.

### 5. Thông tin cá nhân trong tài liệu

Các thông tin sau của tác giả được công bố có chủ đích trong README và `pyproject.toml`. Tôi che bớt số tài khoản trong doc này vì doc có thể được chia sẻ.

- Email liên hệ: `lamdev2104@gmail.com` (`pyproject.toml`).
- GitHub: `leanhminh2104`; trang ủng hộ: `leanhminh.io.vn/donate`; PayPal: `paypal.me/leanhminh2104`.
- Ngân hàng MB: `2104••••37` và ACB: `2200••21` (chủ tài khoản ghi đầy đủ họ tên); Binance Pay ID `2833••••11`. Số đầy đủ nằm trong `README.md` và `README_VI.md` mục "Ủng hộ".

### 6. Khuyến nghị

1. Thêm vào `.gitignore`: `locketlam_session.json`, `chat_history.json`, `my_moments_*.json`, `tests/videos/`. Kiểm tra kho Git để chắc các file này chưa bị commit.
2. Chặn quyền đọc file session (`chmod 600`) hoặc dùng keyring; sửa dòng "token được mã hóa" trong `INTEGRATION.md` cho đúng thực tế.
3. Khóa Firebase và App ID là của Locket, không cần xoay khóa. Tuy vậy, hãy ghi rõ trong README rằng đây là khóa công khai của ứng dụng gốc và có thể thay đổi bất cứ lúc nào.
4. Nếu từng dán file session hoặc log vào chat, issue hay ảnh chụp màn hình, hãy đổi mật khẩu Locket để thu hồi `refreshToken`.

---

# Hướng dẫn sử dụng đầy đủ locketlam (theo mã nguồn thực tế)

Phần này viết lại từ mã nguồn đã tải lên (`client.py`, `session.py`, `device.py`, `user.py`, `friends.py`, `moments.py`, `chat.py`, `exceptions.py`, `__init__.py`, `caption_presets.json`), không sao chép từ README. Khi tài liệu cũ và code mâu thuẫn, phần này theo **code**. Tôi chưa chạy thử với máy chủ Locket, nên các mô tả về phản hồi của server là suy ra từ code.

## A. Khóa, hằng số và thông tin đầy đủ

**Về token:** các file không chứa mật khẩu hay token của người dùng nào, nên không có token thật để ghi ở đây và tôi không tự bịa ra. `idToken` và `refreshToken` chỉ xuất hiện khi bạn đăng nhập, và được lưu trong `locketlam_session.json`. Dưới đây là toàn bộ khóa và hằng số viết cứng, ghi đầy đủ (các phần rút gọn ở Phụ lục trước được thay bằng giá trị đầy đủ ở đây).

### A1. Khóa và định danh

| Tên | Giá trị đầy đủ | Nơi định nghĩa |
| --- | --- | --- |
| `FIREBASE_API_KEY` | `AIzaSyCQngaaXQIfJaH0aS2l7REgIjD7nL431So` | `session.py` dòng 15 |
| `FIREBASE_APP_ID` | `1:641029076083:ios:cc8eb46290d69b234fa606` | `session.py` dòng 18 |
| Project number | `641029076083` | nằm trong App ID |
| Firestore project ID | `locket-4252a` | `chat.py`, `friends.py`, `moments.py` |
| Bucket ảnh | `locket-img` | `moments.py`, `user.py` |
| Bucket video | `locket-video` | `moments.py` |
| Bundle ID | `com.locket.Locket` | `device.py` |
| App version, build mặc định | `2.68.0`, `2523` | `device.py` |
| `x-firebase-storage-version` | `ios/12.12.1` | `moments.py`, `user.py` |

Firebase API key và App ID là khóa công khai của ứng dụng Locket iOS (có thể trích từ app), không phải bí mật riêng của tác giả hay người dùng. Chúng có thể bị Locket thay đổi bất cứ lúc nào.

### A2. Địa chỉ và endpoint

| Hằng | Giá trị |
| --- | --- |
| `LocketClient.API_BASE` | `https://api.locketcamera.com` |
| `SessionManager.FIREBASE_AUTH_URL` | `https://identitytoolkit.googleapis.com/v1/accounts` |
| `SessionManager.FIREBASE_TOKEN_URL` | `https://securetoken.googleapis.com/v1/token` |
| `MomentsModule.STORAGE_IMG_URL` | `https://firebasestorage.googleapis.com/v0/b/locket-img/o` |
| `MomentsModule.STORAGE_VIDEO_URL` | `https://firebasestorage.googleapis.com/v0/b/locket-video/o` |
| Firestore REST | `https://firestore.googleapis.com/v1/projects/locket-4252a/databases/(default)/documents/...` |
| WebSocket chat | `wss://api.locketcamera.com/wss_v2/chat?otherUserId=<uid>&userId=<uid của bạn>` |
| Link mời công khai | `https://locket.cam/<username>` |

Đăng nhập: `POST {FIREBASE_AUTH_URL}:signInWithPassword?key={API_KEY}` với body JSON `{email, password, returnSecureToken: true}`. Phản hồi dùng các trường `localId`, `email`, `idToken`, `refreshToken`, `expiresIn`. Refresh: `POST {FIREBASE_TOKEN_URL}?key={API_KEY}` dạng form `grant_type=refresh_token&refresh_token=...`, phản hồi dùng `id_token`, `refresh_token`, `expires_in`.

### A3. Header theo từng loại request

| Loại request | Header chính |
| --- | --- |
| API Locket (`post_api`) | `User-Agent`, `Accept: */*`, `x-ios-bundle-identifier`, `Authorization: Bearer <idToken>`, `Content-Type: application/json; charset=utf-8`; thêm `X-Firebase-AppCheck` và `Firebase-Instance-Id-Token` nếu bạn đã đặt hai giá trị này |
| Đăng nhập Firebase | `default_headers` của thiết bị |
| Refresh token | `User-Agent`, `X-Ios-Bundle-Identifier`, `Content-Type: application/x-www-form-urlencoded` |
| Firebase Auth `:lookup` và `:update` | `User-Agent`, `X-Ios-Bundle-Identifier`, `Content-Type: application/json` |
| Firebase Storage (upload ảnh, video, avatar) | `Authorization: Firebase <idToken>`, `x-goog-upload-protocol: resumable`, `x-goog-upload-command`, `x-firebase-storage-version`, `x-firebase-gmpid`, `User-Agent` kết thúc bằng `  (GTMSUF/1) ` |
| Firestore REST | `Authorization: Bearer <idToken>` |
| WebSocket | `Authorization: Bearer <idToken>`, `User-Agent`, `x-ios-bundle-identifier` |

Body của `post_api` luôn có dạng `{"data": {<payload>, "analytics": {...}}}`, và code trả về `phản_hồi["result"]` nếu có, ngược lại trả cả phản hồi.

### A4. Thiết bị giả lập mặc định

Khi `auto_emulate=True`, thư viện chọn ngẫu nhiên một trong 5 mẫu:

| Tên | `model` | Thẻ `hw` code tạo ra | iOS |
| --- | --- | --- | --- |
| iPhone 13 Pro | `iPhone14,2` | `hw/iPhone14,2` | 17.4.1 |
| iPhone 13 | `iPhone14,5` | `hw/iPhone14,5` | 17.5.1 |
| iPhone 14 Pro | `iPhone15,2` | `hw/iPhone15,2` | 17.6.1 |
| iPhone 14 Pro Max | `iPhone15,3` | `hw/iPhone15,3` | 18.0.1 |
| iPhone 15 Pro | `iPhone16,1` | `hw/iPhone16,1` | 18.1.0 |

User-Agent có dạng `com.locket.Locket/2.68.0 iPhone/17.4.1 hw/iPhone14,2`. `installation_id` mặc định là `uuid4().hex[:22]` (22 ký tự hex, không phải UUID chuẩn). Khối `analytics` gồm `ios_version` (`"2.68.0.2523"`), `experiments` (`flag_18` = 1203, `flag_7` = 800, `flag_10` = 505, kiểu `google.protobuf.Int64Value`), `installation_id` và `platform: "ios"`.

### A5. File dữ liệu cục bộ do thư viện tạo

| File | Nội dung | Ghi chú |
| --- | --- | --- |
| `locketlam_session.json` (hoặc đường dẫn bạn truyền) | `uid`, `email`, `idToken`, `refreshToken`, `expiresAt` (mili giây), `device` | Plaintext, nhạy cảm |
| `chat_history.json` (cạnh file session) | Cache tin nhắn theo `conversation_id` | Plaintext |
| `my_moments_<uid>.json` | Lịch sử bài đăng qua thư viện | Plaintext |

### A6. Thông tin tác giả và dự án (nguyên văn từ README và `pyproject.toml`)

- Gói PyPI: `locketlam`, phiên bản 1.0.2, giấy phép MIT, bản quyền © 2026 LAMDev x DaLyMMO.com.
- Email: `lamdev2104@gmail.com`.
- GitHub: `https://github.com/leanhminh2104/locketlam`; báo lỗi: `.../issues`.
- Trang ủng hộ: `https://leanhminh.io.vn/donate`; PayPal: `paypal.me/leanhminh2104`.
- MB Bank: `2104200637`, chủ tài khoản LÊ VĂN ANH MINH. ACB: `22002921`, chủ tài khoản LÊ VĂN ANH MINH. Binance Pay ID: `283319011`.

## B. Cài đặt và bắt đầu

### B1. Cài đặt

```bash
pip install locketlam

# hoặc từ mã nguồn
git clone https://github.com/leanhminh2104/locketlam.git
cd locketlam
pip install -e .
```

Yêu cầu Python ≥ 3.8. Phụ thuộc: `requests`, `websockets`, `pillow` (chuyển ảnh sang WebP), `imageio-ffmpeg` (cung cấp FFmpeg để nén video và trích thumbnail). Khuyến nghị cài `websockets>=14` để `listen_realtime` chạy chắc chắn (cần kiểm tra, xem phần lỗi). Lệnh `pip install locketlam[dev]` trong README không có tác dụng vì `pyproject.toml` không khai báo extra `dev`.

### B2. Khởi tạo client

```python
from locketlam import LocketClient

client = LocketClient(
    session_path="locketlam_session.json",  # nơi lưu phiên
    device=None,                            # hoặc một DeviceProfile
    auto_emulate=True,                      # False + device_kwargs để tự nhập thiết bị
)
# Khuyến nghị: thống nhất thiết bị giữa client và session (xem mục lỗi số 1)
client.device = client.session.device
```

### B3. Đăng nhập và dùng lại phiên

```python
if not client.is_authenticated():
    data = client.login("email@example.com", "mat_khau")   # trả dict Firebase
    print("UID:", client.session.uid)
else:
    print("Dùng lại phiên của", client.session.email)

token = client.session.get_valid_token()   # tự refresh khi còn dưới 60 giây
```

Sau đăng nhập, file session có cấu trúc (giá trị minh họa):

```json
{
  "uid": "<28 ký tự>",
  "email": "email@example.com",
  "idToken": "<JWT>",
  "refreshToken": "<refresh token>",
  "expiresAt": 1730000000000,
  "device": { "auto_emulate": true, "installation_id": "...", "model_info": {} }
}
```

`is_authenticated()` chỉ kiểm tra có `id_token` và `uid`, không kiểm tra token còn hạn. Hãy gọi `get_valid_token()` hoặc `session.refresh()` để chắc chắn token còn dùng được.

## C. Tham chiếu API theo code thực tế

Quy ước: "trả dict" nghĩa là kết quả của `post_api`, không bao giờ ném lỗi HTTP. Bạn phải tự kiểm tra (xem hàm `api_ok` ở mục D1).

### C1. `LocketClient`, `SessionManager`, `DeviceProfile`

| Phương thức | Tham số | Trả về / hành vi |
| --- | --- | --- |
| `LocketClient(session_path, device, auto_emulate, **device_kwargs)` | `session_path` mặc định `"locketlam_session.json"` | Tạo `.device`, `.session`, `.user`, `.moments`, `.friends`, `.chat`. Tự nạp session nếu file tồn tại |
| `client.login(email, password)` | `str`, `str` | dict Firebase. Lỗi: `AuthenticationError("Login failed: <mã lỗi Firebase>")` |
| `client.is_authenticated()` | không | `bool`, chỉ kiểm tra có token và uid |
| `client.set_device(auto_emulate=True, installation_id, bundle_id, hardware_model, model_name, ios_version, app_version, build_number, custom_user_agent, custom_analytics, appcheck_token, instance_id_token)` | tất cả tùy chọn | `auto_emulate=True` bật lại mẫu tự động. `False` giữ giá trị nào bạn truyền, các giá trị còn lại giữ mặc định. Tự `session.save()` |
| `client.post_api(endpoint, payload=None)` | tên hàm, dict | dict `result`, hoặc `{"status": mã, "error": ...}` / `{"error": ...}` khi lỗi. Không có timeout |
| `session.login(email, password)` |  | Lưu `uid`, `email`, `idToken`, `refreshToken`, `expiresAt`, rồi `save()` |
| `session.refresh()` |  | Đổi `refreshToken` lấy `idToken` mới; lỗi: `AuthenticationError("Token refresh failed: ...")` |
| `session.get_valid_token()` |  | `idToken` còn hạn; tự refresh nếu còn dưới 60 giây; lỗi `AuthenticationError` nếu chưa đăng nhập |
| `session.load()` / `session.save()` |  | Đọc, ghi file session (kèm thiết bị) |

`DeviceProfile(auto_emulate=True, installation_id, bundle_id, app_version, build_number, model_name, ios_version, hardware_model, custom_user_agent, custom_analytics, appcheck_token, instance_id_token)` có các thuộc tính `user_agent`, `analytics_data`, `default_headers`, `model_info`, và các phương thức `set_custom_device(...)`, `enable_auto_emulation()`, `to_dict()`, `DeviceProfile.from_dict(data)`. `custom_user_agent` và `custom_analytics` chỉ có tác dụng khi `auto_emulate=False`.

Tự nhập thiết bị:

```python
client.set_device(
    auto_emulate=False,
    installation_id="ID_THIET_BI_CUA_BAN",
    hardware_model="iPhone16,2",
    ios_version="18.2.0",
    app_version="2.69.0",
)
```

Gọi endpoint chưa có hàm bọc:

```python
res = client.post_api("fetchUserV2", {"user_uid": client.session.uid})
```

### C2. `client.user`

| Phương thức | Tham số | Trả về / ghi chú |
| --- | --- | --- |
| `get_profile(user_uid=None)` | UID, mặc định chính mình | dict hồ sơ (`fetchUserV2`). Với hồ sơ của mình còn gọi Firebase `accounts:lookup` để bổ sung `profile_picture_url` và `email` |
| `get_profile_by_username(username)` | username | dict hồ sơ (qua invite token). Khi không tìm thấy trả `{"error": ...}`, không ném lỗi |
| `update_profile(**kwargs)` | ví dụ `first_name`, `last_name`, `birthdate`, `profile_picture_url` | dict (`changeProfileInfo`) |
| `update_name(first_name, last_name)` |  | dict |
| `update_birthdate(birthdate)` | `"YYYY-MM-DD"` | dict |
| `update_avatar(image_or_url)` | đường dẫn file, `bytes`, hoặc URL `http(s)` | `{"status": 200, "profile_picture_url": url, "user": ...}` hoặc `{"status": mã, "profile_picture_url": url, "error": ...}`. URL `http` được dùng trực tiếp; file thì upload trước. Cập nhật `photoUrl` qua Firebase Auth `accounts:update` |
| `upload_avatar(file_or_bytes)` |  | Chuyển WebP (chất lượng 85), upload vào `users/<uid>/public/profile_pic.webp` ở bucket `locket-img`, trả URL có `downloadTokens`. Cần Pillow. Lỗi ném `Exception` thường |
| `sync_client_data(push_notifications=True, auto_sync=True, extra_data=None)` |  | `setClientData`. `auto_sync=True` thêm `ios_version` = `app_version.build_number` |
| `set_notification_token(fcm_token=None, auto_fake=True)` |  | `setNotificationToken`. Nếu không truyền token và `auto_fake=True`, code sinh chuỗi ngẫu nhiên có tiền tố `APA91b` (không phải token đẩy thật, nên không nhận được thông báo). `auto_fake=False` mà không có token sẽ gửi chuỗi rỗng |

```python
me = client.user.get_profile()
print(me.get("first_name"), me.get("username"), me.get("profile_picture_url"))

res = client.user.update_avatar("avatar.png")
print(res["profile_picture_url"])        # URL nằm trong dict, không phải chuỗi trả về
```

### C3. `client.friends`

| Phương thức | Tham số | Trả về / ghi chú |
| --- | --- | --- |
| `get_groups_and_friends()` | không | dict (`getGroupsState`) |
| `get_all_friends()` | không | list hồ sơ. Đọc Firestore `users/<uid>/friends`, rồi gọi `get_profile` cho từng bạn (chậm khi nhiều bạn). Phần tử là `{"uid": ...}` nếu không lấy được hồ sơ. **Mọi lỗi đều bị nuốt và trả `[]`** |
| `get_friend_requests()` | không | `{"incoming": [...], "outgoing": [...]}` (hồ sơ đầy đủ hoặc chỉ `uid`) |
| `resolve_invite_token_from_username(username)` | không có `@` | Tải `https://locket.cam/<username>`, trích token bằng regex, trả `str` hoặc `None` |
| `fetch_user_by_invite_token(token)` |  | dict, thường có khóa `user` và `friendship_status` (`fetchUserForInviteToken`) |
| `send_request(user_uid, source="inviteCardPopup")` |  | dict (`sendFriendRequest`) với payload kiểu iOS |
| `send_request_by_username(username)` |  | Thử invite token, rồi hồ sơ theo username; không tìm thấy thì ném `Exception` thường |
| `accept_request(user_uid)` |  | dict (`acceptFriendRequest`) |
| `remove(user_uid)` | UID hoặc username | dict (`removeFriend`) |
| `block(user_uid)` / `unblock(user_uid)` | UID hoặc username | dict (`blockFriend`, `unblockUser`). Chặn tự hủy kết bạn |
| `suggest_friends(phone_contacts=None)` | danh sách số điện thoại | dict (`suggestFriends`) |

UID và username được phân biệt bằng quy tắc: chuỗi 28 ký tự chữ số lẫn chữ cái được xem là UID, còn lại coi là username và tra cứu. Dấu `@` đầu chuỗi được bỏ.

```python
for f in client.friends.get_all_friends():
    print(f.get("uid"), f.get("first_name"), f.get("username"))

reqs = client.friends.get_friend_requests()
for u in reqs["incoming"]:
    client.friends.accept_request(u["uid"])
```

### C4. `client.moments`

#### Đăng bài: `post(...)`

```python
post(image=None, caption="", video=None, note_type=NoteType.STANDARD,
     icon=None, colors=None, text_color=None, is_private=False,
     recipients=None, auto_compress=True, priority="balanced",
     progress_callback=None) -> dict
```

| Tham số | Ý nghĩa |
| --- | --- |
| `image` | Đường dẫn file, `bytes`, hoặc URL. URL của Firebase Storage có `alt=media` được dùng thẳng, URL khác được tải về rồi upload. Với video, đây là thumbnail; bỏ trống thì tự trích khung hình ở giây thứ 1 |
| `video` | Đường dẫn `.mp4`, `bytes`, hoặc URL (cùng quy tắc như `image`) |
| `caption` | Chữ trên nhãn. Rỗng thì preset dùng chữ mặc định của nó |
| `note_type` | Hằng `NoteType.*` hoặc chuỗi key trong `caption_presets.json` |
| `icon`, `colors`, `text_color` | Tự chọn emoji, dải màu (danh sách mã hex) và màu chữ. Truyền `colors` sẽ ghi đè màu của preset |
| `is_private` | `True` thì chỉ gửi cho chính mình (`sent_to_self_only`) |
| `recipients` | Danh sách UID bạn bè. Rỗng thì gửi cho tất cả (`sent_to_all`) |
| `auto_compress`, `priority`, `progress_callback` | Điều khiển nén video, xem `optimize_video` bên dưới |

Hành vi: tạo `overlays` nếu có `caption`, `note_type` khác `STANDARD`, `colors` hoặc `icon`; gọi `postMomentV2` với `thumbnail_url`, `overlays`, `sent_to_self_only`, `sent_to_all`, `recipients`, `md5` (`<uuid hex>_<epoch>`) và `video_url` nếu có. Nếu phản hồi có `status` khác 200 hoặc có khóa `errors`, nó ném `LocketAPIError`. Kết quả trả về là dict dữ liệu (không bọc trong khóa `data`), có thêm khóa `id` lấy từ `canonical_uid`. Bài cũng được ghi vào `my_moments_<uid>.json`.

```python
from locketlam import NoteType

# 1. Ảnh với chữ thường
client.moments.post(image="anh.jpg", caption="Cuối tuần dạo phố")

# 2. Ảnh với nhãn preset, giữ chữ mặc định của nhãn
client.moments.post(image="anh.jpg", note_type=NoteType.DANG_BAN_TUONG_TU)

# 3. Nhãn tự chế
client.moments.post(image="anh.jpg", caption="Coding ban đêm", icon="⚡",
                    colors=["#FF416C", "#8A2387"], text_color="#FFFFFF")

# 4. Chỉ gửi cho vài người
client.moments.post(image="anh.jpg", recipients=["UID_1", "UID_2"])

# 5. Riêng tư
client.moments.post(image="anh.jpg", is_private=True)

# 6. Video, tự trích thumbnail, hiện tiến trình
res = client.moments.post(
    video="clip.mp4", caption="Vlog", note_type=NoteType.FLEX_DEN_HOI_THO_CUOI,
    priority="balanced", progress_callback=lambda p, m: print(f"\r{p}% {m}", end=""))
print(res.get("id"))
```

#### Nhãn: `NoteType` và `build_overlay`

`NoteType` có đúng **158** hằng, khớp 1-1 với 158 mục trong `caption_presets.json` (xem bảng đầy đủ ở Phụ lục C). 12 hằng là loại ghi chú chức năng (không có màu cố định): `STANDARD`, `REVIEW`, `MUSIC`, `LOCATION`, `WEATHER`, `TIME`, `STREAK`, `STAR_SIGN`, `POLL`, `LOCKET_COUNT`, `COLORS`, `COLOR_PALETTE`. Còn lại 146 là nhãn màu. Các nhãn mang giá trị dạng `custom_<số>` (nhóm In Love, Gen Z Life, Wordsmith) có `overlay_id` là `caption:custom_<số>`. Một số nhãn có hai phiên bản, bản thứ hai có hậu tố `_2` (ví dụ `DOC_SO_TAI_KHOAN` và `DOC_SO_TAI_KHOAN_2`) với màu và icon khác.

`build_overlay(text="", note_type=NoteType.STANDARD, icon=None, colors=None, text_color=None)` trả về dict gồm `overlay_type: "caption"`, `overlay_id`, `alt_text` và `data` (`text`, `type`, `text_color`, `max_lines`, `background.colors`, `background.material_blur`, `icon`). Màu chữ mặc định khi không dùng preset là `#FFFFFFE6`. Liệt kê preset bằng code:

```python
import json, os, locketlam
path = os.path.join(os.path.dirname(locketlam.__file__), "caption_presets.json")
presets = json.load(open(path, encoding="utf-8"))
for key, p in presets.items():
    print(key, p["icon"], p["text"], p["colors"], p["section"])
```

#### Upload và xử lý media

| Phương thức | Tham số | Trả về / ghi chú |
| --- | --- | --- |
| `upload_image(file_path_or_bytes, content_type="image/webp")` | đường dẫn, `bytes`, URL | URL Firebase Storage có `alt=media&token=...`. Chuyển WebP (chất lượng 85). Upload theo giao thức resumable vào `users/<uid>/moments/thumbnails/<20 ký tự>.webp`. Lỗi: `StorageUploadError`. Nếu chuyển WebP thất bại, code lặng lẽ upload nguyên bản gốc |
| `upload_video(video_path_or_bytes, content_type="video/mp4", auto_compress=True, priority="balanced", progress_callback=None)` |  | URL video (`users/<uid>/moments/videos/<20 ký tự>.mp4`). File ≥ 6.291.456 byte: nén nếu `auto_compress=True`, ngược lại ném `StorageUploadError` |
| `optimize_video(video_input, target_size_bytes=5650000, max_dimension=1080, preserve_resolution=True, priority="balanced", progress_callback=None)` | đường dẫn hoặc `bytes` | `bytes` video đã nén. Không kiểm tra kích thước kết quả |
| `extract_thumbnail(video_input, timestamp_sec=1.0)` | đường dẫn, `bytes`, URL | `bytes` WebP, hoặc `b""` nếu thất bại |

Logic nén (`optimize_video`):

- Ngân sách bitrate = `target_size_bytes × 8 / thời lượng`, nhân hệ số mux (0,94 nếu ≤ 120 giây, 0,91 nếu ≤ 300 giây, 0,88 nếu dài hơn), trừ bitrate âm thanh, rồi kẹp trong khoảng 35–4000 kbps.
- Tốc độ khung hình: giữ nguyên nếu ≤ 120 giây, 30 fps nếu 120–300 giây, 24 fps nếu > 300 giây. GOP = 2 × fps.
- Bộ mã hóa: HEVC (`libx265`, thẻ `hvc1`) nếu bản FFmpeg đi kèm có, ngược lại H.264. Giữ nguyên độ phân giải khi `preserve_resolution=True`.
- Âm thanh AAC, `priority` quyết định bitrate:

| Thời lượng | `balanced` | `video` / `resolution` / `hinh_anh` | `audio` / `music` / `tieng` / `sound` |
| --- | --- | --- | --- |
| ≤ 45 giây | 128 kbps | 64 kbps | 160 kbps |
| 45–120 giây | 96 kbps | 48 kbps | 128 kbps |
| 120–300 giây | 64 kbps | 32 kbps | 96 kbps |
| > 300 giây | 32 kbps | 24 kbps | 64 kbps |

Ước tính bitrate video còn lại (`balanced`): 60 giây ≈ 610 kbps, 120 giây ≈ 260 kbps, 300 giây ≈ 70 kbps, 600 giây ≈ 35 kbps (chạm sàn). Vì vậy video dài hơn vài phút sẽ rất mờ, dù giữ nguyên độ phân giải.

#### Đọc bài, tương tác, xóa

| Phương thức | Tham số | Trả về / ghi chú |
| --- | --- | --- |
| `get_latest()` | không | list bài mới nhất từ bạn bè (`getLatestMomentV2`) |
| `get_shared_moments_by_user(user_uid, limit=None)` |  | list bài của một người (đã lọc bỏ tin nhắn chat) với `moment_uid`, `user_uid`, `thumbnail_url`, `image_url`, `video_url`, `caption`, `overlays`, `created_at`, `date`, `md5`, `source`. Duyệt feed bằng `sync_token`. Mọi lỗi bị nuốt, có thể trả kết quả thiếu |
| `get_shared_moments_by_username(username, limit=None)` |  | như trên; bí danh: `get_posts_by_username`, `get_posts_by_user` |
| `get_all_my_moments(limit=None, start_date=None, end_date=None)` | ngày dạng ISO-8601 | list bài của chính bạn với `moment_uid`, `thumbnail_url`, `video_url`, `caption`, `views_count`, `viewers`, `reactions`, `created_at`, `source`. Lấy từ file lịch sử cục bộ rồi quét thêm hội thoại, nên **không phải toàn bộ bài**; gọi `get_views` cho từng bài nên rất chậm |
| `get_views(moment_uid)` |  | dict: `count`, `moment_views` (mỗi phần tử có người xem và `viewed_at`), `reactions` (danh sách `{emoji, sender, created_at}` lấy từ Firestore) |
| `react(moment_uid, reaction="❤️", from_memory=False)` |  | dict (`reactToMoment`) |
| `comment(moment_uid, receiver_uid, text, from_memory=False)` | `receiver_uid` là chủ bài | dict (`sendChatMessageV2`); bình luận xuất hiện trong chat |
| `delete(moment_uid)` |  | dict (`deleteMomentV2`) |
| `mark_as_viewed(moment_uid)` |  | dict (`markMomentAsViewed`) |
| `get_filters()` |  | dict bộ lọc camera (`getFilters`) |
| `get_rollcall_posts(week_of_year=None, year=None, source="banner")` |  | dict bài Rollcall tuần (mặc định tuần ISO hiện tại) |

```python
views = client.moments.get_views("MOMENT_UID")
print(views.get("count"), [v.get("user") for v in views.get("moment_views", [])])
print(views.get("reactions"))

client.moments.react("MOMENT_UID", "🔥")
client.moments.comment("MOMENT_UID", receiver_uid="UID_CHU_BAI", text="Đẹp quá!")

for m in client.moments.get_shared_moments_by_username("ban_be", limit=5):
    print(m["moment_uid"], m["caption"], m["video_url"] or m["thumbnail_url"])
```

### C5. `client.chat`

| Phương thức | Tham số | Trả về / ghi chú |
| --- | --- | --- |
| `send_message(receiver_uid, text=None, moment_uid=None)` |  | dict dữ liệu (`sendChatMessageV2`), code thêm `msg_id` và `client_token` (UUID viết hoa) nếu thiếu. Gửi moment không kèm chữ thì code dùng ký tự rộng bằng không `\u200b` làm nội dung |
| `send_moment(receiver_uid, moment_uid, text=None)` |  | như trên; `text` rỗng hoặc `None` thì chia sẻ bài độc lập |
| `get_messages(other_user_id=None, conversation_id=None, fetch_server=True)` |  | list tin nhắn: `conversation_id`, `message_id`, `client_token`, `sender_uid`, `receiver_uid`, `is_me`, `text`, `has_reaction`, `reaction`, `reactions` (list `{sender, emoji, created_at}`), `timestamp`. Server trả rỗng thì lấy từ cache `chat_history.json` |
| `fetch_messages_from_server(conversation_id=None, other_user_id=None)` |  | Gọi Firestore trực tiếp. Chỉ lấy tối đa 20 document đầu (không phân trang), dùng `session.id_token` chưa refresh. Lỗi trả `[]` |
| `get_conversations()` |  | list: `conversation_id`, `peer_uid`, `members`, `unread_count`, `is_read`, `other_last_read_at`, `latest_message` (`text`, `sender_uid`, `timestamp`). Cũng dùng `session.id_token` chưa refresh, lỗi trả `[]` |
| `send_reaction(conversation_id, message_id, emoji, validate_receiver=True)` |  | dict (`sendChatMessageReaction`). Ném `ValueError` nếu cache cho biết đó là tin của bạn. Hỗ trợ một hoặc nhiều emoji (`"❤️"`, `"🔥🥰"`) |
| `remove_reaction(conversation_id, message_id)` |  | dict (`removeChatMessageReaction`) |
| `delete_message(conversation_uid, message_uid, validate_ownership=True)` |  | dict (`deleteChatMessage`). Chỉ kiểm tra quyền sở hữu khi tin có trong cache |
| `mark_as_read(conversation_uid=None, other_user_id=None, send_read_receipt=True)` |  | dict (`markAsRead`). `send_read_receipt=False` là chế độ không gửi "đã xem" |
| `record_message(...)` |  | Ghi tin vào cache cục bộ (thường không cần gọi tay) |
| `ChatModule.get_supported_reactions()` |  | list 10 emoji chính thức |
| `await listen_realtime(other_user_id, on_message)` | UID hoặc username | **Hàm `async`**. Kết nối WebSocket, gọi `on_message(dữ_liệu)` (hàm thường hoặc `async`) với dict đã parse (hoặc chuỗi thô nếu không phải JSON). Không tự kết nối lại. Chuỗi không có chữ hoa và ngắn hơn 28 ký tự được coi là username và tra ra UID |

`ReactionEmoji` (xuất từ `locketlam`): `YELLOW_HEART` 💛, `FIRE` 🔥, `HEART_EYES` 😍, `TWO_HEARTS` 💕, `SPARKLE_HEART` 💖, `SMILING_HEARTS` 🥰, `LAUGHING` 😂, `KISS` 💋, `HEART_HANDS` 🫶, `RED_HEART` ❤️; `DEFAULT_QUICK_REACTIONS` = 💛 🔥 😍 💕.

### C6. Ngoại lệ

| Lớp | Khi nào | Ghi chú |
| --- | --- | --- |
| `LocketError` | Lớp gốc |  |
| `AuthenticationError` | Đăng nhập hoặc refresh thất bại, chưa đăng nhập |  |
| `LocketAPIError(message, status_code=None, response_data=None)` | `moments.post` khi phản hồi có lỗi | Có thuộc tính `status_code`, `response_data`. Ví dụ README dùng `e.message` nhưng lớp này không có thuộc tính đó, hãy dùng `str(e)` |
| `StorageUploadError` | Upload ảnh, video thất bại; video quá 6 MB khi tắt nén; nén lỗi |  |

Một số chỗ ném `Exception` thường (`send_request_by_username`, `upload_avatar`) và `ValueError` (`send_reaction`, `delete_message`). Nếu cần bắt hết, dùng `except Exception`.

## D. Mẫu mã chạy được (đã sửa theo tên hàm thật)

### D1. Hàm kiểm tra kết quả

```python
def api_ok(res) -> bool:
    """post_api không ném lỗi HTTP, nên phải tự kiểm tra."""
    if not isinstance(res, dict):
        return False
    return res.get("status") in (200, None) and "errors" not in res and "error" not in res
```

### D2. Đăng nhập, đăng bài, xem bạn bè, nhắn tin

```python
from locketlam import LocketClient, NoteType
from locketlam.exceptions import LocketError

client = LocketClient(session_path="locketlam_session.json")
client.device = client.session.device            # thống nhất thiết bị

if not client.is_authenticated():
    client.login("email@example.com", "mat_khau")
client.session.get_valid_token()                  # đảm bảo token còn hạn

try:
    res = client.moments.post(image="anh.jpg", caption="Xin chào",
                              note_type=NoteType.STANDARD)
    print("Đã đăng:", res.get("id"))

    friends = client.friends.get_all_friends()
    print("Số bạn:", len(friends))

    if friends:
        uid = friends[0]["uid"]
        sent = client.chat.send_message(receiver_uid=uid, text="Chào bạn!")
        print("Đã gửi, mã:", sent.get("msg_id"))
except LocketError as e:
    print("Lỗi thư viện:", e)
except Exception as e:
    print("Lỗi khác:", e)
```

### D3. Xem hộp thư và tin nhắn

```python
client.session.get_valid_token()          # các hàm Firestore dùng token này
for c in client.chat.get_conversations():
    print(c["conversation_id"], c["peer_uid"], c["unread_count"],
          c["latest_message"]["text"])

msgs = client.chat.get_messages(other_user_id="UID_BAN")   # tối đa 20 tin đầu
for m in msgs[-5:]:
    who = "Tôi" if m["is_me"] else "Bạn"
    print(who, m["message_id"], m["text"], m["reaction"])
```

### D4. Đọc không gửi "đã xem"

```python
client.chat.mark_as_read(other_user_id="UID_BAN", send_read_receipt=False)
```

### D5. Nghe tin nhắn thời gian thực

```python
import asyncio

def on_message(msg):                      # có thể là async def
    print("Tin mới:", msg)

try:
    asyncio.run(client.chat.listen_realtime("UID_BAN", on_message))
except KeyboardInterrupt:
    print("Dừng nghe")
```

### D6. Đăng video với thanh tiến trình

```python
def progress(pct, text):
    print(f"\r[{pct:3d}%] {text}", end="", flush=True)

res = client.moments.post(video="clip.mp4", caption="Vlog", priority="balanced",
                          progress_callback=progress)
print("\nURL video:", res.get("video_url"))
```

## E. Lỗi đã biết và cách xử lý

| # | Vấn đề | Cách xử lý tạm thời |
| --- | --- | --- |
| 1 | `client.device` và `session.device` tách nhau từ lần chạy thứ 2 | Ngay sau khi tạo client: `client.device = client.session.device` |
| 2 | `get_conversations`, `get_messages` dùng token chưa refresh và nuốt lỗi, trả `[]` khi token hết hạn | Gọi `client.session.get_valid_token()` trước khi gọi |
| 3 | `get_messages` chỉ lấy 20 tin đầu | Cần sửa `chat.py` để thêm `pageSize` và `pageToken` |
| 4 | `post_api` không ném lỗi HTTP | Luôn kiểm tra bằng `api_ok(res)` |
| 5 | `get_all_friends()` trả `[]` khi lỗi | Đảm bảo token còn hạn rồi thử lại; so sánh với số bạn trên app |
| 6 | `get_profile_by_username` trả `{"error": ...}` | Kiểm tra `"error" in res` thay vì `if res:` |
| 7 | `listen_realtime` cần hàm `await` và có thể lỗi trên `websockets` cũ | Dùng `asyncio.run`; nâng lên `websockets>=14` nếu gặp `TypeError` về `additional_headers` |
| 8 | Video dài rất mờ, kết quả nén không được kiểm tra kích thước | Giữ video ngắn; kiểm tra `len(bytes)` sau `optimize_video` nếu tự gọi |
| 9 | Session và lịch sử lưu plaintext | `chmod 600 locketlam_session.json`; thêm vào `.gitignore` |
| 10 | Menu "Xem trạng thái nhóm" trong `interactive_demo.py` lỗi `UnboundLocalError` | Bỏ `import json` trong nhánh 9 của `menu_friends` (đã có `import json` ở đầu file) |

Bản vá một dòng cho lỗi số 10: xóa `, json` khỏi dòng `import urllib.request, json` trong nhánh `choice == "9"` của `menu_friends`.

### Khắc phục sự cố nhanh

| Triệu chứng | Nguyên nhân thường gặp |
| --- | --- |
| `AuthenticationError: Login failed: ...` | Sai email, mật khẩu hoặc tài khoản bị khóa; thông điệp là mã lỗi Firebase |
| `AuthenticationError: Not authenticated!` | Chưa gọi `login()` hoặc file session không đọc được (sai đường dẫn tương đối) |
| `post_api` trả `{"status": 4xx, ...}` | Token hết hạn, sai tham số, hoặc server từ chối; xem `res` để biết chi tiết |
| `StorageUploadError: ... exceeds ... 6 MB` | Đã đặt `auto_compress=False` với file ≥ 6 MB |
| Đăng video nhưng thumbnail trống | FFmpeg không trích được khung hình; truyền sẵn `image=` |
| `TypeError ... moment_id` | Dùng cú pháp cũ trong `INTEGRATION.md`; đổi sang `moment_uid`, `reaction` |
| `AttributeError: NoteType.IN_LOVE_...` | Hằng không tồn tại; dùng tên trong Phụ lục C |

## F. Đóng gói và an toàn khi dùng

- Thêm vào `.gitignore`: `locketlam_session.json`, `chat_history.json`, `my_moments_*.json`, `tests/videos/`.
- `pyproject.toml`: đổi `requires = ["setuptools>=77.0"]` vì `license = "MIT"` (dạng SPDX) cần setuptools mới; thêm `locketlam/modules/__init__.py` để `find` đóng gói `locketlam.modules`; bỏ hoặc khai báo extra `dev` mà README nhắc đến.
- Thư viện không chính thức, dùng API nội bộ của Locket và giả lập thiết bị iOS. Locket có thể đổi API bất cứ lúc nào, và việc dùng có thể vi phạm điều khoản dịch vụ, dẫn đến khóa tài khoản. Chỉ dùng với tài khoản của bạn và theo điều khoản của dịch vụ.

## Phụ lục C: Danh mục đầy đủ 158 nhãn `NoteType`

Bảng được sinh trực tiếp từ `caption_presets.json` và `NoteType` (đã đối chiếu: 158 hằng khớp 158 mục). Dùng: `note_type=NoteType.<TÊN>`. Màu nền là dải gradient từ màu đầu đến màu cuối (nhãn `CU` có 3 màu). Màu chữ có thể kèm độ trong suốt ở hai ký tự cuối.

#### 🎨 General (11)

| `NoteType.` | Icon | Chữ mặc định | Màu nền | Màu chữ |
| --- | --- | --- | --- | --- |
| `STANDARD` |  | (người dùng tự nhập) | — | #FFFFFF |
| `REVIEW` |  | (người dùng tự nhập) | — | #FFFFFF |
| `MUSIC` |  | (người dùng tự nhập) | — | #FFFFFF |
| `LOCATION` |  | (người dùng tự nhập) | — | #FFFFFF |
| `WEATHER` |  | (người dùng tự nhập) | — | #FFFFFF |
| `TIME` |  | (người dùng tự nhập) | — | #FFFFFF |
| `STREAK` |  | (người dùng tự nhập) | — | #FFFFFF |
| `STAR_SIGN` |  | (người dùng tự nhập) | — | #FFFFFF |
| `POLL` |  | (người dùng tự nhập) | — | #FFFFFF |
| `LOCKET_COUNT` |  | (người dùng tự nhập) | — | #FFFFFF |
| `COLORS` |  | (người dùng tự nhập) | — | #FFFFFF |

#### 🎨 Holiday Caption (7)

| `NoteType.` | Icon | Chữ mặc định | Màu nền | Màu chữ |
| --- | --- | --- | --- | --- |
| `HALLOWEEN_2026` | 🎃 | Halloween | #150804 → #C8540D | #FFB182 |
| `CHRISTMAS_EVE_2026` | 🕯️ | Giáng sinh an lành | #2FA85F → #176B3A | #FFFFFF |
| `CHRISTMAS_DAY_2026` | 🎄 | Giáng sinh an lành | #E53935 → #A81818 | #FFFFFF |
| `NEW_YEARS_EVE_2026` | 🥂 | Xin chào 2027! | #FFC64B → #FFEDBF | #643F00 |
| `NEW_YEARS_DAY_2027` | 💫 | Xin chào 2027! | #3B00EC → #823FFF | #FFFFFF |
| `NEW_YEARS_DAY_2027_ALTERNATE` |  | 2027 | #FF0062 → #FF783F | #FFFFFF |
| `AUTUMN_2026` | 🍂 | Xin chào Mùa Thu | #FFE0A0 → #F6A53A | #FFFFFF |

#### General (1)

| `NoteType.` | Icon | Chữ mặc định | Màu nền | Màu chữ |
| --- | --- | --- | --- | --- |
| `COLOR_PALETTE` |  | (người dùng tự nhập) | — | #FFFFFF |

#### 🎨 Decorative by Locket (6)

| `NoteType.` | Icon | Chữ mặc định | Màu nền | Màu chữ |
| --- | --- | --- | --- | --- |
| `PARTY_TIME` | 🪩 | Party Time! | #5EFFF5 → #FCFF57 | #000000E6 |
| `GOOD_MORNING` | ☀️ | Good morning | #EF7402 → #EABF0F | #FFFFFFE5 |
| `GOODNIGHT` | 🌙 | Goodnight | #370C6F → #575CD4 | #FFFFFFE6 |
| `OOTD` | 🕶 | OOTD | #FFFFFF → #DBDBDB | #101010E6 |
| `MISS_YOU` | 🥰 | Miss you | #EC0C00 → #FF493F | #FFFFFFDB |
| `TOI_NHO_EM` |  | 보고 싶어 🥺 | #FFFFFF → #6D9EEB | #000000E6 |

#### In Love 💘 (8)

| `NoteType.` | Icon | Chữ mặc định | Màu nền | Màu chữ |
| --- | --- | --- | --- | --- |
| `DOI_ROI` | 😤 | Dỗi rồi | #FF5F6D → #FFC371 | #FFFFFF |
| `DANG_BAN_TUONG_TU` | 💭 | Đang bận tương tư | #1A2980 → #26D0CE | #FFFFFF |
| `REP_TIN_NHAN_DI` | 📩 | Rep tin nhắn đi | #F00000 → #DC281E | #FFFFFF |
| `MO_HON_NHUNG_TAM_HIEN` | 🐤 | Mỏ hỗn nhưng tâm hiền | #FFB75E → #ED8F03 | #FFFFFF |
| `MUON_DUOC_OM` | 🫂 | Muốn được ôm | #FF9A9E → #FECFEF | #FFFFFF |
| `HOI_BI_NHO` | 🤏 | Hơi bị nhớ | #A18CD1 → #FBC2EB | #FFFFFF |
| `DANG_GHEN` | 🔥 | Đang ghen | #F00000 → #DC281E | #FFFFFF |
| `NGU_NGON_GIAC_MO_CO_EM` | 🌌 | Ngủ ngon giấc mơ có em | #30CFD0 → #330867 | #FFFFFF |

#### Gen Z Life 🩻 (10)

| `NoteType.` | Icon | Chữ mặc định | Màu nền | Màu chữ |
| --- | --- | --- | --- | --- |
| `HAO_HAN` | 🗡️ | Hảo hán | #114357 → #F29492 | #FFFFFF |
| `CAM_LANH` | 🤧 | Cảm lạnh | #2193B0 → #6DD5ED | #FFFFFF |
| `BAT_LUC` | 🏳️ | Bất lực | #2C3E50 → #3498DB | #FFFFFF |
| `XIN_LUI_DUOC_CHUA` | 🥺 | Xin lũi được chưa | #F6D365 → #FDA085 | #000000 |
| `ROT_NUOC_MAT` | 😭 | Rớt nước mắt | #1CB5E0 → #000046 | #FFFFFF |
| `GUC_NGA` | 📉 | Gục ngã | #3A1C71 → #D76D77 | #FFFFFF |
| `TIEN_DINH` | 🌪️ | Tiền đình | #C33764 → #1D2671 | #FFFFFF |
| `CHE_MANH` | 👎 | Chê mạnh | #FF4E50 → #F9D423 | #FFFFFF |
| `XINH_GAI_AN_PHIM_1` | 💅 | Xinh gái ấn phím 1 | #F77062 → #FE5196 | #FFFFFF |
| `DI_LAM_VI_DAM_ME` | 🤡 | Đi làm vì đam mê | #FDC830 → #F37335 | #FFFFFF |

#### Wordsmith 📖 (41)

| `NoteType.` | Icon | Chữ mặc định | Màu nền | Màu chữ |
| --- | --- | --- | --- | --- |
| `YEUU_EMM` | 💖 | Yeuu Emm | #FF0844 → #FFB199 | #FFFFFF |
| `YEUU_ANHH` | 💙 | Yeuu Anhh | #00C6FF → #0072FF | #FFFFFF |
| `HOI_CHIEU_TROI_MUA` | 🌧️ | Hồi chiều trời mưa | #5C258D → #4389A2 | #FFFFFF |
| `CON_VIEN_LA_LAN` | 🍂 | côn viên lá làn | #12C2E9 → #F64F59 | #FFFFFF |
| `AIIII_HOIIII` | 🐽 | aiiii hoiiii ? | #FA709A → #FEE140 | #FFFFFF |
| `TAI_ONG_DE_NGOAI_DAU_A` | 👂 | Tai ông để ngoài đầu à | #F953C6 → #B91D73 | #FFFFFF |
| `CHAN_BO_MAY_DI` | 🙄 | Chan bố mày đi | #870000 → #190A05 | #FFFFFF |
| `OACH_XA_LACH` | 🥬 | oách xà lách | #11998E → #38EF7D | #FFFFFF |
| `E_HE` | 🤭 | è hé | #FFE000 → #799F0C | #000000 |
| `UA_ALO` | 📞 | Ủa alo | #8E2DE2 → #4A00E0 | #FFFFFF |
| `MAY_CHU_LA_DU_DU` | 🍃 | Máy chủ lá đu đủ | #0BA360 → #3CBA92 | #FFFFFF |
| `LANH_THAY_ME` | 🥶 | lạnh thấy mẹ | #E0EAFC → #CFDEF3 | #000000 |
| `DAY_LA_CAI_VIEC` | 🤷‍♂️ | Đấy Là Cái Việc | #FF512F → #F09819 | #FFFFFF |
| `DEP_TRAI_AN_PHIM_2` | 📱 | Đẹp trai ấn phím 2 | #F7B733 → #FC4A1A | #FFFFFF |
| `NHO_ANH_CH` | 🥺 | Nho anh ch? | #FF758C → #FF7EB3 | #FFFFFF |
| `BIEN_OI_HUUUUUUU` | 🌊 | Biển ơi húuuuuuu | #0052D4 → #6FB1FC | #FFFFFF |
| `YEU_ME` | ❤️ | Yêu Mẹ | #D31027 → #EA384D | #FFFFFF |
| `NHO_NGY` | 💔 | nhớ ngy | #FF007F → #FF5E62 | #FFFFFF |
| `OAN_TA_LA_VAN` | 🌀 | Oằn tà là vằn | #FF00CC → #333399 | #FFFFFF |
| `KHA_NANG_CAO` | 🤔 | Khả Năng Cao | #757F9A → #D7DDE8 | #000000 |
| `O_QUA_KIEU` | 💅 | ơ quá kiêu | #FF9966 → #FF5E62 | #FFFFFF |
| `LANH_NHO_AI` | ❄️ | lạnh nhớ ai | #89F7FE → #66A6FF | #FFFFFF |
| `DUNG_NHANG_NHIT` | 🙅‍♂️ | Đừng nhăng nhít | #CB2D3E → #EF473A | #FFFFFF |
| `HOM_NAY_TOI_BUON` | 🥀 | hôm nay tôi buồn | #141E30 → #243B55 | #FFFFFF |
| `GAP_NHAU_CAI_NHI` | 🍻 | gặp nhau cái nhỉ | #F09819 → #EDDE5D | #FFFFFF |
| `ANK_IU_EIM` | 🥰 | ank iu eim | #F53844 → #42378F | #FFFFFF |
| `MONG_TON_HOA_SEN_THAY_CANH_NAY` | 🪷 | Mong tôn hoa sen thấy cảnh này | #FDB99B → #CF8BF3 | #FFFFFF |
| `DAM_NHAU_KHONG` | 🥊 | đấm nhau không | #FF416C → #FF4B2B | #FFFFFF |
| `SIEU_CAP_BA_KHI` | 🐉 | siêu cấp bá khí | #F857A6 → #FF5858 | #FFFFFF |
| `DU_AN_MA` | 👻 | dự án ma | #0F2027 → #203A43 | #FFFFFF |
| `DOC_SO_TAI_KHOAN` | 💳 | đọc số tài khoản | #00B4DB → #0083B0 | #FFFFFF |
| `AI_SO_THI_DI_VE` | 🚶‍♂️ | ai sợ thì đi về | #000000 → #E52D27 | #FFFFFF |
| `CON_CAI_NIT` | 🧶 | còn cái nịt | #3E5151 → #DECBA4 | #FFFFFF |
| `CANH_BAO_CO_HAT` | 🎤 | cảnh báo có hát | #DA22FF → #9733EE | #FFFFFF |
| `THAN_CHUA_MA_DON` | 😒 | Thân chưa mà dỡn | #16222A → #3A6073 | #FFFFFF |
| `AI_MUON` | 🤨 | Ai mượn? | #FF512F → #DD2476 | #FFFFFF |
| `HAY_RA_DE_QUA_A` | 🙄 | Hay ra dẻ quá à! | #4CA1AF → #C4E0E5 | #000000 |
| `GIAM_SUC_MANH_CON_TUONG_NAY` | 🎮 | Giảm sức mạnh con tướng này | #00C9FF → #92FE9D | #FFFFFF |
| `MAC_CO_QUA_HAI_OI` | 🫣 | Mắc cỡ quá hai ơi | #ED4264 → #FFEDBC | #FFFFFF |
| `MINH_LA_LOP` | 🛞 | Mình là lốp | #4B79A1 → #283E51 | #FFFFFF |
| `DEP_TRAI_CO_GI_SAI` | 😎 | Đẹp trai có gì sai | #F12711 → #F5AF19 | #FFFFFF |

#### 🎨 Decorative Presets (14)

| `NoteType.` | Icon | Chữ mặc định | Màu nền | Màu chữ |
| --- | --- | --- | --- | --- |
| `FEELING_CUTE` | 🌷 | Feeling Cute | #F8BBD0 → #E91E63 | #FFFFFFE5 |
| `CU` |  | Cu 🐎 | #FFD6A5 → #FFF1A8 → #FFC4D6 | #633B24 |
| `WEDDING_TIME` | 💍 | Wedding Time! | #FFE4E1 → #E73C7E | #FFFFFFE6 |
| `CAM_THAY_HANH_PHUC` | 🇻🇳 | Cảm thấy hạnh phúc | #EC407A → #F8BBD0 | #FFFFFFE6 |
| `COFFEE_TIME` | ☕ | Coffee Time! | #4E342E → #8D6E63 | #FFFFFFE6 |
| `SNAKE_VIBES` | 🐍 | Snake Vibes | #2E7D32 → #66BB6A | #FFFFFFE6 |
| `MIXUE_TIME` | 🍦 | Mixue Time! | #FFF9C4 → #F8BBD0 | #000000E6 |
| `LOCKET_TIME` | 📷 | Locket Time! | #ECEFF1 → #B3E5FC | #000000E6 |
| `CINEMA_TIME` | 🎬 | Cinema Time! | #1A237E → #455A64 | #FFFFFFE6 |
| `DATING_TIME` | 💕 | Dating Time! | #E91E63 → #F44336 | #FFFFFFE6 |
| `GRADUATION_DAY` | 🎓 | Happy Graduation Day! | #1A237E → #283593 | #FFFFFFE6 |
| `SHOPPING_TIME` | 🛍️ | Shopping Time! | #B3E5FC → #FFFFFF | #000000E6 |
| `DINNER_TIME` | 🍽️ | Dinner Time! | #FFCCBC → #FF8A80 | #FFFFFFE6 |
| `CHILLING_TIME` | 🌴 | Chilling Time! | #E1BEE7 → #F8BBD0 | #FFFFFFE6 |

#### 🌸 Độc lạ (19)

| `NoteType.` | Icon | Chữ mặc định | Màu nền | Màu chữ |
| --- | --- | --- | --- | --- |
| `XIN_VINH_BIET_CU` | 🕯️ | Xin vĩnh biệt cụ | #232526 → #414345 | #FFFFFFE6 |
| `CHAY_NGAY_DI` | 🏃💨 | Chạy ngay đi | #D31027 → #EA384D | #FFFFFFE6 |
| `CU_TU_TU_KHOAI_SE_NHU` | 🥔 | Cứ từ từ khoai sẽ nhừ | #56AB2F → #A8E063 | #000000E6 |
| `KIEM_TRA_NHAN_PHAM` | 🎲 | Kiểm tra nhân phẩm | #654EA3 → #EAAFC8 | #FFFFFFE6 |
| `DOC_SO_TAI_KHOAN_2` | 💳 | đọc số tài khoản | #1E90FF → #00D4FF | #FFFFFFE6 |
| `AI_SO_THI_DI_VE_2` | 🏃 | ai sợ thì đi về | #B71C1C → #FF5722 | #FFFFFFE6 |
| `CON_CAI_NIT_2` | 🧶 | còn cái nịt | #D7CCC8 → #8D6E63 | #FFFFFFE6 |
| `CANH_BAO_CO_HAT_2` | 🎤 | cảnh báo có hát | #9C27B0 → #E91E63 | #FFFFFFE6 |
| `THAN_CHUA_MA_DON_2` | 😔 | Thân chưa mà dỡn | #607D8B → #37474F | #FFFFFFE6 |
| `AI_MUON_2` | 🤔 | Ai mượn? | #E91E63 → #F44336 | #FFFFFFE6 |
| `HAY_RA_DE_QUA_A_2` | 🥺 | Hay ra dẻ quá à! | #FFF59D → #80DEEA | #000000E6 |
| `GIAM_SUC_MANH_CON_TUONG` | 🎮 | Giảm sức mạnh con tướng | #4CAF50 → #00BCD4 | #FFFFFFE6 |
| `MAC_CO_QUA_HAI_OI_2` | 😭 | Mắc cỡ quá hai ơi | #FFB74D → #F8BBD0 | #FFFFFFE6 |
| `MINH_LA_LOP_2` | 🛞 | Mình là lốp | #263238 → #455A64 | #FFFFFFE6 |
| `DEP_TRAI_CO_GI_SAI_2` | 😎 | Đẹp trai có gì sai | #FF5722 → #FFC107 | #000000E6 |
| `MONG_TON_HOA_SEN` | 🪷 | Mong tôn hoa sen thấy cảnh này | #D8B4E2 → #F8BBD0 | #FFFFFFE6 |
| `DAM_NHAU_KHONG_2` | 🥊 | đấm nhau không | #E53935 → #FF7043 | #FFFFFFE6 |
| `SIEU_CAP_BA_KHI_2` | 🐉 | siêu cấp bá khí | #EC407A → #F44336 | #FFFFFFE6 |
| `DU_AN_MA_2` | 👻 | dự án ma | #263238 → #455A64 | #FFFFFFE6 |

#### 🌸 Trend TikTok (18)

| `NoteType.` | Icon | Chữ mặc định | Màu nền | Màu chữ |
| --- | --- | --- | --- | --- |
| `HOI_CHIEU_TROI_MUA_2` | 🌧️ | Hồi chiều trời mưa... | #546E7A → #263238 | #FFFFFFE6 |
| `TUYET_DOI_KHONG_NGHE` | 🙉 | Tuyệt đối không nghe | #FF416C → #FF4B2B | #FFFFFFE6 |
| `FLEX_DEN_HOI_THO_CUOI` | 💎 | Flex đến hơi thở cuối | #F7971E → #FFD200 | #000000E6 |
| `OVERTHINKING_VAI_CHUONG` | 🤯 | Overthinking vai chưởng | #2C3E50 → #4CA1AF | #FFFFFFE6 |
| `KE_CHUYEN_NGHE_CHOI` | 🍿 | Kể chuyện nghe chơi | #8A2387 → #E94057 | #FFFFFFE6 |
| `XINH_DEP_TUYET_VOI` | 💅 | Xinh đẹp tuyệt vời | #FC5C7D → #6A82FB | #FFFFFFE6 |
| `TRAM_CAM_NHE` | 🫠 | Trầm cảm nhẹ | #1F1C2C → #928DAB | #FFFFFFE6 |
| `CHUA_DU_WOW` | ⭐ | Chưa đủ wow | #FF5349 → #EB0C00 | #FFFFFFE6 |
| `BOC_TRUNG_SIT_RIT` | 🎁 | Bóc trúng sít rịt | #9C27B0 → #7B1FA2 | #FFFFFFE6 |
| `HEN_LAM_MOI_XUI_DUOC_VAY_A` | 😅 | Hèn lắm mới xui được vậy á | #00BCD4 → #0097A7 | #FFFFFFE6 |
| `RA_DUONG_NE_MOI_ANH` | 👤 | Ra đường nể mỗi anh | #2196F3 → #1976D2 | #FFFFFFE6 |
| `CUNG_CUNG_DI` | 🚀 | Cũng cứng đi | #FFC107 → #FFA000 | #FFFFFFE6 |
| `TUYET_DOI_DIEN_ANH` | 📷 | Tuyệt đối điện ảnh | #455A64 → #263238 | #FFFFFFE6 |
| `DU_BA_KHI_CHUA` | ⚡ | Đủ bá khí chưa | #FF5722 → #E64A19 | #FFFFFFE6 |
| `UA_ALO_2` | ❓ | Ủa alo? | #9C27B0 → #7B1FA2 | #FFFFFFE6 |
| `CAI_GI_VAY_TROI` | ❗ | Cái gì vậy trời | #F44336 → #D32F2F | #FFFFFFE6 |
| `NAY_LA_HET_CUU` | ❌ | Này là hết cứu | #607D8B → #455A64 | #FFFFFFE6 |
| `QUA_LA_DIEN_ANH` | 📷 | Quá là điện ảnh | #26A69A → #00897B | #FFFFFFE6 |

#### 🌸 Meme vui nhộn (4)

| `NoteType.` | Icon | Chữ mặc định | Màu nền | Màu chữ |
| --- | --- | --- | --- | --- |
| `CUOI_XIU` | 😎 | Cười xỉu | #FFEB3B → #FF9800 | #000000E6 |
| `TOANG_THAT_ROI` | 🐉 | Toang thật rồi | #F44336 → #B71C1C | #FFFFFFE6 |
| `TOI_ROI_TOI_ROI` | ❗ | Tới rồi tới rồi | #673AB7 → #512DA8 | #FFFFFFE6 |
| `KHONG_THE_TIN_NOI` | ❓ | Không thể tin nổi | #00BCD4 → #0097A7 | #FFFFFFE6 |

#### 🌸 Đời sống (4)

| `NoteType.` | Icon | Chữ mặc định | Màu nền | Màu chữ |
| --- | --- | --- | --- | --- |
| `NGAY_MOI_VUI_VE` | ☀️ | Ngày mới vui vẻ | #4CAF50 → #2E7D32 | #FFFFFFE6 |
| `NGU_NGON` | 🌙 | Ngủ ngon | #3F51B5 → #1A237E | #FFFFFFE6 |
| `AN_COM_CHUA` | 🍽️ | Ăn cơm chưa? | #FF9800 → #F57C00 | #FFFFFFE6 |
| `DI_CHOI_KHONG` | ✈️ | Đi chơi không? | #E91E63 → #C2185B | #FFFFFFE6 |

#### 🌸 Gen Z Slay (4)

| `NoteType.` | Icon | Chữ mặc định | Màu nền | Màu chữ |
| --- | --- | --- | --- | --- |
| `TINH_HOA_HOI_TU` | ✨ | Tinh hoa hội tụ | #FFD700 → #FF8C00 | #000000E6 |
| `PHU_TINH_KHONG_PHU_BAN` | 🕶️ | Phụ tình không phụ bản | #8E2DE2 → #4A00E0 | #FFFFFFE6 |
| `NGOAN_XINH_YEU` | 🌸 | Ngoan xinh yêu của ai? | #FFAFBD → #FFC3A0 | #000000E6 |
| `NHIN_LA_BIET_UY_TIN` | 👌 | Nhìn là biết uy tín | #2980B9 → #2C3E50 | #FFFFFFE6 |

#### 🌸 Bất ổn & Khó đỡ (4)

| `NoteType.` | Icon | Chữ mặc định | Màu nền | Màu chữ |
| --- | --- | --- | --- | --- |
| `LUON_VUI_TUOI` | 🤡 | Luôn vui tươi | #00F2FE → #4FACFE | #FFFFFFE6 |
| `BAT_ON_THAT_SU` | 🫠 | Bất ổn thật sự | #636363 → #A2AB58 | #FFFFFFE6 |
| `KHONG_CAM_XUC` | 🗿 | Không cảm xúc | #434343 → #000000 | #FFFFFFE6 |
| `PHU_HUYNH_DUNG_XEM` | 🙈 | Phụ huynh đừng xem | #FF0844 → #FFB199 | #FFFFFFE6 |

#### 🌸 Check VAR & Hóng hớt (4)

| `NoteType.` | Icon | Chữ mặc định | Màu nền | Màu chữ |
| --- | --- | --- | --- | --- |
| `CHECK_VAR` | 📺 | Check VAR liền | #11998E → #38EF7D | #FFFFFFE6 |
| `QUA_NHIEU_SU_DE_THUONG` | 🎀 | Quá nhiều sự dễ thương | #F38181 → #FCE38A | #000000E6 |
| `MAC_BAY_TINH_YEU` | 💘 | Mắc bẫy tình yêu | #EE9CA7 → #FFDDE1 | #000000E6 |
| `SONG_GIO_PHU_DOI_TRAI` | 🌪️ | Sóng gió phủ đời trai | #3A1C71 → #D76D77 | #FFFFFFE6 |

#### 🌸 Góc Deadline & Đi Làm (3)

| `NoteType.` | Icon | Chữ mặc định | Màu nền | Màu chữ |
| --- | --- | --- | --- | --- |
| `DEADLINE_RUOT` | 🔥 | Deadline dí tụt quần | #ED213A → #93291E | #FFFFFFE6 |
| `TIEN_DAU_MA_TIEU` | 💸 | Tiền đâu mà tiêu | #11998E → #38EF7D | #FFFFFFE6 |
| `NGHIEN_CUU_KHOA_HOC` | ☕ | Cần nạp cafein gấp | #0F2027 → #2C5364 | #FFFFFFE6 |
