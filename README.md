# Locket Gold

**Phiên bản tài liệu/dự án: 1.0.0**

Locket Gold là bộ website tĩnh tiếng Việt cung cấp giao diện giới thiệu dịch vụ, cửa hàng, kích hoạt mã, quản lý mã và tài khoản, cùng một số tiện ích liên quan đến hồ sơ Locket. Dự án kết hợp HTML/CSS/JavaScript phía trình duyệt với Firebase và Cloudflare Workers.

> **Lưu ý về phiên bản:** `1.0.0` trong README này là phiên bản mô tả của repository chính. Một số thư mục tham khảo bên trong có lịch sử, phiên bản và giấy phép riêng; ví dụ thư viện `locketlam` trong `API_Tham_Khao/` khai báo phiên bản riêng. Không xem các số phiên bản đó là phiên bản của toàn bộ website.

## Mục lục

- [Tổng quan](#tổng-quan)
- [Tính năng](#tính-năng)
- [Kiến trúc](#kiến-trúc)
- [Cấu trúc repository](#cấu-trúc-repository)
- [Công nghệ](#công-nghệ)
- [Chạy thử giao diện](#chạy-thử-giao-diện)
- [Triển khai](#triển-khai)
- [Cấu hình dịch vụ](#cấu-hình-dịch-vụ)
- [Dữ liệu và phân quyền](#dữ-liệu-và-phân-quyền)
- [Bảo mật và quyền riêng tư](#bảo-mật-và-quyền-riêng-tư)
- [Kiểm thử và bảo trì](#kiểm-thử-và-bảo-trì)
- [Giới hạn và lưu ý](#giới-hạn-và-lưu-ý)
- [Giấy phép và ghi công](#giấy-phép-và-ghi-công)

## Tổng quan

Repository hiện gồm hai nhóm chính:

1. **Website Locket Gold:** các trang HTML tĩnh ở thư mục gốc và các thư mục con. Không có bước build frontend hoặc trình quản lý package Node.js ở cấp repository.
2. **Mã backend và tài liệu tham khảo:** Cloudflare Workers, quy tắc Firestore, cấu hình mobile, cùng những dự án/script Python được lưu trong các thư mục riêng. Các thành phần này không tự động được cài đặt hay triển khai cùng website tĩnh.

Các trang hiện kết nối tới những dịch vụ bên ngoài được cấu hình trong mã nguồn. Chạy website trên máy cá nhân chỉ phục vụ việc xem giao diện; các thao tác cần Firebase, thanh toán hoặc Workers chỉ hoạt động khi những dịch vụ tương ứng đã được cấu hình và còn khả dụng.

## Tính năng

### Website

- **Trang chủ (`/`):** giới thiệu dịch vụ và điều hướng tới các khu vực chính.
- **Kích hoạt (`/kich-hoat/`):** tra cứu thông tin hồ sơ công khai bằng username, xem trước thông tin, xác thực mã và tải cấu hình cài đặt tương ứng.
- **Cửa hàng (`/cua-hang/`):** chọn sản phẩm, hiển thị hướng dẫn thanh toán, kiểm tra trạng thái đơn và tiếp tục nhận kết quả qua Worker.
- **Đăng nhập (`/login/`):** xác thực người dùng quản trị/đại lý qua Firebase Authentication và chuyển tới khu vực phù hợp với vai trò.
- **Quản trị (`/admin/`):** giao diện quản lý mã, tài khoản, hạn mức và nhật ký hoạt động.
- **Đại lý (`/agency/`):** giao diện xem hạn mức, quản lý mã của đại lý, xuất danh sách và cập nhật mật khẩu.
- **Tiện ích (`/tool/`):** trang tổng hợp các công cụ web.
- **Tra cứu hồ sơ (`/tool/check_info_locket/`):** tra cứu hồ sơ Locket công khai qua Worker và xuất dữ liệu từ giao diện.
- **Text Styler (`/tool/text_styler/`):** tạo kiểu chữ để sao chép vào nội dung văn bản.
- **Locket Viewer (`/tool/login-locket/`):** giao diện riêng, phụ thuộc Worker riêng; cần rà soát và triển khai độc lập nếu sử dụng.

### Backend và dịch vụ tích hợp

- **Firebase Authentication và Cloud Firestore:** đăng nhập, lưu hồ sơ người dùng, mã và log quản trị.
- **Worker tra cứu hồ sơ:** cung cấp health check và endpoint tra cứu hồ sơ từ username.
- **Worker cửa hàng:** nhận webhook thanh toán, ghi nhận giao dịch/đơn hàng và phục vụ các bước kiểm tra đơn hàng.
- **Worker webhook thanh toán riêng:** một bản triển khai webhook/check-payment khác được lưu trong repository. Hãy xác minh bản nào đang được sử dụng trước khi triển khai hoặc thay thế.
- **D1:** Worker cửa hàng sử dụng database binding để lưu giao dịch và trạng thái đơn.
- **Mobileconfig:** lưu các profile cấu hình iOS trong `mobileconfig/`; nội dung profile cần được xem xét kỹ trước khi phân phối.

## Kiến trúc

```text
Trình duyệt
  ├── Website tĩnh (HTML/CSS/JavaScript)
  ├── Firebase Authentication
  ├── Cloud Firestore
  └── Cloudflare Workers
        ├── Tra cứu hồ sơ công khai
        ├── Webhook và kiểm tra thanh toán
        └── Cửa hàng / xử lý đơn hàng
              └── Cloudflare D1
```

Luồng nghiệp vụ tổng quát:

1. Người dùng mở website được host dưới dạng static site.
2. Trang quản trị/đại lý xác thực qua Firebase Authentication; Firestore Rules giới hạn các thao tác dữ liệu theo vai trò.
3. Các trang cần tra cứu gọi Worker tương ứng thay vì tự chạy backend trong trình duyệt.
4. Thông báo thanh toán được Worker tiếp nhận và lưu vào D1; giao diện cửa hàng hỏi trạng thái đơn thông qua Worker.
5. Tác vụ cấp mã hoặc cập nhật dữ liệu kích hoạt sử dụng Firestore theo các quy tắc được cấu hình.

Các URL dịch vụ đang có trong mã nguồn là cấu hình triển khai hiện tại, không phải endpoint dùng chung cho mọi bản cài đặt. Khi fork hoặc tự triển khai, cần thay thế chúng bằng endpoint do chính bạn quản lý.

## Cấu trúc repository

| Đường dẫn | Nội dung |
|---|---|
| `index.html` | Trang chủ website |
| `kich-hoat/index.html` | Luồng tra cứu, xác thực mã và tải cấu hình |
| `cua-hang/index.html` | Giao diện cửa hàng và trạng thái đơn |
| `login/index.html` | Đăng nhập và điều hướng theo vai trò |
| `admin/index.html` | Giao diện quản trị |
| `agency/index.html` | Giao diện đại lý |
| `tool/index.html` | Danh mục tiện ích |
| `tool/check_info_locket/` | Giao diện tra cứu hồ sơ |
| `tool/text_styler/` | Công cụ tạo kiểu chữ |
| `tool/login-locket/` | Giao diện viewer riêng và mã Worker đi kèm |
| `firestore.rules` | Quy tắc bảo mật Cloud Firestore |
| `workers/get-info-locket/` | Các phiên bản mã Worker tra cứu hồ sơ |
| `workers/webhooks-locketgold/` | Worker webhook/check-payment riêng |
| `workers/workers-uplocketgold-cuahang/` | Worker cửa hàng, webhook và xử lý đơn |
| `mobileconfig/` | Các profile cấu hình iOS |
| `Tool_Python/zLocketForge/` | Các tiện ích Python cục bộ/đã lưu trữ |
| `API_Tham_Khao/` | Tài liệu và dự án tham khảo của bên thứ ba |
| `test_tool_python/` | Ghi chú ý tưởng thử nghiệm |

`API_Tham_Khao/` và `Tool_Python/` là các phần riêng biệt, không phải dependency của website. Một số nội dung là mã bên thứ ba hoặc script thao tác với dịch vụ Locket; cần kiểm tra nguồn gốc, giấy phép, độ an toàn và điều khoản của dịch vụ trước khi sử dụng.

## Công nghệ

- HTML, CSS và JavaScript thuần cho giao diện.
- Firebase Web SDK được tải trực tiếp từ CDN trong các trang cần xác thực/dữ liệu.
- Firebase Authentication và Cloud Firestore.
- Cloudflare Workers cho API và webhook.
- Cloudflare D1 cho dữ liệu giao dịch/đơn hàng của Worker cửa hàng.
- Python trong một số thư mục công cụ tham khảo; các script này có dependency riêng.

## Chạy thử giao diện

Yêu cầu: Python 3 có sẵn trên máy (chỉ dùng để chạy máy chủ static cục bộ).

Từ thư mục gốc repository:

```bash
python3 -m http.server 8000
```

Mở `http://localhost:8000/` trong trình duyệt. Dừng máy chủ bằng `Ctrl+C`.

Máy chủ này chỉ phục vụ tệp tĩnh. Nó **không** giả lập Firebase, Firestore, Cloudflare Workers, D1 hoặc webhook. Các trang có thể vẫn gọi những endpoint đang được khai báo trong mã nguồn. Không nhập thông tin tài khoản thật hoặc dữ liệu cá nhân vào bản chạy thử chưa được bạn kiểm soát.

## Triển khai

### Website tĩnh

Có thể triển khai thư mục gốc lên Cloudflare Pages hoặc một static hosting tương đương:

1. Chọn repository và thư mục gốc làm thư mục publish.
2. Không cần lệnh build nếu chỉ triển khai website hiện tại; không cấu hình build output cho một framework không có trong repository.
3. Đảm bảo hosting hỗ trợ đường dẫn thư mục như `/kich-hoat/`, `/cua-hang/`, `/admin/` và `/tool/`.
4. Cập nhật các Firebase config và URL Worker trong mã giao diện cho môi trường của bạn.
5. Kiểm tra CORS, rules, xác thực, đường dẫn sau đăng nhập và mọi luồng trên domain production.

### Workers và Firestore

Workers được lưu theo từng thư mục và không có cấu hình triển khai chung ở cấp root. Triển khai từng Worker độc lập bằng cấu hình Cloudflare của môi trường bạn; tạo bindings/secrets theo phần cấu hình của Worker, sau đó cập nhật URL trong trang web.

Đưa `firestore.rules` vào đúng Firebase project và kiểm thử quyền bằng tài khoản admin, đại lý, người dùng thường và người chưa đăng nhập. Không xem việc frontend ẩn nút hoặc kiểm tra vai trò là cơ chế bảo vệ dữ liệu.

Không có pipeline CI, lệnh build tổng thể hoặc bộ kiểm thử end-to-end được khai báo ở cấp root trong snapshot hiện tại.

## Cấu hình dịch vụ

### Firebase

- Tạo/chọn Firebase project của riêng bạn và bật các dịch vụ cần thiết.
- Cập nhật đối tượng cấu hình Firebase được khai báo trong các trang HTML liên quan.
- Bật phương thức đăng nhập mà ứng dụng sử dụng; tạo hồ sơ người dùng Firestore theo cấu trúc mà giao diện và rules mong đợi.
- Áp dụng `firestore.rules` sau khi rà soát kỹ. Quy tắc hiện định nghĩa các vai trò `admin` và `agency`, trạng thái tài khoản, hạn mức sử dụng, mã và log.
- Firebase Web config không thay thế cho quy tắc bảo mật. Mọi quyền truy cập phải được enforce ở Rules/backend.

### Cloudflare Workers và D1

Trước khi triển khai, đọc phần mô tả binding trong mã Worker tương ứng. Worker cửa hàng hiện dự kiến có D1 binding tên `DB`; các tên secret được Worker tham chiếu gồm:

- `FIREBASE_SERVICE_ACCOUNT`
- `ORDER_SECRET`
- `SEPAY_WEBHOOK_SECRET` và/hoặc `SEPAY_API_KEY` tùy cách xác thực webhook
- `ALLOWED_ORIGIN` (tùy chọn)

Đây là **tên biến cấu hình**, không phải giá trị để đưa vào mã nguồn hoặc README công khai. Tạo secrets trong dashboard/CLI của nhà cung cấp; không commit file key hoặc giá trị secret. Worker có ghi chú cấu trúc bảng D1 trong phần đầu file nguồn; tạo schema từ nguồn đã rà soát và kiểm thử trên database thử nghiệm trước.

Các trang HTML và các Worker phải sử dụng endpoint cùng môi trường. Không ghép frontend production với Worker thử nghiệm hoặc database khác môi trường.

## Dữ liệu và phân quyền

Theo `firestore.rules`, các collection chính gồm:

- **`users`**: hồ sơ người dùng, vai trò, trạng thái và hạn mức. Người dùng được đọc hồ sơ của mình; admin quản lý hồ sơ; agency chỉ có phạm vi thay đổi hạn mức sử dụng được rules cho phép.
- **`codes`**: mã kích hoạt và trạng thái sử dụng. Mã được đọc đơn lẻ theo ID cho luồng kích hoạt; quyền liệt kê/tạo/xóa được giới hạn theo vai trò và người tạo.
- **`logs`**: nhật ký chỉ admin được đọc; quy tắc chặn sửa và xóa log.
- Các collection không được khai báo bị từ chối mặc định.

Worker cửa hàng sử dụng các bảng D1 `transactions` và `orders` để lưu giao dịch nhận được và trạng thái cấp đơn. Tránh lưu payload thanh toán hoặc thông tin tài khoản lâu hơn thời hạn cần thiết; xác định rõ quy trình lưu trữ, truy cập và xóa dữ liệu trước khi vận hành thực tế.

## Bảo mật và quyền riêng tư

> **Cảnh báo trước khi công khai repository:** trong snapshot hiện tại có các tệp dữ liệu được theo dõi chứa thông tin xác thực/tài khoản và có tệp mang tên khóa dịch vụ Firebase. README này không chứa lại các giá trị đó. Không publish hoặc tiếp tục sử dụng các credential có thể đã bị lộ.

Việc xóa file khỏi commit mới không xóa dữ liệu khỏi lịch sử Git hoặc bản clone cũ. Trước khi phát hành:

1. Thu hồi và tạo lại mọi khóa/credential có thể đã được commit, bao gồm khóa dịch vụ, token, mật khẩu và webhook secret.
2. Rà soát lịch sử Git và các bản sao đã chia sẻ; xử lý lịch sử theo chính sách của đội ngũ sau khi đã thu hồi credential.
3. Loại dữ liệu tài khoản, log, token, file `.env`, private key và bản sao dữ liệu khỏi repository; bổ sung quy tắc ignore phù hợp và xác minh bằng Git.
4. Chỉ đưa secrets vào secret manager hoặc biến môi trường ở môi trường triển khai; không nhúng service-account key vào frontend hoặc Worker source.
5. Xem xét lại quyền Firestore, CORS, xác thực webhook, quyền truy cập D1, log và chính sách lưu dữ liệu.
6. Kiểm tra nội dung profile `.mobileconfig` và mọi endpoint bên ngoài trước khi cài hoặc phân phối. Chỉ cài profile mà bạn tin cậy và hiểu rõ tác động.

Các script Python và tài liệu API lưu trữ trong repository có thể chứa mã không chính thức, dữ liệu đầu vào/đầu ra hoặc logic chưa được kiểm định. Không chạy chúng với tài khoản thật, dữ liệu thật hoặc máy có quyền truy cập nhạy cảm trước khi đọc và rà soát mã. Chỉ sử dụng tài khoản và dữ liệu mà bạn được phép quản lý; tuân thủ điều khoản dịch vụ và quy định hiện hành.

## Kiểm thử và bảo trì

- Dùng `python3 -m http.server 8000` để kiểm tra tải trang và điều hướng cơ bản.
- Kiểm tra riêng các luồng cần Firebase/Workers trên môi trường thử nghiệm với dữ liệu giả.
- Kiểm tra quyền Firestore bằng các vai trò và trạng thái khác nhau; xác minh cả thao tác bị từ chối.
- Kiểm tra webhook với chữ ký/credential thử nghiệm, giao dịch trùng, payload lỗi và tình huống database không sẵn sàng.
- Giữ giá/loại sản phẩm ở giao diện cửa hàng và Worker đồng bộ; không chỉ cập nhật một phía.
- Xác minh endpoint Worker, CORS, tên binding, schema D1 và cấu hình Firebase trước mỗi lần phát hành.
- Repository chưa khai báo runner test tổng thể; không có lệnh `npm test` hoặc build frontend ở root.

Khi sửa đổi, ưu tiên thay đổi nhỏ, giữ logic nghiệp vụ đồng bộ giữa frontend, Worker và Firestore Rules; không đưa thông tin xác thực hoặc dữ liệu thật vào fixture/test.

## Giới hạn và lưu ý

- Website là static site; không có backend Node.js chạy tại root.
- Một số tính năng phụ thuộc dịch vụ bên thứ ba, mạng Internet, cấu hình domain/CORS và endpoint còn hoạt động.
- Các Worker trong repository có thể là những phiên bản hoặc triển khai khác nhau; tên thư mục không đảm bảo đang khớp với production.
- Profile và dữ liệu Locket công khai có thể thay đổi hoặc không truy cập được; không đảm bảo độ chính xác/khả dụng.
- Mã trong `API_Tham_Khao/` và `Tool_Python/` không được cài đặt, build hoặc kiểm định như một phần của website chính.
- `LICENSE` ở root áp dụng cho phần mã nguồn mà Từ Quang Nam có quyền cấp phép; cần xác minh quyền phân phối của mã nguồn và tài nguyên khác trước khi phát hành lại.
- Locket, Firebase, Cloudflare và SePay là các dịch vụ/nhãn hiệu của chủ sở hữu tương ứng. Repository không mặc nhiên được các bên này chứng thực hoặc bảo trợ.

## Giấy phép và ghi công

Phần mã nguồn do Từ Quang Nam sở hữu được cấp phép theo Apache License 2.0; xem [LICENSE](./LICENSE). Giấy phép này không tự động áp dụng cho mã, tài liệu, hình ảnh, profile hoặc tài sản của bên thứ ba trong repository. Hãy giữ nguyên thông báo và giấy phép riêng của từng thành phần, đồng thời xác minh quyền phân phối trước khi phát hành lại.

---

README được viết cho snapshot repository **Locket Gold 1.0.0**. Hãy cập nhật tài liệu khi cấu trúc trang, Worker, schema, tích hợp hoặc quy trình triển khai thay đổi.
