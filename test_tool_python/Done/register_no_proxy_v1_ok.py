# register_no_proxy_v1_ok.py

import requests
import random
import string
import time
import os
import sys
import json
import base64
import urllib3
from colorama import Fore, Style, init

init(autoreset=True)
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

# ==================== CẤU HÌNH ====================
API_URL = "https://api.locketcamera.com/createAccountWithEmailPassword"
REQUEST_TIMEOUT = 25

# Delay giữa các lần đăng ký (giây) — tránh rate limit
DELAY_MIN = 3.0
DELAY_MAX = 6.0

# Tự dừng khi token còn ít hơn X giây (tránh bị 401 giữa chừng)
TOKEN_STOP_THRESHOLD = 300  # 5 phút

# File lưu kết quả
ACCOUNTS_FILE = "accounts.txt"

# Header mô phỏng iOS (giữ nguyên từ tool gốc)
BASE_HEADERS = {
    "Host": "api.locketcamera.com",
    "Accept": "*/*",
    "baggage": "sentry-environment=production,sentry-public_key=78fa64317f434fd89d9cc728dd168f50,sentry-release=com.locket.Locket%401.121.1%2B1,sentry-trace_id=2cdda588ea0041ed93d052932b127a3e",
    "Accept-Language": "vi-VN,vi;q=0.9",
    "sentry-trace": "2cdda588ea0041ed93d052932b127a3e-a3e2ba7a095d4f9d-0",
    "User-Agent": "com.locket.Locket/1.121.1 iPhone/18.2 hw/iPhone12_1",
    "Firebase-Instance-ID-Token": "d7ChZwJHhEtsluXwXxbjmj:APA91bFoMIgxwf-2tmY9QLy82lKMEWL6S4d8vb9ctY3JxLLTQB1k6312TcgtqJjWFhQVz_J4wIFvE0Kfroztu1vbZDOFc65s0vvj68lNJM4XuJg1onEODiBG3r7YGrQLiHkBV1gEoJ5f",
    "Connection": "keep-alive",
    "Content-Type": "application/json",
}
# ===================================================


def log(msg, level="info"):
    colors = {"info": Fore.CYAN, "ok": Fore.GREEN, "err": Fore.RED, "warn": Fore.YELLOW}
    c = colors.get(level, Fore.WHITE)
    print(f"{c}[{time.strftime('%H:%M:%S')}] {msg}{Style.RESET_ALL}")
    sys.stdout.flush()


def decode_jwt_payload(token):
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        pad = "=" * (-len(parts[1]) % 4)
        return json.loads(base64.urlsafe_b64decode(parts[1] + pad))
    except Exception:
        return None


def check_token(token):
    """Kiểm tra token còn hạn không. Trả về số giây còn lại hoặc None nếu hỏng."""
    payload = decode_jwt_payload(token)
    if not payload:
        log("Token không decode được.", "err")
        return None
    exp = payload.get("exp")
    if not exp:
        log("Token thiếu trường exp.", "err")
        return None
    remaining = exp - int(time.time())
    if remaining <= 0:
        log(f"Token ĐÃ HẾT HẠN {abs(remaining)//60} phút trước.", "err")
        return None
    return remaining


def random_email():
    """Email ngẫu nhiên. Domain example.com không tồn tại nhưng Locket không gửi mail
    vì client_email_verif=True, nên vẫn dùng được."""
    local = "".join(random.choices(string.ascii_lowercase + string.digits, k=18))
    return f"{local}@example.com"


def random_password():
    return "Zl" + "".join(random.choices(string.ascii_letters + string.digits, k=12))


def random_client_token():
    return "".join(random.choices("0123456789abcdef", k=40))


def register_one(token, index, total):
    """Tạo 1 tài khoản. Trả về (email, password) nếu OK, ngược lại trả về string lỗi."""
    email = random_email()
    password = random_password()

    headers = BASE_HEADERS.copy()
    headers["X-Firebase-AppCheck"] = token

    payload = {
        "data": {
            "email": email,
            "password": password,
            "client_email_verif": True,
            "client_token": random_client_token(),
            "platform": "ios",
        }
    }

    try:
        r = requests.post(
            API_URL,
            headers=headers,
            json=payload,
            timeout=REQUEST_TIMEOUT,
            verify=False,
        )

        if r.status_code == 200:
            data = r.json()
            if data.get("result", {}).get("status") == 200:
                log(f"[{index}/{total}] ✓ {email}", "ok")
                return (email, password)
            log(f"[{index}/{total}] ✗ Phản hồi lạ: {str(data)[:120]}", "err")
            return "other"

        if r.status_code == 401:
            log(f"[{index}/{total}] ✗ 401 UNAUTHENTICATED — token bị từ chối.", "err")
            return "token_dead"
        if r.status_code == 403:
            log(f"[{index}/{total}] ✗ 403 Forbidden — token sai.", "err")
            return "token_dead"
        if r.status_code == 429:
            log(f"[{index}/{total}] ⚠ 429 Rate-limit — chờ lâu hơn.", "warn")
            return "rate_limit"
        if r.status_code >= 500:
            log(f"[{index}/{total}] ⚠ HTTP {r.status_code} server lỗi — thử lại.", "warn")
            return "server_err"

        log(f"[{index}/{total}] ✗ HTTP {r.status_code}: {r.text[:100]}", "err")
        return "other"

    except requests.exceptions.Timeout:
        log(f"[{index}/{total}] ✗ Timeout.", "err")
        return "other"
    except requests.exceptions.RequestException as e:
        log(f"[{index}/{total}] ✗ Lỗi mạng: {str(e)[:80]}", "err")
        return "other"
    except Exception as e:
        log(f"[{index}/{total}] ✗ Lỗi: {e}", "err")
        return "other"


def main():
    print(f"{Fore.CYAN}╔═══════════════════════════════════════════════════════╗")
    print(f"║     LOCKET REGISTER — NO PROXY — v2.0                ║")
    print(f"╚═══════════════════════════════════════════════════════╝{Style.RESET_ALL}")

    # 1. Token
    print(f"\n{Fore.YELLOW}[1] Dán Firebase AppCheck Token:{Style.RESET_ALL}")
    token = input(f"{Fore.GREEN}Token: {Style.RESET_ALL}").strip()
    if not token:
        log("Token trống. Thoát.", "err")
        return

    remaining = check_token(token)
    if remaining is None:
        log("Token không hợp lệ. Thoát.", "err")
        return
    log(f"Token OK. Còn {remaining//60} phút {remaining%60} giây.", "ok")
    if remaining < TOKEN_STOP_THRESHOLD:
        log(f"Token chỉ còn {remaining}s — quá ngắn để chạy. Hãy lấy token mới.", "err")
        return

    # 2. Số lượng cần tạo
    print(f"\n{Fore.YELLOW}[2] Số tài khoản muốn tạo:{Style.RESET_ALL}")
    try:
        total = int(input(f"{Fore.GREEN}Số lượng (mặc định 10): {Style.RESET_ALL}") or "10")
    except ValueError:
        total = 10

    # 3. Delay
    print(f"\n{Fore.YELLOW}[3] Delay giữa các lần đăng ký (giây):{Style.RESET_ALL}")
    try:
        delay = float(input(f"{Fore.GREEN}Delay trung bình (mặc định {DELAY_MIN}-{DELAY_MAX}): {Style.RESET_ALL}") or "0")
    except ValueError:
        delay = 0
    if delay <= 0:
        dmin, dmax = DELAY_MIN, DELAY_MAX
    else:
        dmin = max(1.0, delay * 0.7)
        dmax = delay * 1.3

    log(f"Bắt đầu. Sẽ tạo {total} tài khoản, delay {dmin:.1f}-{dmax:.1f}s.", "info")
    log(f"Token sẽ hết hạn sau ~{remaining//60} phút — tool sẽ tự dừng trước 5 phút.", "info")

    # 4. Vòng lặp chính
    success = 0
    fails = 0
    consecutive_fails = 0
    start_ts = time.time()

    for i in range(1, total + 1):
        # Kiểm tra token trước mỗi lần đăng ký
        rem = check_token(token)
        if rem is None or rem < TOKEN_STOP_THRESHOLD:
            log("Token sắp/đã hết hạn. Dừng an toàn.", "warn")
            break

        result = register_one(token, i, total)

        if isinstance(result, tuple):
            email, pw = result
            # Ghi ngay vào file — tránh mất dữ liệu nếu crash
            with open(ACCOUNTS_FILE, "a", encoding="utf-8") as f:
                f.write(f"{email}:{pw}\n")
            success += 1
            consecutive_fails = 0
        elif result == "token_dead":
            log("Token bị từ chối — dừng.", "err")
            break
        elif result == "rate_limit":
            # Chờ lâu hơn bình thường khi bị 429
            wait = random.uniform(20, 40)
            log(f"Rate-limit → chờ {wait:.0f}s trước khi tiếp tục.", "warn")
            time.sleep(wait)
            fails += 1
            consecutive_fails += 1
        elif result == "server_err":
            fails += 1
            consecutive_fails += 1
        else:
            fails += 1
            consecutive_fails += 1

        # Nếu fail liên tiếp 5 lần → có gì bất thường, nên dừng
        if consecutive_fails >= 5:
            log("5 lần thất bại liên tiếp. Dừng để tránh spam vô ích.", "err")
            break

        # Delay ngẫu nhiên trước lần tiếp theo (trừ lần cuối)
        if i < total and rem > TOKEN_STOP_THRESHOLD + (dmax + 5):
            time.sleep(random.uniform(dmin, dmax))

    elapsed = time.time() - start_ts
    print()
    log(f"===== KẾT THÚC =====", "info")
    log(f"Thành công: {success}  |  Thất bại: {fails}  |  Thời gian: {elapsed:.0f}s", "info")
    log(f"Kết quả lưu tại: {ACCOUNTS_FILE}", "ok")


if __name__ == "__main__":
    main()