#!/usr/bin/env python3
# =====================================================================
# LOCKET SEND FR v1.1 — Login + gửi N lần FR mỗi account
# =====================================================================
# Tính năng mới so với v1.0:
#   - --times-per-account / --times : gửi N lần FR mỗi account
#   - --delay-between-sends         : delay giữa các lần gửi trong cùng account
#   - Report dạng "6/6", "5/6" thay vì True/False
#   - Cảnh báo anti-spam khi times > 1
#   - Check token trước mỗi lần gửi (tránh gửi khi token sắp hết)
#
# Ví dụ:
#   python3 locket_send_fr.py --flow send --target UID --token TOKEN \
#       --times 6 --delay-between-sends 1.5 --create-for-temp
#   → 3 accounts × 6 lần = 18 lần gửi FR
# =====================================================================

import argparse
import base64
import json
import random
import string
import sys
import time
import urllib3
import requests
from colorama import Fore, Style, init
from locketlam import LocketClient
from locketlam.exceptions import AuthenticationError

init(autoreset=True)
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

# ==================== DEFAULTS ====================
DEFAULTS = {
    "accounts_file": "accounts.txt",
    "report_file": "check_report.txt",
    "api_url": "https://api.locketcamera.com",
    "timeout": 20,
    "delay": 2.0,                    # giữa các account
    "delay_between_sends": 1.0,      # giữa các lần gửi trong 1 account
    "flow": "full",
    "times_per_account": 1,          # ← MỚI
    "max_finalize_retries": 5,
    "finalize_retry_delay": 1.5,
    "send_max_retries": 4,
    "send_retry_backoff": (3, 8, 15, 25),
    "create_for_temp": False,
    "username_length": 10,
    "first_name": "Locket",
    "emoji_pool": ['😀','😂','😍','🥰','😊','😎','🤩','💖','🔥','⭐',
                   '🌟','✨','🎉','🎈','🌈','🍀','🌺','🌸','🎸','🎮'],
    "user_agent": "com.locket.Locket/1.121.1 iPhone/18.2 hw/iPhone12_1",
}
# ===================================================


# ==================== LOGGING ====================
def log(msg, level="info"):
    colors = {
        "info": Fore.CYAN, "ok": Fore.GREEN, "err": Fore.RED,
        "warn": Fore.YELLOW, "title": Fore.MAGENTA, "dim": Fore.WHITE,
    }
    c = colors.get(level, Fore.WHITE)
    print(f"{c}{msg}{Style.RESET_ALL}")
    sys.stdout.flush()
# ===================================================


# ==================== UTILS ====================
def decode_jwt_payload(token):
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        pad = "=" * (-len(parts[1]) % 4)
        return json.loads(base64.urlsafe_b64decode(parts[1] + pad))
    except Exception:
        return None


def token_remaining(token):
    payload = decode_jwt_payload(token)
    if not payload:
        return None
    exp = payload.get("exp")
    return (exp - int(time.time())) if exp else None


def load_accounts(filepath):
    accounts = []
    try:
        with open(filepath, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and ":" in line and not line.startswith("#"):
                    email, pw = line.split(":", 1)
                    accounts.append((email.strip(), pw.strip()))
    except FileNotFoundError:
        log(f"Không tìm thấy {filepath}", "err")
        return []
    return accounts


def generate_username(length=10):
    """Username bắt đầu bằng CHỮ CÁI (giảm 'Invalid username')."""
    first = random.choice(string.ascii_lowercase)
    rest = ''.join(random.choices(string.ascii_lowercase + string.digits,
                                   k=max(0, length - 1)))
    return first + rest
# ===================================================


# ==================== API HELPERS ====================
def extract_id_token(client):
    if not hasattr(client, "session"):
        return None
    for attr in ("id_token", "idToken", "_id_token", "token", "_token"):
        val = getattr(client.session, attr, None)
        if val and isinstance(val, str) and val.count(".") == 2:
            return val
    if hasattr(client.session, "__dict__"):
        for v in client.session.__dict__.values():
            if isinstance(v, str) and v.count(".") == 2 and len(v) > 500:
                return v
    return None


def api_call(endpoint, id_token, appcheck, payload, method="POST",
             timeout=20, max_retries=3, retry_backoff=(3, 8, 15)):
    """Gọi API có retry cho 502/503/504 và lỗi mạng."""
    headers = {
        "Host": "api.locketcamera.com",
        "Authorization": f"Bearer {id_token}",
        "X-Firebase-AppCheck": appcheck,
        "Content-Type": "application/json",
        "Accept": "*/*",
        "User-Agent": DEFAULTS["user_agent"],
    }
    url = f"{DEFAULTS['api_url']}{endpoint}"
    last_err = None

    for attempt in range(1, max_retries + 1):
        try:
            if method == "POST":
                r = requests.post(url, headers=headers, json=payload,
                                  timeout=timeout, verify=False)
            else:
                r = requests.get(url, headers=headers, timeout=timeout,
                                 verify=False)

            if r.status_code in (502, 503, 504) and attempt < max_retries:
                delay = retry_backoff[min(attempt - 1, len(retry_backoff) - 1)]
                log(f"      ↻ HTTP {r.status_code}, retry sau {delay}s "
                    f"({attempt}/{max_retries})", "warn")
                time.sleep(delay)
                continue

            try:
                return r.status_code, r.json(), attempt
            except Exception:
                return r.status_code, r.text, attempt

        except requests.exceptions.RequestException as e:
            last_err = str(e)
            if attempt < max_retries:
                delay = retry_backoff[min(attempt - 1, len(retry_backoff) - 1)]
                log(f"      ↻ Lỗi mạng: {str(e)[:80]} — retry sau {delay}s "
                    f"({attempt}/{max_retries})", "warn")
                time.sleep(delay)
                continue
            return None, last_err, attempt

    return None, last_err or "max_retries", max_retries
# ===================================================


# ==================== FINALIZE ====================
def finalize_profile(id_token, appcheck, timeout=20,
                     username_length=10,
                     first_name=None, last_name=None):
    """Gọi /finalizeTemporaryUser. Trả dict result."""
    if first_name is None:
        first_name = DEFAULTS["first_name"]
    username = generate_username(username_length)
    if last_name is None:
        last_name = ' '.join(random.choices(DEFAULTS["emoji_pool"], k=5))

    payload = {
        "data": {
            "username": username,
            "last_name": last_name,
            "require_username": True,
            "first_name": first_name,
        }
    }

    status, data, _ = api_call(
        "/finalizeTemporaryUser", id_token, appcheck, payload,
        timeout=timeout, max_retries=2, retry_backoff=(2, 5),
    )

    if status is None or not isinstance(data, dict):
        return {"result": "error", "username": None,
                "last_name": last_name, "raw": data}

    result = data.get("result", {}) or {}

    # >>> INSIGHT: response data.user_uid = SUCCESS <<<
    if isinstance(result.get("data"), dict) and result["data"].get("user_uid"):
        return {"result": "success", "username": username,
                "last_name": last_name, "raw": data}

    if result.get("status") == 200:
        return {"result": "success", "username": username,
                "last_name": last_name, "raw": data}

    errors = result.get("errors") or []
    err_text = " ".join(str(e) for e in errors).lower() if errors else str(data).lower()

    if "invalid username" in err_text:
        return {"result": "invalid_username", "username": username,
                "last_name": last_name, "raw": data}
    if "already" in err_text or "finalized" in err_text:
        return {"result": "already", "username": username,
                "last_name": last_name, "raw": data}

    return {"result": "error", "username": None,
            "last_name": last_name, "raw": data}
# ===================================================


# ==================== SEND FRIEND REQUEST ====================
def send_friend_request_once(id_token, appcheck, target_uid, timeout=20,
                             create_for_temp=False):
    """Gửi 1 FR. Trả {'ok', 'status', 'raw', 'attempts'}."""
    payload = {
        "data": {
            "user_uid": target_uid,
            "source": "signUp",
            "platform": "iOS",
            "messenger": "Messages",
            "invite_variant": {
                "value": "1002",
                "@type": "type.googleapis.com/google.protobuf.Int64Value",
            },
            "share_history_eligible": True,
            "rollcall": False,
            "prompted_reengagement": False,
            "create_ofr_for_temp_users": create_for_temp,
            "get_reengagement_status": False,
        }
    }
    status, data, attempts = api_call(
        "/sendFriendRequest", id_token, appcheck, payload,
        timeout=timeout,
        max_retries=DEFAULTS["send_max_retries"],
        retry_backoff=DEFAULTS["send_retry_backoff"],
    )
    return {
        "ok": status == 200,
        "status": status,
        "raw": data,
        "attempts": attempts,
    }


def send_multiple_fr(id_token, appcheck, target_uid, times,
                     delay_between, timeout, create_for_temp):
    """
    Gửi `times` lần FR, cách nhau `delay_between` giây.
    Trả list các dict {'ok', 'status', 'attempts'}.
    """
    results = []
    for i in range(1, times + 1):
        # Check token trước mỗi lần gửi
        if (token_remaining(appcheck) or 0) < 60:
            log(f"    ⚠ Token sắp hết — dừng gửi thêm ở lần {i}", "warn")
            break

        r = send_friend_request_once(
            id_token, appcheck, target_uid,
            timeout=timeout, create_for_temp=create_for_temp,
        )
        results.append(r)

        if r["ok"]:
            extra = "" if r["attempts"] == 1 else f" (retry {r['attempts']-1} lần)"
            log(f"    [{i}/{times}] ✓ OK{extra}", "ok")
        else:
            log(f"    [{i}/{times}] ✗ HTTP {r['status']} "
                f"(sau {r['attempts']} lần thử) — {str(r['raw'])[:80]}", "err")

        # Delay giữa các lần gửi (không delay sau lần cuối)
        if i < times:
            time.sleep(delay_between)

    return results
# ===================================================


# ==================== PROCESS 1 ACCOUNT ====================
def process_account(email, password, index, total, flow, target_uid,
                    appcheck, opts):
    log(f"\n{'=' * 65}", "title")
    log(f"[{index}/{total}] {email}", "title")

    report = {
        "email": email,
        "flow": flow,
        "login_ok": False,
        "uid": None,
        "finalize_result": None,
        "finalize_username": None,
        # SEND fields:
        "send_total": 0,        # số lần gửi theo config
        "send_success": 0,      # số lần HTTP 200
        "send_failed": 0,       # số lần fail
        "send_ok": None,        # True nếu tất cả thành công
        "errors": [],
    }

    # --- 1. LOGIN ---
    try:
        client = LocketClient(session_path=None)
        client.set_device(auto_emulate=False, appcheck_token=appcheck)
        client.login(email, password)
        report["login_ok"] = True
        log("  ✓ Đăng nhập OK", "ok")
    except AuthenticationError as e:
        log(f"  ✗ Sai mật khẩu / login fail: {str(e)[:100]}", "err")
        report["errors"].append(f"auth: {str(e)[:80]}")
        return report
    except Exception as e:
        log(f"  ✗ Lỗi login: {str(e)[:120]}", "err")
        report["errors"].append(f"login: {str(e)[:80]}")
        return report

    report["uid"] = getattr(client.session, "uid", None)
    if report["uid"]:
        log(f"  • UID: {report['uid']}", "info")

    id_token = extract_id_token(client)
    if not id_token:
        log("  ✗ Không lấy được idToken từ session", "err")
        report["errors"].append("no_id_token")
        return report

    # --- 2. FLOW login: dừng ---
    if flow == "login":
        return report

    # --- 3. FINALIZE ---
    if flow in ("finalize", "full"):
        log(f"  → Finalize profile (max {opts['max_finalize_retries']} lần)...", "info")
        finalize_ok = False
        last_result = None

        for attempt in range(1, opts["max_finalize_retries"] + 1):
            r = finalize_profile(
                id_token, appcheck, opts["timeout"],
                username_length=opts["username_length"],
            )
            last_result = r

            if r["result"] in ("success", "already"):
                report["finalize_result"] = r["result"]
                report["finalize_username"] = r["username"]
                log(f"  ✓ Finalize {r['result']} — username: {r['username']}", "ok")
                finalize_ok = True
                break

            if r["result"] == "invalid_username":
                log(f"  ⚠ Lần {attempt}: Invalid username — thử lại", "warn")
                time.sleep(opts["finalize_retry_delay"])
                continue

            log(f"  ⚠ Lần {attempt}: Lỗi finalize — {str(r['raw'])[:100]}", "warn")
            time.sleep(opts["finalize_retry_delay"])

        if not finalize_ok:
            report["finalize_result"] = last_result["result"] if last_result else "error"
            report["errors"].append("finalize_failed")
            log("  ✗ Finalize THẤT BẠI — account có thể vẫn là temp user", "err")

    # --- 4. GỬI FR (lặp N lần) ---
    if flow in ("send", "full"):
        if not target_uid:
            log("  ⚠ Không có target UID — bỏ qua gửi FR", "warn")
            report["errors"].append("no_target")
            return report

        times = opts["times_per_account"]
        cf = opts["create_for_temp"]
        delay_bs = opts["delay_between_sends"]

        log(f"  → Gửi {times} FR tới {target_uid[:12]}... "
            f"(create_for_temp={cf}, delay={delay_bs}s)", "info")

        send_results = send_multiple_fr(
            id_token, appcheck, target_uid, times,
            delay_between=delay_bs,
            timeout=opts["timeout"],
            create_for_temp=cf,
        )

        ok_count = sum(1 for r in send_results if r["ok"])
        total = len(send_results)
        report["send_total"] = total
        report["send_success"] = ok_count
        report["send_failed"] = total - ok_count
        report["send_ok"] = (ok_count == total and total > 0)

        pct = (ok_count / total * 100) if total else 0
        level = "ok" if ok_count == total else ("warn" if ok_count > 0 else "err")
        log(f"  → Kết quả: {ok_count}/{total} thành công ({pct:.0f}%)", level)

        if total < times:
            report["errors"].append(f"token_expired_early:{total}/{times}")

    return report
# ===================================================


# ==================== REPORT ====================
def save_report(reports, path, target_uid, appcheck, flow, opts):
    rem = token_remaining(appcheck) or 0
    with open(path, "w", encoding="utf-8") as f:
        f.write(f"# LOCKET SEND FR REPORT — {time.strftime('%Y-%m-%d %H:%M:%S')}\n")
        f.write(f"# Flow: {flow}\n")
        f.write(f"# Target UID: {target_uid}\n")
        f.write(f"# Times per account: {opts['times_per_account']}\n")
        f.write(f"# Delay between sends: {opts['delay_between_sends']}s\n")
        f.write(f"# create_for_temp_users: {opts['create_for_temp']}\n")
        f.write(f"# Token remaining: {rem}s\n\n")

        for r in reports:
            f.write("=" * 65 + "\n")
            f.write(f"EMAIL         : {r['email']}\n")
            f.write(f"LOGIN         : {'OK' if r['login_ok'] else 'FAIL'}\n")
            f.write(f"UID           : {r['uid']}\n")
            f.write(f"FINALIZE      : {r['finalize_result']}\n")
            f.write(f"USERNAME      : {r['finalize_username']}\n")
            if r["send_total"] > 0:
                f.write(f"SEND FR       : {r['send_success']}/{r['send_total']}\n")
                f.write(f"SEND FAILED   : {r['send_failed']}\n")
            else:
                f.write(f"SEND FR       : (không chạy)\n")
            if r["errors"]:
                f.write(f"ERRORS        : {r['errors']}\n")
            f.write("\n")


def print_summary(reports, flow, times_per_account):
    n = len(reports)
    ok_login = sum(1 for r in reports if r["login_ok"])
    ok_final = sum(1 for r in reports
                   if r["finalize_result"] in ("success", "already"))
    total_attempts = sum(r["send_total"] for r in reports)
    total_success = sum(r["send_success"] for r in reports)
    total_failed = sum(r["send_failed"] for r in reports)
    accs_with_send = sum(1 for r in reports if r["send_total"] > 0)

    log("\n" + "=" * 65, "title")
    log(f"TỔNG KẾT: {n} tài khoản — flow '{flow}'", "title")
    log(f"  • Login OK      : {ok_login}/{n}", "info")

    if flow in ("finalize", "full"):
        log(f"  • Finalize OK   : {ok_final}/{n}", "info")

    if flow in ("send", "full"):
        log(f"  • Account có gửi FR : {accs_with_send}/{n}", "info")
        log(f"  • Tổng lượt gửi     : {total_attempts} "
            f"({times_per_account} lần/acc × {accs_with_send} acc)", "info")
        log(f"  • Gửi FR thành công : {total_success}/{total_attempts}", "ok")
        if total_failed > 0:
            log(f"  • Gửi FR thất bại   : {total_failed}/{total_attempts}", "err")

    # Cảnh báo
    if flow == "full" and ok_final < ok_login:
        log("\n⚠ Có account chưa finalize — FR có thể không hiển thị", "warn")
        log("  Gợi ý: thử --create-for-temp để force FR cho temp user", "info")

    if flow in ("send", "full") and total_failed > 0:
        log(f"\n⚠ {total_failed} lần gửi thất bại — gợi ý:", "warn")
        log("  - Tăng --send-max-retries (mặc định 4)", "info")
        log("  - Tăng --delay-between-sends nếu bị rate limit", "info")
        log("  - Kiểm tra token AppCheck còn hạn không", "info")

    if times_per_account > 1:
        log(f"\n⚠ Bạn đã gửi {times_per_account} lần/account tới CÙNG 1 target", "warn")
        log("  Locket có thể:", "info")
        log("    - Dedupe (chỉ lần đầu có hiệu lực)", "info")
        log("    - Rate limit account", "info")
        log("    - Flag spam → ban account", "info")
        log("  Nên verify từ phía target xem FR có thực sự tăng đúng không", "info")
# ===================================================


# ==================== CLI PARSER ====================
def build_arg_parser():
    p = argparse.ArgumentParser(
        description="Locket auto login + gửi N lần friend request",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Ví dụ:
  # 3 accounts × 6 lần gửi = 18 lần
  python3 locket_send_fr.py --flow send --target UID --token TOKEN \\
      --times 6 --delay-between-sends 1.5 --create-for-temp

  # Full flow (login + finalize + send) với 3 lần/account
  python3 locket_send_fr.py --flow full --target UID --token TOKEN --times 3

  # Chỉ login
  python3 locket_send_fr.py --flow login --token TOKEN

Flows:
  login     : chỉ đăng nhập
  send      : đăng nhập + gửi FR (không finalize) — NHANH, dùng với --create-for-temp
  finalize  : đăng nhập + finalize
  full      : đăng nhập + finalize + gửi FR — chậm nhưng chắc
""")

    p.add_argument("--flow", choices=["login", "send", "finalize", "full"],
                   default=None, help="Luồng xử lý")
    p.add_argument("--target", type=str, default=None,
                   help="UID người nhận friend request")
    p.add_argument("--token", type=str, default=None,
                   help="Firebase AppCheck token (bắt buộc)")
    p.add_argument("--accounts", type=str, default=None,
                   help=f"File accounts (default: {DEFAULTS['accounts_file']})")
    p.add_argument("--report", type=str, default=None,
                   help=f"File report (default: {DEFAULTS['report_file']})")
    p.add_argument("--delay", type=float, default=None,
                   help="Delay giữa các account (giây, default 2.0)")
    p.add_argument("--times-per-account", "--times", type=int,
                   default=None, dest="times_per_account",
                   help="Số lần gửi FR mỗi account (default: 1)")
    p.add_argument("--delay-between-sends", type=float, default=None,
                   help="Delay giữa các lần gửi trong cùng account (giây, default 1.0)")
    p.add_argument("--timeout", type=int, default=None,
                   help="Timeout mỗi request (giây, default 20)")
    p.add_argument("--max-finalize-retries", type=int, default=None)
    p.add_argument("--username-length", type=int, default=None)
    p.add_argument("--create-for-temp", action="store_true", default=None,
                   help="Đặt create_ofr_for_temp_users=True (gửi FR được cả từ temp user)")
    p.add_argument("--no-confirm", action="store_true",
                   help="Bỏ qua prompt xác nhận")
    return p
# ===================================================


# ==================== INTERACTIVE MENU ====================
def interactive_menu():
    log("\n╔═══════════════════════════════════════════════════════╗", "title")
    log("║      LOCKET SEND FR v1.1 — Interactive Mode           ║", "title")
    log("╚═══════════════════════════════════════════════════════╝", "title")
    log("\nChọn flow:", "info")
    log("  1. login     — chỉ đăng nhập", "dim")
    log("  2. send      — đăng nhập + gửi FR (không finalize)", "dim")
    log("  3. finalize  — đăng nhập + finalize", "dim")
    log("  4. full      — đăng nhập + finalize + gửi FR", "dim")

    mapping = {"1": "login", "2": "send", "3": "finalize", "4": "full"}
    while True:
        choice = input("Chọn [1-4, mặc định 4]: ").strip() or "4"
        if choice in mapping:
            flow = mapping[choice]
            break
        log("Lựa chọn không hợp lệ", "err")

    token = input("AppCheck token: ").strip()

    target = ""
    times = 1
    delay_bs = DEFAULTS["delay_between_sends"]
    create_for_temp = False

    if flow in ("send", "full"):
        target = input("Target UID: ").strip()

        times_s = input(f"Số lần gửi FR MỖI account [1]: ").strip()
        try:
            times = int(times_s) if times_s else 1
            if times < 1:
                raise ValueError
        except ValueError:
            log("Giá trị không hợp lệ → dùng 1", "warn")
            times = 1

        delay_bs_s = input(f"Delay giữa các lần gửi (giây) "
                           f"[{DEFAULTS['delay_between_sends']}]: ").strip()
        try:
            delay_bs = float(delay_bs_s) if delay_bs_s else DEFAULTS["delay_between_sends"]
            if delay_bs < 0:
                raise ValueError
        except ValueError:
            log("Giá trị không hợp lệ → dùng mặc định", "warn")
            delay_bs = DEFAULTS["delay_between_sends"]

        ct = input("Force FR cho temp user? (y/N): ").strip().lower()
        create_for_temp = ct == "y"

    acc_file = input(f"File accounts [{DEFAULTS['accounts_file']}]: ").strip() \
        or DEFAULTS["accounts_file"]
    delay_s = input(f"Delay giữa account (giây) [{DEFAULTS['delay']}]: ").strip()
    try:
        delay = float(delay_s) if delay_s else DEFAULTS["delay"]
    except ValueError:
        delay = DEFAULTS["delay"]

    return {
        "flow": flow, "token": token, "target": target,
        "accounts": acc_file, "delay": delay,
        "report": DEFAULTS["report_file"],
        "timeout": DEFAULTS["timeout"],
        "times_per_account": times,
        "delay_between_sends": delay_bs,
        "max_finalize_retries": DEFAULTS["max_finalize_retries"],
        "username_length": DEFAULTS["username_length"],
        "create_for_temp": create_for_temp,
    }
# ===================================================


# ==================== MAIN ====================
def main():
    parser = build_arg_parser()
    args = parser.parse_args()

    # Nếu không có args → interactive
    if args.flow is None and args.token is None:
        cfg = interactive_menu()
    else:
        if not args.token:
            log("Thiếu --token", "err")
            return
        if not args.flow:
            log("Thiếu --flow (login|send|finalize|full)", "err")
            return
        if args.flow in ("send", "full") and not args.target:
            log(f"Flow '{args.flow}' yêu cầu --target UID", "err")
            return

        times = args.times_per_account if args.times_per_account is not None \
            else DEFAULTS["times_per_account"]
        if times < 1:
            log("--times-per-account phải >= 1", "err")
            return

        delay_bs = args.delay_between_sends if args.delay_between_sends is not None \
            else DEFAULTS["delay_between_sends"]
        if delay_bs < 0:
            log("--delay-between-sends phải >= 0", "err")
            return

        cfg = {
            "flow": args.flow,
            "token": args.token,
            "target": (args.target or "").strip(),
            "accounts": args.accounts or DEFAULTS["accounts_file"],
            "report": args.report or DEFAULTS["report_file"],
            "delay": args.delay if args.delay is not None else DEFAULTS["delay"],
            "timeout": args.timeout or DEFAULTS["timeout"],
            "times_per_account": times,
            "delay_between_sends": delay_bs,
            "max_finalize_retries": args.max_finalize_retries
                or DEFAULTS["max_finalize_retries"],
            "username_length": args.username_length
                or DEFAULTS["username_length"],
            "create_for_temp": args.create_for_temp
                if args.create_for_temp is not None
                else DEFAULTS["create_for_temp"],
        }

    # Validate token
    if len(cfg["token"]) < 100:
        log("Token AppCheck quá ngắn hoặc không hợp lệ", "err")
        return
    rem = token_remaining(cfg["token"])
    if rem is None or rem <= 0:
        log("Token hết hạn hoặc không phải JWT hợp lệ", "err")
        return

    # Hiển thị config
    log("\n" + "=" * 65, "title")
    log(f"FLOW       : {cfg['flow']}", "info")
    log(f"Token      : còn {rem // 60}p {rem % 60}s", "info")
    if cfg["target"]:
        log(f"Target UID : {cfg['target']}", "info")
    log(f"Accounts   : {cfg['accounts']}", "info")
    log(f"Delay acc  : {cfg['delay']}s", "info")
    log(f"Timeout    : {cfg['timeout']}s/request", "info")
    if cfg["flow"] in ("finalize", "full"):
        log(f"Finalize   : max {cfg['max_finalize_retries']} retries, "
            f"username_length={cfg['username_length']}", "info")
    if cfg["flow"] in ("send", "full"):
        log(f"Lần/acc    : {cfg['times_per_account']}", "warn")
        log(f"Delay send : {cfg['delay_between_sends']}s", "info")
        log(f"create_for_temp: {cfg['create_for_temp']}", "info")

    # Load accounts
    accounts = load_accounts(cfg["accounts"])
    if not accounts:
        log(f"Không có account trong {cfg['accounts']}", "err")
        return
    log(f"Tải {len(accounts)} tài khoản", "ok")

    # Ước lượng thời gian
    if cfg["flow"] in ("send", "full"):
        estimated_sends = len(accounts) * cfg["times_per_account"]
        est_time = (len(accounts) * cfg["delay"]
                    + estimated_sends * cfg["delay_between_sends"]
                    + estimated_sends * 2)  # 2s overhead mỗi request
        log(f"Ước lượng thời gian: ~{est_time:.0f}s "
            f"({est_time / 60:.1f} phút) cho {estimated_sends} lần gửi", "dim")

        if cfg["times_per_account"] > 1:
            log(f"\n⚠ LƯU Ý: {cfg['times_per_account']} lần/acc tới cùng 1 target",
                "warn")
            log("  → Locket có thể dedupe hoặc flag spam", "info")

    # Confirm
    if not args.no_confirm:
        try:
            input(f"\n{Fore.YELLOW}Bắt đầu? Nhấn Enter... "
                  f"(Ctrl+C để huỷ){Style.RESET_ALL}")
        except KeyboardInterrupt:
            log("\nĐã huỷ.", "warn")
            return

    # Run
    reports = []
    start = time.time()
    try:
        for i, (email, pw) in enumerate(accounts, 1):
            if (token_remaining(cfg["token"]) or 0) < 60:
                log("\n⚠ Token sắp hết hạn — dừng an toàn", "warn")
                break

            r = process_account(
                email, pw, i, len(accounts), cfg["flow"],
                cfg["target"], cfg["token"], cfg,
            )
            reports.append(r)

            if i < len(accounts):
                time.sleep(cfg["delay"])
    except KeyboardInterrupt:
        log("\nDừng theo yêu cầu — vẫn ghi report", "warn")

    elapsed = time.time() - start
    log(f"\nThời gian chạy: {elapsed:.1f}s", "info")

    # Report
    log(f"\nGhi report → {cfg['report']}", "info")
    save_report(reports, cfg["report"], cfg["target"], cfg["token"],
                cfg["flow"], cfg)
    print_summary(reports, cfg["flow"], cfg["times_per_account"])


if __name__ == "__main__":
    main()
# =====================================================================