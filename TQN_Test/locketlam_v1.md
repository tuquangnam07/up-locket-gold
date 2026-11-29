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
