import sys
import time
import random
import string
import threading
import queue
import json
import base64
import requests
import urllib3
from colorama import Fore, Style, init
from locketlam import LocketClient
from locketlam.exceptions import AuthenticationError, LocketAPIError

init(autoreset=True)
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

# ==================== CẤU HÌNH CHUNG ====================
# Dán token AppCheck của bạn vào đây (token chỉ sống 1 giờ)
FIREBASE_APP_CHECK_TOKEN = "eyJraWQiOiJBNzFLSHciLCJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxOjY0MTAyOTA3NjA4Mzppb3M6Y2M4ZWI0NjI5MGQ2OWIyMzRmYTYwNiIsImF1ZCI6WyJwcm9qZWN0cy82NDEwMjkwNzYwODMiLCJwcm9qZWN0cy9sb2NrZXQtNDI1MmEiXSwicHJvdmlkZXIiOiJkZXZpY2VfY2hlY2tfZGV2aWNlX2lkZW50aWZpY2F0aW9uIiwiaXNzIjoiaHR0cHM6Ly9maXJlYmFzZWFwcGNoZWNrLmdvb2dsZWFwaXMuY29tLzY0MTAyOTA3NjA4MyIsImV4cCI6MTc5NTk4NTgzOCwiaWF0IjoxNzk1OTgyMjM4LCJqdGkiOiJBMHFCQ0k1MUdBVE1SOWNMVDlfUkxETVZha3FDbmxOUWk0QnRjdkRQY09zIn0.P1vPCBLF5H2h4smpgr_7unxTMIdWPTQ0RuAUieI7MAZHEV3X3K8DSck-GNChjCTKVp4yduH1R4CbinUrIEkylQLAN2oRXocpVas2cj02_RfbpA8XweSTu8cGNBdSAbH5JaYbXxb-6aKB7XduADApZas_kd1WMJ8AA3bZW_FWehJEV_zPk4ZduvqiW0JIBpGhqMcI1tR7umiAjK11C6GMZG4kPe5dvy24LYIQFVV_UU4IG0coTt-FiNiKjT76duAwiZ6q-2-zl5S7NYbeeSzDLSndRoGkhg_m9IkkCM2_pLfp4u3waty3WnaRm3B0mpz5lVk9xcni2atRmPR2h20hI4jokoMZMEmIFOm5GWfaOc8mxJilw5a4qiLY7RO1x2knWuBRQVoEvuChlt7cjsrOVPtRD_zfV5zQ_KApPqgInw0wy762AJyRkYMEeb1ITnuzF5Gdcmwm6ECctd56DD-AJ9UcxgXwqG9nuDmQUstkV8O6uiRREDgIB4OtPSrvT8kO"

# File chứa danh sách tài khoản đã tạo (định dạng email:password)
ACCOUNTS_FILE = "accounts.txt"

# Số yêu cầu "boost" thêm sau yêu cầu đầu tiên cho mỗi tài khoản
BOOST_REQUESTS = 5

# Delay giữa các tài khoản (giây)
DELAY_MIN = 3.0
DELAY_MAX = 7.0

# API endpoint để finalize profile (nếu locketlam không hỗ trợ)
API_LOCKET_URL = "https://api.locketcamera.com"
# =========================================================

print_lock = threading.Lock()


def log(message, level="info"):
    """In log có màu sắc và timestamp, an toàn cho đa luồng."""
    colors = {"info": Fore.CYAN, "success": Fore.GREEN, "error": Fore.RED, "warn": Fore.YELLOW}
    prefix = colors.get(level, Fore.WHITE)
    with print_lock:
        print(f"{prefix}[{time.strftime('%H:%M:%S')}] {message}{Style.RESET_ALL}")
        sys.stdout.flush()


def decode_jwt_payload(token):
    """Giải mã payload của JWT (không cần verify signature)."""
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        pad = "=" * (-len(parts[1]) % 4)
        return json.loads(base64.urlsafe_b64decode(parts[1] + pad))
    except Exception:
        return None


def token_remaining(token):
    """Trả về số giây còn lại của token, hoặc None nếu không hợp lệ."""
    payload = decode_jwt_payload(token)
    if not payload:
        return None
    exp = payload.get("exp")
    if not exp:
        return None
    return exp - int(time.time())


def load_accounts(filepath=ACCOUNTS_FILE):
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


def finalize_profile(client, thread_id):
    """
    Finalize tài khoản tạm: đặt tên hiển thị và username.
    Sử dụng locketlam nếu có, fallback sang API trực tiếp.
    """
    prefix = f"[Thread-{thread_id:03d}]"
    first_name = "Locket User"
    last_name = "".join(random.choices(["😀", "😎", "🥰", "🔥", "✨", "🌟"], k=3))
    username = "user" + "".join(random.choices(string.ascii_lowercase + string.digits, k=8))

    # Cách 1: Dùng locketlam (client.user.update_name)
    try:
        if hasattr(client, 'user') and hasattr(client.user, 'update_name'):
            client.user.update_name(first_name=first_name, last_name=last_name)
            # Thử cập nhật username nếu có phương thức (một số phiên bản locketlam hỗ trợ)
            if hasattr(client.user, 'update_username'):
                client.user.update_username(username)
            log(f"{prefix} ✓ Finalize profile: {username}", "success")
            return True
    except Exception as e:
        log(f"{prefix} ⚠ update_name qua locketlam thất bại: {e}. Thử API trực tiếp.", "warn")

    # Cách 2: Gọi API trực tiếp /finalizeTemporaryUser
    id_token = None
    # Lấy idToken từ session của client (tùy phiên bản locketlam)
    if hasattr(client, 'session'):
        for attr in ['id_token', 'token', '_id_token', 'idToken']:
            if hasattr(client.session, attr):
                id_token = getattr(client.session, attr)
                break
    if not id_token:
        log(f"{prefix} ✗ Không lấy được idToken để finalize.", "error")
        return False

    headers = {
        "Host": "api.locketcamera.com",
        "Authorization": f"Bearer {id_token}",
        "X-Firebase-AppCheck": FIREBASE_APP_CHECK_TOKEN,
        "Content-Type": "application/json",
        "User-Agent": "com.locket.Locket/1.121.1 iPhone/18.2 hw/iPhone12_1",
    }
    payload = {
        "data": {
            "username": username,
            "last_name": last_name,
            "require_username": True,
            "first_name": first_name
        }
    }
    try:
        r = requests.post(f"{API_LOCKET_URL}/finalizeTemporaryUser",
                          headers=headers, json=payload, timeout=20, verify=False)
        if r.status_code == 200:
            log(f"{prefix} ✓ Finalize profile (API trực tiếp): {username}", "success")
            return True
        log(f"{prefix} ✗ Finalize thất bại: HTTP {r.status_code} – {r.text[:100]}", "error")
        return False
    except Exception as e:
        log(f"{prefix} ✗ Lỗi khi finalize: {e}", "error")
        return False


def send_friend_requests(target_uid, email, password, thread_id):
    """
    Đăng nhập, finalize, và gửi yêu cầu kết bạn đến UID mục tiêu.
    Trả về True nếu ít nhất một yêu cầu thành công.
    """
    prefix = f"[Thread-{thread_id:03d}]"
    log(f"{prefix} Đang xử lý: {email}", "info")

    try:
        client = LocketClient(session_path=None)
        client.set_device(auto_emulate=False, appcheck_token=FIREBASE_APP_CHECK_TOKEN)
        client.login(email, password)
        log(f"{prefix} ✓ Đăng nhập: {email}", "success")

        # Bước quan trọng: Finalize profile để tài khoản không còn là "temporary"
        if not finalize_profile(client, thread_id):
            log(f"{prefix} ✗ Bỏ qua tài khoản vì không finalize được.", "error")
            return False

        time.sleep(1.5)  # Đợi Locket cập nhật

        # Gửi yêu cầu kết bạn
        success_count = 0
        try:
            client.friends.send_request(user_uid=target_uid)
            success_count += 1
            log(f"{prefix} ✓ Gửi yêu cầu kết bạn #1 đến {target_uid}", "success")
        except LocketAPIError as e:
            log(f"{prefix} ✗ Gửi yêu cầu #1 thất bại: {e}", "error")
            return False

        # Boost
        for i in range(BOOST_REQUESTS):
            try:
                client.friends.send_request(user_uid=target_uid)
                success_count += 1
                log(f"{prefix} ✓ Boost #{i+2}", "success")
            except LocketAPIError as e:
                log(f"{prefix} ✗ Boost #{i+2}: {e}", "warn")
                if "rate limit" in str(e).lower():
                    break
            time.sleep(random.uniform(0.5, 1.5))

        log(f"{prefix} Hoàn tất {email}. Tổng yêu cầu: {success_count}", "info")
        return success_count > 0

    except AuthenticationError as e:
        log(f"{prefix} ✗ Đăng nhập thất bại: {e}", "error")
        return False
    except Exception as e:
        log(f"{prefix} ✗ Lỗi: {e}", "error")
        return False


def accept_friend_requests(email, password, thread_id):
    """
    Đăng nhập và tự động chấp nhận tất cả yêu cầu kết bạn đang chờ.
    Hữu ích khi bạn muốn "đảo ngược" quy trình: tài khoản chính gửi lời mời,
    tài khoản tạm chấp nhận.
    """
    prefix = f"[Thread-{thread_id:03d}]"
    log(f"{prefix} Đang đăng nhập để chấp nhận yêu cầu: {email}", "info")
    try:
        client = LocketClient(session_path=None)
        client.set_device(auto_emulate=False, appcheck_token=FIREBASE_APP_CHECK_TOKEN)
        client.login(email, password)
        log(f"{prefix} ✓ Đăng nhập: {email}", "success")

        # Lấy danh sách bạn bè và yêu cầu đang chờ (nếu locketlam hỗ trợ)
        # Lưu ý: Một số phiên bản locketlam có thể không có get_pending_requests.
        # Chúng ta thử dùng get_all_friends và lọc những người có trạng thái pending.
        # Tuy nhiên, cách an toàn nhất là dùng accept_request với UID cụ thể.
        # Ở đây, chúng ta sẽ thử lấy danh sách những người đã gửi yêu cầu.
        pending = []
        if hasattr(client.friends, 'get_pending_requests'):
            pending = client.friends.get_pending_requests()
        elif hasattr(client.friends, 'get_all_friends'):
            # get_all_friends có thể trả về cả pending, tùy phiên bản
            all_f = client.friends.get_all_friends()
            # Giả định rằng những người có 'status' == 'pending' là yêu cầu đang chờ
            pending = [f for f in all_f if f.get('status') == 'pending']

        if not pending:
            log(f"{prefix} Không có yêu cầu kết bạn nào đang chờ.", "info")
            return

        for req in pending:
            uid = req.get('uid') or req.get('user_uid')
            if uid:
                try:
                    client.friends.accept_request(user_uid=uid)
                    log(f"{prefix} ✓ Đã chấp nhận yêu cầu từ {uid}", "success")
                except LocketAPIError as e:
                    log(f"{prefix} ✗ Không thể chấp nhận {uid}: {e}", "warn")
                time.sleep(1)
    except Exception as e:
        log(f"{prefix} ✗ Lỗi: {e}", "error")


def worker_spam(thread_id, account_queue, target_uid, stop_event):
    """Worker cho chức năng spam kết bạn."""
    log(f"[Thread-{thread_id:03d}] Bắt đầu spam.", "info")
    while not stop_event.is_set():
        try:
            email, password = account_queue.get_nowait()
        except queue.Empty:
            log(f"[Thread-{thread_id:03d}] Hết tài khoản.", "warn")
            break
        try:
            send_friend_requests(target_uid, email, password, thread_id)
        except Exception as e:
            log(f"[Thread-{thread_id:03d}] Lỗi: {e}", "error")
        time.sleep(random.uniform(DELAY_MIN, DELAY_MAX))


def worker_accept(thread_id, account_queue, stop_event):
    """Worker cho chức năng chấp nhận yêu cầu."""
    log(f"[Thread-{thread_id:03d}] Bắt đầu chấp nhận yêu cầu.", "info")
    while not stop_event.is_set():
        try:
            email, password = account_queue.get_nowait()
        except queue.Empty:
            break
        accept_friend_requests(email, password, thread_id)
        time.sleep(random.uniform(1, 3))


def main():
    print(f"{Fore.CYAN}╔═══════════════════════════════════════════════════════╗")
    print(f"║        LOCKET FULL TOOL - v3.0 (Finalize + Spam)     ║")
    print(f"╚═══════════════════════════════════════════════════════╝{Style.RESET_ALL}")

    # Kiểm tra token
    if "DÁN_TOKEN" in FIREBASE_APP_CHECK_TOKEN:
        log("Bạn chưa dán token AppCheck vào biến FIREBASE_APP_CHECK_TOKEN.", "error")
        return
    rem = token_remaining(FIREBASE_APP_CHECK_TOKEN)
    if rem is None or rem <= 0:
        log("Token không hợp lệ hoặc đã hết hạn.", "error")
        return
    log(f"Token OK. Còn {rem//60} phút {rem%60} giây.", "success")

    # Menu chức năng
    print(f"\n{Fore.YELLOW}Chọn chức năng:{Style.RESET_ALL}")
    print(f"  {Fore.CYAN}[1]{Fore.WHITE} Spam yêu cầu kết bạn đến UID mục tiêu")
    print(f"  {Fore.CYAN}[2]{Fore.WHITE} Chấp nhận yêu cầu kết bạn đang chờ (trên các tài khoản trong file)")
    print(f"  {Fore.CYAN}[0]{Fore.WHITE} Thoát")
    choice = input(f"{Fore.GREEN}Lựa chọn: {Style.RESET_ALL}").strip()

    if choice == "0":
        return

    accounts = load_accounts(ACCOUNTS_FILE)
    if not accounts:
        return

    # Tạo queue tài khoản
    account_queue = queue.Queue()
    for acc in accounts:
        account_queue.put(acc)

    stop_event = threading.Event()
    threads = []

    if choice == "1":
        target_uid = input(f"{Fore.GREEN}Nhập UID mục tiêu (28 ký tự): {Style.RESET_ALL}").strip()
        if not target_uid or len(target_uid) < 10:
            log("UID không hợp lệ.", "error")
            return
        try:
            num_threads = int(input(f"{Fore.GREEN}Số luồng (1-20): {Style.RESET_ALL}") or "3")
        except ValueError:
            num_threads = 3
        num_threads = min(max(1, num_threads), 20)

        log(f"Bắt đầu spam với {num_threads} luồng.", "info")
        for i in range(num_threads):
            t = threading.Thread(target=worker_spam, args=(i, account_queue, target_uid, stop_event))
            t.daemon = True
            t.start()
            threads.append(t)
            time.sleep(0.1)

    elif choice == "2":
        # Chức năng này hữu ích khi bạn đã dùng tài khoản chính để gửi lời mời
        # đến các tài khoản tạm, và giờ muốn chúng tự động chấp nhận.
        try:
            num_threads = int(input(f"{Fore.GREEN}Số luồng (1-10): {Style.RESET_ALL}") or "1")
        except ValueError:
            num_threads = 1
        num_threads = min(max(1, num_threads), 10)

        log(f"Bắt đầu chấp nhận yêu cầu với {num_threads} luồng.", "info")
        for i in range(num_threads):
            t = threading.Thread(target=worker_accept, args=(i, account_queue, stop_event))
            t.daemon = True
            t.start()
            threads.append(t)
            time.sleep(0.1)
    else:
        log("Lựa chọn không hợp lệ.", "error")
        return

    try:
        while any(t.is_alive() for t in threads):
            time.sleep(1)
    except KeyboardInterrupt:
        log("\nDừng theo yêu cầu.", "warn")
        stop_event.set()
        for t in threads:
            t.join(timeout=2)
        log("Đã dừng tool.", "info")


if __name__ == "__main__":
    main()