# up-locket-gold

**Tài liệu repository — phiên bản 1.0.0**

`up-locket-gold` là website tĩnh tiếng Việt cho các luồng giới thiệu dịch vụ, cửa hàng, kích hoạt mã, quản trị/đại lý và tiện ích Locket. Frontend viết bằng HTML, CSS và JavaScript thuần; dữ liệu tài khoản/mã dùng Firebase Authentication và Cloud Firestore; các API và tích hợp thanh toán được tách thành Cloudflare Workers, trong đó Worker cửa hàng dùng Cloudflare D1.

> **Phạm vi phiên bản:** repository không khai báo `package.json`, cấu hình release hoặc manifest phiên bản ở cấp root. `1.0.0` là phiên bản tài liệu được yêu cầu, không khẳng định mọi Worker hay thư viện tham khảo bên trong cùng một phiên bản.

## Mục lục

- [✨ Tính năng](#-tính-năng)
- [🏗 Kiến trúc hệ thống](#-kiến-trúc-hệ-thống-architecture--tech-stack)
- [📁 Cấu trúc thư mục](#-cấu-trúc-thư-mục-project-structure)
- [🚀 Cài đặt và phát triển](#-cài-đặt-và-phát-triển-setup--local-development)
- [🌐 Triển khai](#-triển-khai-deployment)
- [📌 Chi tiết chức năng và luồng xử lý](#-chi-tiết-chức-năng-và-luồng-xử-lý)
- [🔌 API routes](#-api-routes)
- [🛡 Bảo mật và hiệu năng](#-bảo-mật-và-hiệu-năng-security--performance)
- [🧪 Kiểm thử và trạng thái dự án](#-kiểm-thử-và-trạng-thái-dự-án)
- [📄 Giấy phép](#-giấy-phép)

## ✨ Tính năng

### Website chính

| Trang | Chức năng theo mã nguồn |
|---|---|
| `/` | Landing page, điều hướng tới cửa hàng, kích hoạt, tiện ích và khu vực đại lý |
| `/kich-hoat/` | Tra cứu profile theo username, nhập và xác thực mã, đánh dấu mã đã dùng, tải profile cấu hình |
| `/cua-hang/` | Chọn gói, tạo mã đơn, hiển thị hướng dẫn chuyển khoản, polling trạng thái, khôi phục đơn đã thanh toán và nhận sản phẩm |
| `/login/` | Đăng nhập Firebase Authentication, kiểm tra hồ sơ Firestore và điều hướng theo vai trò |
| `/admin/` | Quản lý mã, tài khoản admin/đại lý, trạng thái, hạn mức, nhật ký; tìm kiếm, phân trang và xuất CSV |
| `/agency/` | Xem hạn mức và mã của đại lý; tạo/xóa mã trong phạm vi được cấp, sao chép hoặc xuất danh sách |
| `/tool/` | Danh mục tiện ích |
| `/tool/check_info_locket/` | Tra cứu profile công khai qua Worker; hỗ trợ thao tác tra cứu và xuất kết quả trong giao diện |
| `/tool/text_styler/` | Chuyển văn bản sang các kiểu ký tự để sao chép |
| `/tool/locketweb/` | Giao diện viewer riêng: đăng nhập, profile, feed/moments, bạn bè, nhóm và dữ liệu API; phụ thuộc Worker riêng |
| `/tool/scan-acc-locket-nu/` | Tiện ích thử nghiệm tự tạo username ứng viên và tra cứu profile; không phải chức năng xác minh danh tính |
| `/tool/zLocketForge-Web/` | Các giao diện thử nghiệm liên quan tới token và đăng ký tài khoản; không thuộc luồng website cửa hàng/kích hoạt |
| `/admin/input-accounts-locket/` | Trang nhập/lưu dữ liệu vào collection riêng `accounts-locket`; Rules hiện giới hạn đọc/tạo/xóa cho admin và chặn cập nhật |
| `/404.html` | Trang lỗi không tìm thấy và liên kết điều hướng nhanh |

### Thành phần backend

- Cloud Firestore lưu hồ sơ người dùng, mã và log quản trị theo `firestore.rules`.
- Cloudflare Worker tra cứu profile lấy dữ liệu từ trang profile công khai.
- Worker cửa hàng nhận webhook SePay, ghi giao dịch và trạng thái đơn vào D1, sau đó xử lý cấp mã hoặc tạo tài khoản đại lý.
- Một Worker thanh toán riêng khác cũng có route webhook/check-payment; không giả định nó đồng bộ với Worker cửa hàng.
- Worker viewer là backend riêng, gọi Firebase Identity Toolkit và API Locket; đây là tích hợp không chính thức.
- Các Worker token/đăng ký trong repository là mã thử nghiệm riêng. Không xem chúng là dịch vụ được bảo đảm, không triển khai công khai nếu chưa có rà soát bảo mật, căn cứ quyền sử dụng và cơ chế kiểm soát truy cập.

## 🏗 Kiến trúc hệ thống (Architecture & Tech Stack)

### Frontend

- HTML tĩnh, CSS nhúng trong từng trang và JavaScript phía trình duyệt.
- Một số trang nạp Firebase Web SDK qua CDN; không có framework SPA, bundler hay bước build frontend ở root.
- Điều hướng dựa trên đường dẫn thư mục (`/admin/`, `/agency/`, `/tool/...`), do đó static hosting cần giữ nguyên cấu trúc thư mục.
- Frontend gọi Firebase trực tiếp cho Auth/Firestore ở các trang quản trị, đại lý và kích hoạt; gọi Cloudflare Workers cho tra cứu, cửa hàng và viewer.
- Một vài tiện ích sử dụng `localStorage` cho trạng thái giao diện/đơn đang chờ. Không coi trình duyệt là nơi lưu trữ an toàn cho thông tin xác thực.

### Backend / Serverless

- Mỗi thư mục con trong `workers/` là một Worker độc lập; không có router hoặc cấu hình deploy dùng chung ở root.
- Cloudflare Pages phù hợp để phục vụ website tĩnh; repository hiện không chứa `wrangler.toml`, `wrangler.jsonc`, cấu hình Pages hoặc workflow deploy.
- Worker cửa hàng sử dụng binding D1 tên `DB`. Worker viewer và Worker cửa hàng gọi dịch vụ Firebase/Locket từ server-side.
- CORS được định nghĩa riêng trong từng Worker. Một số Worker cho phép `*` khi không có cấu hình origin; không mặc định điều này phù hợp cho production.

### Database và xác thực

**Firebase Authentication / Cloud Firestore**

- Frontend đăng nhập bằng Firebase Authentication.
- Hồ sơ tương ứng trong collection `users` xác định `role`, `status` và quota.
- `firestore.rules` giới hạn thao tác `users`, `codes`, `logs`, `accounts-locket` và từ chối các collection chưa khai báo theo mặc định.
- Worker cửa hàng dùng service-account credential phía server để thao tác Firebase Auth/Firestore trong luồng giao hàng.

**Cloudflare D1**

- Worker cửa hàng dùng các bảng `transactions` và `orders`.
- Webhook lưu giao dịch; `sepay_id` được dùng để tránh ghi lặp; trạng thái đơn được dùng để tránh giao một đơn nhiều lần.
- Cấu trúc bảng được mô tả trong comment đầu `workers/workers-uplocketgold-cuahang/index.js`; không có migration hoặc schema file riêng trong repository.

### Sơ đồ luồng

```text
Trình duyệt
  ├─ Static hosting / Cloudflare Pages
  ├─ Firebase Authentication ── Firestore (users, codes, logs)
  └─ Cloudflare Workers
       ├─ Profile Worker ── trang profile Locket công khai
       ├─ Store Worker ── D1 (transactions, orders)
       │                    ├─ Firebase Auth / Firestore khi giao hàng
       │                    └─ webhook thanh toán SePay
       └─ Viewer Worker ── Firebase Identity Toolkit / API Locket
```

Mô tả luồng quan trọng:

1. Người dùng vào website tĩnh; trang được tải độc lập, không có server ứng dụng ở root.
2. Khi tra cứu username, trình duyệt gọi Profile Worker; Worker tải HTML profile công khai, trích xuất các trường khả dụng rồi trả JSON.
3. Khi kích hoạt, trình duyệt đọc mã theo ID và dùng transaction Firestore để chuyển mã từ chưa dùng sang đã dùng, gắn thông tin sử dụng rồi tải profile cấu hình được tạo ở client.
4. Khi mua hàng, trình duyệt tạo đơn và kiểm tra trạng thái định kỳ. SePay gọi webhook Worker; Worker xác minh webhook, ghi transaction vào D1; polling Worker so khớp mã đơn và số tiền để giao mã hoặc cho phép thiết lập tài khoản đại lý.
5. Đăng nhập admin/đại lý dựa trên Firebase Auth; các thao tác dữ liệu sau đó chịu sự kiểm soát của Firestore Rules, không chỉ bởi giao diện.
6. Các tool viewer/token/account trong những thư mục thử nghiệm là nhánh riêng, không phải dependency bắt buộc của các luồng trên.

## 📁 Cấu trúc thư mục (Project Structure)

```text
up-locket-gold/
├── 404.html
├── index.html
├── firestore.rules
├── LICENSE
├── README.md
├── .gitignore
├── .vscode/
│   └── settings.json
├── admin/
│   ├── index.html
│   └── input-accounts-locket/
│       └── index.html
├── agency/
│   └── index.html
├── cua-hang/
│   └── index.html
├── kich-hoat/
│   └── index.html
├── login/
│   └── index.html
├── tool/
│   ├── index.html
│   ├── check_info_locket/index.html
│   ├── locketweb/index.html
│   ├── scan-acc-locket-nu/index.html
│   ├── text_styler/index.html
│   └── zLocketForge-Web/
│       ├── get_token_appcheck/index.html
│       └── reg_account_locket/index.html
├── workers/
│   ├── api-workers-uplocketgold-autoregtoken/index.js
│   ├── get-info-locket/index.js
│   ├── tuquangnam-test/index.js
│   ├── webhooks-locketgold/index.js
│   ├── workers-uplocketgold-cuahang/index.js
│   ├── workers-uplocketgold-locketweb/index.js
│   └── zlocketforge-regaccountslocket/
│       └── reg_account_locket_v1.0.0.js
├── mobileconfig/
│   ├── File_Goc/
│   ├── TQN/
│   └── up-locket-gold/
├── Tool_Python/
│   └── zLocketForge/
│       ├── Add_FR/locket_send_fr.py
│       ├── Data/
│       ├── Quan_Ly_Accounts_Locket/
│       │   ├── manage.py
│       │   └── tool_login_locket.py
│       ├── Reg_Accounts_Locket/
│       │   ├── reg_account_locket.py
│       │   └── reg_account_locket_v1.1.py
│       └── Set_Name+username_locket/
│           └── tool_provision_locket_v1.0.py
├── API_Tham_Khao/
│   ├── api.txt
│   ├── api_reg.txt
│   ├── api_get_token_appcheck.txt
│   ├── locketlam-main/
│   │   ├── client.py, device.py, session.py, user.py
│   │   ├── moments.py, friends.py, chat.py, exceptions.py
│   │   ├── 01_login_and_session.py ... 07_chat_and_reactions.py
│   │   ├── interactive_demo.py
│   │   ├── test_client.py, test_video_upload.py
│   │   ├── caption_presets.json, pyproject.toml, setup.py, LICENSE
│   │   └── README*.md, FEATURES*.md, INTEGRATION*.md
│   ├── locketlam-shadowrocket/
│   │   ├── index.html, README.md, conf.html, module.html
│   │   ├── assets/ (banner và ảnh hướng dẫn)
│   │   └── locketlam/
│   │       ├── locketlam.conf, locketlam.sgmodule, locketlam.mobileconfig
│   │       ├── locketlam.js, locket_profile.js, locket_remote.js
│   │       ├── deleteHeader.js, index.html, README.md
│   │       └── assets/
│   ├── zLocket-Tool-Pro-main/
│   │   ├── zLocket-Tool.py
│   │   ├── requirements.txt, start.bat
│   │   ├── README.md, huong-dan.txt
│   └── *_tai_lieu_day_du.md
├── Deloy_Local/
│   └── index.html
└── y_tuong.txt
```

### Giải thích các thư mục/file

| Đường dẫn | Vai trò / lưu ý |
|---|---|
| `index.html`, `404.html` | Trang chủ và trang lỗi static |
| `admin/`, `agency/`, `login/` | Giao diện quản trị, đại lý và xác thực |
| `admin/input-accounts-locket/` | Công cụ nhập dữ liệu vào collection riêng; Rules chỉ cho admin đọc/tạo/xóa, không cho cập nhật |
| `kich-hoat/`, `cua-hang/` | Luồng kích hoạt và thanh toán/giao hàng |
| `tool/` | Tiện ích web; một số trang dùng Worker riêng hoặc là thử nghiệm |
| `firestore.rules` | Security Rules hiện hành cho Firestore |
| `workers/get-info-locket/` | Worker tra cứu profile công khai |
| `workers/workers-uplocketgold-cuahang/` | Worker tích hợp webhook, D1 và giao hàng cửa hàng |
| `workers/webhooks-locketgold/` | Worker webhook/check-payment độc lập, phiên bản riêng |
| `workers/workers-uplocketgold-locketweb/` | Backend viewer gọi Firebase/Locket |
| `workers/api-workers-uplocketgold-autoregtoken/` | Worker tiện ích token thử nghiệm; có dữ liệu nhạy cảm trong source hiện tại |
| `workers/tuquangnam-test/`, `workers/zlocketforge-regaccountslocket/` | Worker thử nghiệm/đăng ký; không phải backend nền tảng chính |
| `Tool_Python/zLocketForge/Add_FR/` | Script tương tác với lời mời kết bạn; không dùng để gửi hàng loạt tới người khác |
| `Tool_Python/zLocketForge/Quan_Ly_Accounts_Locket/` | Script kiểm tra/hiển thị và quản lý danh sách tài khoản |
| `Tool_Python/zLocketForge/Reg_Accounts_Locket/` | Các phiên bản script đăng ký tài khoản; không phải tooling chính thức của website |
| `Tool_Python/zLocketForge/Set_Name+username_locket/` | Script provision/cập nhật tên và username |
| `API_Tham_Khao/locketlam-main/` | Python client không chính thức gồm client/session/device/user/moments/friends/chat, ví dụ, docs, package metadata và hai test |
| `API_Tham_Khao/zLocket-Tool-Pro-main/` | Bản lưu trữ công cụ Python bên thứ ba và hướng dẫn riêng |
| `API_Tham_Khao/locketlam-shadowrocket/` | Bộ cấu hình/script Shadowrocket và ảnh hướng dẫn; một số chức năng can thiệp lưu lượng HTTPS |
| `mobileconfig/` | Các profile cài đặt iOS; phải kiểm tra toàn bộ payload, chứng thư, DNS/proxy và nguồn tải trước khi phân phối |
| `Deloy_Local/index.html` | File placeholder rỗng trong snapshot hiện tại |
| `y_tuong.txt` | Ghi chú ý tưởng, không phải cấu hình build |

Các thư mục Python và `API_Tham_Khao/` không được cài đặt hoặc build cùng website chính. Một số thư mục chứa ảnh, file cấu hình, bản export/capture hoặc dữ liệu chạy; cây trên lược bỏ những file dữ liệu, credential và asset nhị phân, không đồng nghĩa chúng không tồn tại trong workspace.

## 🚀 Cài đặt và phát triển (Setup & Local Development)

### Tiền đề

| Công cụ | Bắt buộc? | Mục đích |
|---|---:|---|
| Trình duyệt hiện đại | Có | Chạy giao diện |
| Python 3 | Chỉ cho cách chạy local dưới đây | Máy chủ static đơn giản |
| Node.js / npm | Không cho frontend root | Chỉ cần nếu tự cài Wrangler hoặc làm việc với một tool riêng |
| Wrangler CLI | Không có sẵn/cấu hình sẵn trong repository | Phát triển và triển khai từng Worker |
| Firebase CLI | Tùy chọn | Có thể dùng nếu tự thiết lập cấu hình triển khai Rules |
| Python dependencies | Chỉ cho package/script tương ứng | Mỗi dự án tham khảo có dependency riêng |

Repository root **không có** `package.json`, lockfile npm, `firebase.json`, `.firebaserc`, `wrangler.toml`, `wrangler.jsonc`, `requirements.txt` hay script build/test frontend. Vì vậy không có lệnh `npm install`, `npm run dev` hoặc một lệnh deploy chung có thể chạy ngay cho toàn bộ dự án.

### Chạy website tĩnh

```bash
git clone <URL_REPOSITORY>
cd up-locket-gold
python3 -m http.server 8000
```

Mở [http://localhost:8000](http://localhost:8000). Dừng máy chủ bằng `Ctrl+C`.

Máy chủ này chỉ phục vụ file. Nó không giả lập Firebase, D1, webhook hoặc Workers. Các trang có thể vẫn gửi request tới URL Worker đang gắn trong HTML; dùng dữ liệu thử nghiệm và chỉ kết nối tới dịch vụ do bạn quản lý.

### Chạy riêng một Worker

Mỗi Worker cần được mở từ đúng thư mục và có bindings/biến phù hợp. Mẫu tổng quát với Wrangler (cần tự cài và đăng nhập Wrangler):

```bash
cd workers/get-info-locket
npx wrangler dev index.js
```

Lệnh trên chỉ minh họa Worker không cần D1/service-account để khởi động cơ bản. Các Worker khác cần cấu hình D1 binding và secrets trước khi kiểm tra; không có file Wrangler mẫu trong repository. Không chép credentials vào command line, log hoặc git. Nếu dùng file secrets cục bộ, phải bảo đảm file đó bị loại khỏi Git; `.gitignore` hiện tại không cấu hình rõ cho `.dev.vars`.

### Cấu hình theo dịch vụ

**Firebase**

1. Tạo Firebase project mà bạn được quyền quản lý.
2. Bật Authentication provider mà trang đăng nhập dùng; cập nhật cấu hình Web Firebase trong các trang HTML liên quan.
3. Tạo các hồ sơ `users` phù hợp với cấu trúc mà trang login/admin/agency mong đợi.
4. Rà soát và triển khai `firestore.rules`. Cấu hình project/CLI không có sẵn; có thể dùng Firebase Console hoặc tự bổ sung cấu hình Firebase CLI.
5. Dùng Firebase Emulator/production project tách biệt nếu cần thử nghiệm. Không dùng dữ liệu thật trong emulator fixture.

**Cloudflare D1 và Worker cửa hàng**

Worker cửa hàng cần binding D1 tên `DB` cùng các bảng `transactions` và `orders`. Comment đầu file Worker mô tả schema SQL dự kiến; repository không có migration tự chạy. Tạo bảng trên database thử nghiệm trước, sau đó xác nhận tên binding trong cấu hình Cloudflare.

Các **tên biến** được Worker cửa hàng đọc:

| Tên | Dùng cho | Phân loại |
|---|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | Worker xác thực với Firebase Auth/Firestore để xử lý giao hàng | Secret |
| `ORDER_SECRET` | HMAC/logic bảo vệ thao tác xử lý đơn | Secret |
| `SEPAY_WEBHOOK_SECRET` | Xác minh chữ ký HMAC webhook nếu được cấu hình | Secret |
| `SEPAY_API_KEY` | Xác minh header webhook theo cơ chế API key nếu được cấu hình | Secret |
| `ALLOWED_ORIGIN` | Giới hạn CORS cho API cửa hàng; nếu bỏ trống, code mặc định `*` | Cấu hình không bí mật |

Worker `workers/webhooks-locketgold/` riêng đọc `DB` và `SEPAY_WEBHOOK_SECRET`. Trong mã hiện tại, xác minh HMAC chỉ chạy khi biến secret có giá trị; không triển khai Worker legacy khi chưa xác nhận cơ chế xác thực bắt buộc.

**Worker viewer**

`workers/workers-uplocketgold-locketweb/index.js` đọc `FIREBASE_API_KEY`, `FIREBASE_APP_ID`, `LOCKET_PATH_PREFIX` và `ALLOWED_ORIGIN`. `FIREBASE_API_KEY`/`FIREBASE_APP_ID` là cấu hình nhận diện project/app, nhưng vẫn cần hạn chế theo domain/API và không thay thế Auth/Rules. `ALLOWED_ORIGIN` nếu bỏ trống dùng wildcard theo code.

Không đưa giá trị thật của bất kỳ secret nào vào README, frontend, repository hoặc issue công khai. Tạo/đổi secrets bằng Cloudflare secret manager sau khi thu hồi những giá trị đã từng xuất hiện trong source, file local, log hoặc lịch sử Git.

## 🌐 Triển khai (Deployment)

### Website static / Cloudflare Pages

1. Trước khi kết nối repository, dọn dữ liệu tài khoản, secrets, private key, HAR/capture và profile chưa được rà soát; xem [Bảo mật và hiệu năng](#-bảo-mật-và-hiệu-năng-security--performance).
2. Tạo Pages project trỏ tới repository.
3. Dùng root repository làm thư mục publish; để build command trống vì website root là HTML/CSS/JS thuần.
4. Cấu hình domain/custom domain và HTTPS trên Pages.
5. Kiểm tra đường dẫn thư mục và page 404 sau khi deploy; đường dẫn tương đối/tuyệt đối trong các trang hiện phụ thuộc cấu trúc site.
6. Cập nhật các Firebase config và Worker URL trong HTML để chúng trỏ tới project/môi trường đúng.
7. Kiểm tra CORS, Firestore Rules, callback/điều hướng đăng nhập, thanh toán sandbox và tải profile trên thiết bị thử nghiệm.

Repository không chứa cấu hình DNS hoặc Cloudflare Pages-as-code; bước domain/DNS phải được làm ở dashboard DNS/Cloudflare của chủ sở hữu domain.

### Cloudflare Workers

- Triển khai từng thư mục Worker độc lập; không có một entrypoint tổng hợp.
- Cấu hình biến, secrets, D1 binding/database và allowed origins theo Worker.
- Worker store và webhook phải cùng trỏ tới đúng D1/database. Khai báo webhook SePay trỏ vào Worker được chọn và thử HMAC/API-key bằng cấu hình sandbox.
- Đồng bộ Worker URL trong frontend với môi trường triển khai; không ghép website production với Worker thử nghiệm.
- Các Worker test, viewer và token/account không phải phụ thuộc mặc định của Pages. Không triển khai chúng public chỉ vì có file trong repository.

### Firebase

- Deploy `firestore.rules` vào đúng Firebase project sau khi review các collection/role và thử cả request hợp lệ lẫn bị từ chối.
- Hiện không có `firebase.json`/`.firebaserc`; nếu dùng Firebase CLI, tự khởi tạo cấu hình hoặc triển khai Rules qua Console.
- Không sao chép service account key vào Pages/HTML. Secret phía server đặt trong Cloudflare; Firebase Web config ở client phải được giới hạn phù hợp, và Firestore Rules vẫn là lớp kiểm soát truy cập.

## 📌 Chi tiết chức năng và luồng xử lý

### Kích hoạt mã

1. Trang kích hoạt chuẩn hóa/kiểm tra username và gọi Profile Worker để tạo preview.
2. Người dùng nhập mã và tên tài khoản.
3. Client đọc document `codes/{code}`; Rules cho phép `get` mã theo ID nhưng không cho khách liệt kê toàn bộ mã.
4. Transaction chuyển `status` từ `unused` sang `used`, kèm username, thời điểm và thông tin tải profile.
5. Client sinh UUID và nội dung profile cấu hình, sau đó tải file xuống.

Thao tác xác thực/tiêu thụ mã phụ thuộc Firestore transaction và Security Rules; không có API riêng trên server cho luồng này trong repository. Kiểm tra nội dung profile trước khi cài, vì profile cài trên iOS có thể thay đổi cấu hình mạng/DNS/chứng thư.

### Cửa hàng và giao hàng

- UI và Worker định nghĩa bảng giá/loại sản phẩm ở hai nơi; khi đổi giá phải cập nhật và kiểm tra cả hai.
- Trang tạo mã đơn, hiển thị QR/thông tin chuyển khoản, thăm dò trạng thái khoảng mỗi 5 giây và hết hạn đơn đang chờ sau khoảng 10 phút.
- Cửa hàng giữ trạng thái đơn chờ/đã thanh toán trong `localStorage` để hỗ trợ tiếp tục sau reload; code có luồng khôi phục thanh toán đã ghi nhận trong khoảng thời gian dài hơn.
- SePay webhook chỉ nhận giao dịch vào phù hợp; Worker xác thực webhook, lưu giao dịch vào D1 và chống trùng theo ID giao dịch.
- `/check-payment` đối chiếu mã đơn, số tiền, loại và số lượng đã được Worker xác nhận; có thể giao mã kích hoạt hoặc yêu cầu thiết lập tài khoản đại lý.
- `/setup-agency` kiểm tra đơn đã trả tiền, khóa xử lý đơn đang chạy để giảm giao hàng trùng, rồi tạo tài khoản Auth/hồ sơ Firestore. Trường hợp lỗi có xử lý hoàn tác/xóa trạng thái đang xử lý ở một số nhánh.

Không dùng trạng thái giao diện hay tham số do trình duyệt gửi làm bằng chứng thanh toán; nguồn xác nhận là giao dịch đã được webhook xác thực và lưu trong D1.

### Admin và đại lý

- Login xác thực Firebase, đọc `users/{uid}`, kiểm tra `status` và `role`, sau đó chuyển tới `/admin/` hoặc `/agency/`.
- Admin quản lý codes/users/logs, phân trang, tìm kiếm, lọc và xuất CSV; các hành động quan trọng ghi log trong batch/transaction theo code giao diện.
- Agency truy vấn mã theo `createdByUid`, tạo mã và tăng `usedQuota` cùng transaction.
- Rules đặt giới hạn vai trò ở server: Agency chỉ được tăng quota của chính mình đúng một đơn vị và không vượt `maxQuota`; admin có quyền quản lý theo rule.
- Khóa hồ sơ làm người dùng không còn thỏa `isActive()` trong Rules. Xóa hồ sơ Firestore không đồng nghĩa xóa tài khoản Firebase Authentication.

### Tra cứu profile

Profile Worker chuẩn hóa username, kiểm tra định dạng, tải trang profile công khai với timeout, rồi tìm các dấu hiệu như tên, avatar, UID hoặc invite slug. Kết quả phụ thuộc định dạng HTML bên thứ ba và có thể thay đổi bất kỳ lúc nào.

Trang `/tool/scan-acc-locket-nu/` tự sinh nhiều username ứng viên để tra cứu. Đây là hoạt động tự động truy vấn profile; không dùng để lập hồ sơ hàng loạt, thu thập dữ liệu cá nhân hoặc làm phiền người dùng. Hãy giới hạn tần suất và chỉ truy cập dữ liệu có căn cứ hợp pháp.

### Locket Viewer và các tool thử nghiệm

- Viewer frontend giữ ID/refresh token trong `localStorage`, gọi Worker riêng để login/refresh/profile/feed/friends/upload và các thao tác khác.
- Worker viewer proxy một số lời gọi tới API Locket; route `/api/call` nhận tên endpoint từ client nên cần được giới hạn/allowlist trước production.
- Trang nhập account ghi collection `accounts-locket`, nhưng collection này không được mở trong `firestore.rules`; thao tác sẽ bị từ chối nếu dùng rules hiện tại.
- Nhóm zLocketForge có giao diện/backend thử nghiệm lấy token, đăng ký/provision và các script Python quản lý tài khoản. Chúng không phải chức năng website cốt lõi, chưa có cấu hình cấp root và không được tài liệu này cung cấp hướng dẫn vận hành.
- `API_Tham_Khao/` chứa mã/tài liệu không chính thức, bao gồm client Python cho profile/moments/friends/chat và cấu hình Shadowrocket. Coi là mã bên thứ ba chưa xác minh, không phải API chính thức hay dependency của website.

## 🔌 API routes

Các routes dưới đây được trích từ mã Worker hiện có. Base URL cụ thể được cấu hình trong frontend/dashboard; các URL đang có trong source là môi trường triển khai, không phải endpoint dùng chung cho fork.

### Profile Worker — `workers/get-info-locket/index.js`

| Method | Path | Mục đích |
|---|---|---|
| `GET` | `/` | Health/status |
| `GET` | `/health` | Health/status |
| `GET` | `/api/user?username=...` | Tra cứu profile công khai, trả trạng thái và các trường profile trích xuất |
| `OPTIONS` | Các route được gọi từ browser | CORS preflight |

### Store Worker — `workers/workers-uplocketgold-cuahang/index.js`

| Method | Path | Mục đích |
|---|---|---|
| `GET` | `/` | Health/status |
| `POST` | `/` | SePay webhook; yêu cầu cấu hình ít nhất một cơ chế xác thực webhook |
| `GET` | `/check-payment` | Kiểm tra trạng thái thanh toán/đơn; nhận tham số mã, số tiền, loại và số lượng; Worker đối chiếu D1 |
| `POST` | `/setup-agency` | Hoàn tất bước thiết lập tài khoản đại lý cho đơn đã thanh toán |
| `OPTIONS` | `/check-payment`, `/setup-agency` | CORS preflight |

### Worker webhook riêng — `workers/webhooks-locketgold/index.js`

| Method | Path | Mục đích |
|---|---|---|
| `POST` | `/` | Nhận webhook, ghi `transactions` vào D1 |
| `GET` | `/check-payment` | Kiểm tra giao dịch theo mã và số tiền |
| `OPTIONS` | Các route browser | CORS preflight |

Đây là Worker khác với Store Worker: nó không thực hiện toàn bộ quy trình `/setup-agency`/giao hàng. Xác minh cấu hình HMAC trước khi sử dụng.

### Viewer Worker — `workers/workers-uplocketgold-locketweb/index.js`

| Method | Path | Mục đích |
|---|---|---|
| `POST` | `/api/login` | Đăng nhập Firebase Identity Toolkit |
| `POST` | `/api/refresh` | Đổi refresh token lấy ID token |
| `GET` | `/api/profile` | Lấy profile với bearer token |
| `GET` | `/api/feed` | Lấy feed moments |
| `GET` | `/api/friends` | Lấy trạng thái bạn bè/nhóm |
| `POST` | `/api/upload` | Tải ảnh theo luồng Firebase Storage |
| `POST` | `/api/customize-icon` | Chuyển tiếp thao tác tùy chỉnh icon |
| `POST` | `/api/call` | Proxy lời gọi API; rủi ro cao nếu không giới hạn endpoint |
| `GET` | `/`, `/api/health` | Health/status và thông tin cấu hình không bí mật |
| `OPTIONS` | Các route browser | CORS preflight |

### Workers thử nghiệm

Repository còn các Worker dành cho tiện ích token và đăng ký/provision tài khoản. Chúng giao tiếp với hệ thống bên thứ ba và có logic cấp token/tạo tài khoản. Vì đây không phải API sản phẩm an toàn đã được rà soát, README không công bố hướng dẫn request, payload hoặc quy trình tự động hóa các route này. Trước khi sử dụng, cần quyền rõ ràng, review bảo mật, xác thực, giới hạn tốc độ, giám sát và xác minh điều khoản dịch vụ.

## 🛡 Bảo mật và hiệu năng (Security & Performance)

### Cảnh báo credential và dữ liệu

Trong workspace hiện có các file local/export chứa thông tin xác thực hoặc tài liệu nhạy cảm, gồm dữ liệu tài khoản/token, file môi trường dịch vụ, khóa service account, khóa/chứng thư và bản capture lưu lượng. Một số file bị Git ignore nhưng vẫn hiện diện cục bộ; ignore **không** xóa file, không thu hồi secret và không bảo vệ dữ liệu khỏi bị chia sẻ thủ công. README không lặp lại giá trị nào trong số đó.

**Trước khi public/fork/deploy:**

1. Thu hồi và tạo lại credential/token/chứng thư có thể đã bị commit, đưa vào file local hoặc chia sẻ; gồm cả credential từng nằm trong lịch sử Git.
2. Loại dữ liệu tài khoản, token, `.env`, service-account JSON, private key, HAR/capture chứa request nhạy cảm khỏi repo và bản phân phối.
3. Rà soát Git history và bản clone/backup đã chia sẻ; xóa file ở commit mới không xóa dữ liệu khỏi lịch sử.
4. Cập nhật `.gitignore` cho secret, credential, dump, log, capture và file cấu hình cục bộ; kiểm tra cả file đã tracked lẫn ignored.
5. Chuyển secrets sang Cloudflare/Firebase secret manager phù hợp; không đưa secrets vào HTML, README, test fixture hay command-line history.
6. Kiểm tra certificate/profile iOS và URL bên trong trước khi cài. Không cài chứng thư gốc hoặc cấu hình DNS/proxy không rõ nguồn gốc.

### Rules, CORS và API

- `firestore.rules` dùng role/status từ document `users/{uid}`. Bảo vệ chặt thao tác tạo/sửa/xóa hồ sơ và các thay đổi quota.
- Rules công khai `get` một mã cụ thể để hỗ trợ kích hoạt; client không được list codes khi chưa xác thực. Kiểm tra rủi ro đoán ID và giới hạn request ở hạ tầng.
- Collection `accounts-locket` chỉ cho admin đọc/tạo/xóa; cập nhật bị chặn. Xác minh thao tác UI phù hợp với rule và phân loại dữ liệu trước khi dùng collection này.
- Kiểm tra CORS từng Worker. Wildcard CORS không phải cơ chế xác thực.
- Webhook cửa hàng phải yêu cầu HMAC/API key hợp lệ, kiểm tra timestamp, giao dịch lặp, chiều chuyển tiền, số tiền và thời gian. Không dùng Worker legacy nếu secret xác thực chưa được cấu hình.
- Worker viewer có route proxy tổng quát; chỉ chấp nhận endpoint allowlist, xác thực user, giới hạn request/body và tránh trả lỗi upstream chứa thông tin nội bộ.
- Không thấy cấu hình rate-limit ở cấp repository; nếu cần chống abuse, cấu hình tại Cloudflare hoặc thêm kiểm soát server-side phù hợp.
- API key Firebase phía client không phải secret; bảo vệ dữ liệu bằng Rules, restrictions và kiểm soát truy cập backend.

### Hiệu năng và độ tin cậy

- Profile Worker phụ thuộc HTML bên thứ ba và có timeout; parser có thể hỏng khi site đổi cấu trúc.
- Store frontend polling mỗi vài giây; D1/index/schema và retry webhook cần được vận hành nhất quán.
- Các trang dùng JavaScript nhúng trực tiếp, nên cần lint/test riêng nếu thay đổi; repository không có bundler hoặc type-check.
- Không ghi token, mật khẩu, raw payment payload hoặc dữ liệu cá nhân vào console/log nếu không cần và không có chính sách retention.

## 🧪 Kiểm thử và trạng thái dự án

- Root không có test runner, CI workflow, build script hoặc test end-to-end.
- `API_Tham_Khao/locketlam-main/` có test riêng cho khởi tạo client và upload video; test đó thuộc package tham khảo, không kiểm thử website Locket Gold.
- Kiểm tra giao diện cơ bản bằng static server; kiểm tra Firebase/Worker/D1 riêng trên môi trường thử nghiệm.
- Trước release, xác minh các trang chính, đăng nhập theo role, Rules cho request hợp lệ/từ chối, code redemption transaction, webhook chữ ký, giao dịch trùng, mất kết nối khi giao hàng, CORS và profile iOS.
- Không chạy script đăng ký, provision, gửi lời mời hoặc tool sử dụng token với tài khoản/dữ liệu thật nếu chưa xác minh quyền, mục đích và điều khoản của dịch vụ.

## 📄 Giấy phép

Phần mã nguồn do Từ Quang Nam sở hữu được phát hành theo Apache License 2.0; xem [LICENSE](./LICENSE). Giấy phép root không tự động áp dụng cho tài liệu, thư viện, script, hình ảnh, cấu hình, profile hoặc tài sản của bên thứ ba trong `API_Tham_Khao/` và các thư mục khác. Giữ nguyên thông báo/giấy phép của từng thành phần và xác minh quyền phân phối trước khi phát hành lại.

Locket, Firebase, Cloudflare và SePay là dịch vụ/nhãn hiệu của chủ sở hữu tương ứng. Repository không khẳng định được họ chứng thực hoặc bảo trợ. Tích hợp Locket không chính thức có thể thay đổi hoặc ngừng hoạt động; người vận hành chịu trách nhiệm tuân thủ điều khoản, luật và quyền riêng tư áp dụng.
