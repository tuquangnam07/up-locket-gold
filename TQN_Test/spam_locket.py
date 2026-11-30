import sys
import time
import random
import threading
import queue
from colorama import Fore, Style, init
from locketlam import LocketClient
from locketlam.exceptions import AuthenticationError, LocketAPIError

# Khởi tạo colorama để in màu trên terminal
init(autoreset=True)

# ==================== CẤU HÌNH CHUNG ====================
# Token AppCheck của bạn (dán token còn hạn vào đây)
FIREBASE_APP_CHECK_TOKEN = "eyJraWQiOiJBNzFLSHciLCJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxOjY0MTAyOTA3NjA4Mzppb3M6Y2M4ZWI0NjI5MGQ2OWIyMzRmYTYwNiIsImF1ZCI6WyJwcm9qZWN0cy82NDEwMjkwNzYwODMiLCJwcm9qZWN0cy9sb2NrZXQtNDI1MmEiXSwicHJvdmlkZXIiOiJkZXZpY2VfY2hlY2tfZGV2aWNlX2lkZW50aWZpY2F0aW9uIiwiaXNzIjoiaHR0cHM6Ly9maXJlYmFzZWFwcGNoZWNrLmdvb2dsZWFwaXMuY29tLzY0MTAyOTA3NjA4MyIsImV4cCI6MTc5NTk4NTgzOCwiaWF0IjoxNzk1OTgyMjM4LCJqdGkiOiJBMHFCQ0k1MUdBVE1SOWNMVDlfUkxETVZha3FDbmxOUWk0QnRjdkRQY09zIn0.P1vPCBLF5H2h4smpgr_7unxTMIdWPTQ0RuAUieI7MAZHEV3X3K8DSck-GNChjCTKVp4yduH1R4CbinUrIEkylQLAN2oRXocpVas2cj02_RfbpA8XweSTu8cGNBdSAbH5JaYbXxb-6aKB7XduADApZas_kd1WMJ8AA3bZW_FWehJEV_zPk4ZduvqiW0JIBpGhqMcI1tR7umiAjK11C6GMZG4kPe5dvy24LYIQFVV_UU4IG0coTt-FiNiKjT76duAwiZ6q-2-zl5S7NYbeeSzDLSndRoGkhg_m9IkkCM2_pLfp4u3waty3WnaRm3B0mpz5lVk9xcni2atRmPR2h20hI4jokoMZMEmIFOm5GWfaOc8mxJilw5a4qiLY7RO1x2knWuBRQVoEvuChlt7cjsrOVPtRD_zfV5zQ_KApPqgInw0wy762AJyRkYMEeb1ITnuzF5Gdcmwm6ECctd56DD-AJ9UcxgXwqG9nuDmQUstkV8O6uiRREDgIB4OtPSrvT8kO"

# Số yêu cầu "boost" thêm sau yêu cầu đầu tiên cho mỗi tài khoản
BOOST_REQUESTS = 5  # Đặt 0 nếu chỉ muốn gửi 1 yêu cầu/tài khoản

# Số giây chờ giữa mỗi lần đăng nhập/gửi yêu cầu để tránh bị chặn
DELAY_MIN = 2.0
DELAY_MAX = 5.0

# Khóa để đảm bảo log được in tuần tự từ nhiều luồng
print_lock = threading.Lock()
# =========================================================


def log(message, level="info"):
    """Hàm in log có màu sắc và timestamp, an toàn cho đa luồng."""
    colors = {"info": Fore.CYAN, "success": Fore.GREEN, "error": Fore.RED, "warn": Fore.YELLOW}
    prefix = colors.get(level, Fore.WHITE)
    with print_lock:
        print(f"{prefix}[{time.strftime('%H:%M:%S')}] {message}{Style.RESET_ALL}")
        sys.stdout.flush()


def load_accounts(filepath="accounts.txt"):
    """Đọc danh sách tài khoản từ file, định dạng mỗi dòng là email:password."""
    accounts = []
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if line and ':' in line:
                    email, password = line.split(':', 1)
                    accounts.append((email, password))
        log(f"Đã tải {len(accounts)} tài khoản từ {filepath}", "info")
        return accounts
    except FileNotFoundError:
        log(f"Không tìm thấy file {filepath}. Hãy chạy tool đăng ký trước.", "error")
        return []


def send_friend_requests(target_uid, email, password, thread_id):
    """
    Đăng nhập bằng một tài khoản và gửi yêu cầu kết bạn đến UID mục tiêu.
    Trả về True nếu ít nhất một yêu cầu thành công, ngược lại False.
    """
    prefix = f"[Thread-{thread_id:03d}]"
    log(f"{prefix} Đang xử lý tài khoản: {email}", "info")

    try:
        # 1. Khởi tạo client Locket
        client = LocketClient(session_path=None)  # Không lưu session để tránh xung đột

        # 2. Gán token AppCheck (bắt buộc phải có để Locket chấp nhận request)
        # Sử dụng set_device với auto_emulate=False để chỉ định token thủ công.
        client.set_device(auto_emulate=False, appcheck_token=FIREBASE_APP_CHECK_TOKEN)

        # 3. Đăng nhập
        client.login(email, password)
        log(f"{prefix} ✓ Đăng nhập thành công: {email}", "success")

        # 4. Gửi yêu cầu kết bạn đầu tiên
        success_count = 0
        try:
            client.friends.send_request(user_uid=target_uid)
            success_count += 1
            log(f"{prefix} ✓ Gửi yêu cầu kết bạn #1 thành công đến {target_uid}", "success")
        except LocketAPIError as e:
            log(f"{prefix} ✗ Gửi yêu cầu #1 thất bại: {e}", "error")
            return False

        # 5. Boost: gửi thêm các yêu cầu nếu được cấu hình
        for i in range(BOOST_REQUESTS):
            try:
                client.friends.send_request(user_uid=target_uid)
                success_count += 1
                log(f"{prefix} ✓ Gửi yêu cầu boost #{i+2} thành công", "success")
            except LocketAPIError as e:
                log(f"{prefix} ✗ Gửi yêu cầu boost #{i+2} thất bại: {e}", "warn")
                # Nếu bị rate-limit, dừng boost để tránh bị chặn nặng hơn
                if "rate limit" in str(e).lower() or "too many" in str(e).lower():
                    break
            except Exception as e:
                log(f"{prefix} ✗ Lỗi không xác định khi boost: {e}", "error")
                break
            # Nghỉ ngắn giữa các lần boost
            time.sleep(random.uniform(0.5, 1.5))

        log(f"{prefix} Hoàn tất tài khoản {email}. Tổng yêu cầu thành công: {success_count}", "info")
        return success_count > 0

    except AuthenticationError as e:
        log(f"{prefix} ✗ Đăng nhập thất bại: {e}", "error")
        return False
    except Exception as e:
        log(f"{prefix} ✗ Lỗi không mong đợi: {e}", "error")
        return False


def worker(thread_id, account_queue, target_uid, stop_event):
    """Hàm chạy trong mỗi luồng: liên tục lấy tài khoản từ queue và xử lý."""
    log(f"[Thread-{thread_id:03d}] Bắt đầu hoạt động.", "info")

    while not stop_event.is_set():
        try:
            email, password = account_queue.get_nowait()
        except queue.Empty:
            log(f"[Thread-{thread_id:03d}] Hết tài khoản trong hàng đợi. Dừng luồng.", "warn")
            break

        try:
            send_friend_requests(target_uid, email, password, thread_id)
        except Exception as e:
            log(f"[Thread-{thread_id:03d}] Lỗi khi xử lý tài khoản: {e}", "error")

        # Nghỉ giữa các tài khoản để tránh bị chặn
        time.sleep(random.uniform(DELAY_MIN, DELAY_MAX))


def main():
    print(f"{Fore.CYAN}╔═══════════════════════════════════════════════════════╗")
    print(f"║     LOCKET SPAM KẾT BẠN (Dùng tài khoản đã tạo)      ║")
    print(f"╚═══════════════════════════════════════════════════════╝{Style.RESET_ALL}")

    # 1. Kiểm tra token AppCheck đã được cấu hình chưa
    if "DÁN_TOKEN" in FIREBASE_APP_CHECK_TOKEN:
        log("Bạn chưa dán token AppCheck vào biến FIREBASE_APP_CHECK_TOKEN ở đầu file.", "error")
        log("Hãy mở file spam_locket.py và dán token còn hạn vào.", "error")
        return

    # 2. Nhập UID mục tiêu
    print(f"\n{Fore.YELLOW}[1] Nhập UID mục tiêu (28 ký tự).{Style.RESET_ALL}")
    print(f"{Fore.WHITE}Bạn có thể lấy UID từ link locket.camera/invites/... (phần sau /invites/).{Style.RESET_ALL}")
    target_uid = input(f"{Fore.GREEN}UID mục tiêu: {Style.RESET_ALL}").strip()
    if not target_uid or len(target_uid) < 10:
        log("UID không hợp lệ. Thoát.", "error")
        return

    # 3. Tải danh sách tài khoản
    print(f"\n{Fore.YELLOW}[2] Tải danh sách tài khoản từ accounts.txt.{Style.RESET_ALL}")
    accounts = load_accounts("accounts.txt")
    if not accounts:
        return

    # 4. Cấu hình số luồng
    print(f"\n{Fore.YELLOW}[3] Cấu hình số luồng.{Style.RESET_ALL}")
    try:
        num_threads = int(input(f"{Fore.GREEN}Số luồng (mặc định 5, tối đa 20): {Style.RESET_ALL}") or "5")
    except ValueError:
        num_threads = 5
    num_threads = min(max(1, num_threads), 20)

    # 5. Chuẩn bị hàng đợi tài khoản và khởi chạy
    account_queue = queue.Queue()
    for acc in accounts:
        account_queue.put(acc)

    log(f"Bắt đầu với {num_threads} luồng, xử lý {len(accounts)} tài khoản.", "info")
    log("Nhấn Ctrl+C để dừng bất cứ lúc nào.", "info")

    stop_event = threading.Event()
    threads = []
    for i in range(num_threads):
        t = threading.Thread(
            target=worker,
            args=(i, account_queue, target_uid, stop_event)
        )
        t.daemon = True
        t.start()
        threads.append(t)
        time.sleep(0.1)

    try:
        # Giữ chương trình chạy cho đến khi tất cả luồng kết thúc
        while any(t.is_alive() for t in threads):
            time.sleep(1)
    except KeyboardInterrupt:
        log("\nĐã nhận tín hiệu dừng. Đang tắt các luồng...", "warn")
        stop_event.set()
        for t in threads:
            t.join(timeout=2)
        log("Đã dừng tool.", "info")


if __name__ == "__main__":
    main()