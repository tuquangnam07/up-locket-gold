# =====================================================================
# LOCKET CHECK + AUTO FINALIZE - v2.1
# =====================================================================
# Các sửa chữa so với v2.0:
#   ✓ Username LUÔN bắt đầu bằng chữ cái (fix lỗi "Invalid username")
#   ✓ Phân loại response chính xác (status 200 / data-only / errors)
#   ✓ Verify thật qua Worker, retry username nếu worker không thấy
#   ✓ Skip list cho account đã finalize thủ công (như account 1)
#   ✓ Báo cáo rõ: success / already / invalid_username / failed
# =====================================================================

import sys
import time
import json
import base64
import random
import string
import urllib3
import requests
from colorama import Fore, Style, init
from locketlam import LocketClient
from locketlam.exceptions import AuthenticationError, LocketAPIError

init(autoreset=True)
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

# ==================== CẤU HÌNH ====================
FIREBASE_APP_CHECK_TOKEN = "eyJraWQiOiJBNzFLSHciLCJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxOjY0MTAyOTA3NjA4Mzppb3M6Y2M4ZWI0NjI5MGQ2OWIyMzRmYTYwNiIsImF1ZCI6WyJwcm9qZWN0cy82NDEwMjkwNzYwODMiLCJwcm9qZWN0cy9sb2NrZXQtNDI1MmEiXSwicHJvdmlkZXIiOiJkZXZpY2VfY2hlY2tfZGV2aWNlX2lkZW50aWZpY2F0aW9uIiwiaXNzIjoiaHR0cHM6Ly9maXJlYmFzZWFwcGNoZWNrLmdvb2dsZWFwaXMuY29tLzY0MTAyOTA3NjA4MyIsImV4cCI6MTc5NjAwODQxNSwiaWF0IjoxNzk2MDA0ODE1LCJqdGkiOiJGbllIUXNyN203ZHdCN2t2NGMwOWNhcEpVZFNNUHNpNDBLNS05MnE3WGRZIn0.en3b9eASCgp1PT7L7crVyo9VHZ_Gf25yo-FktaE7K9HXqqxkdqfBuc4HSDFPtTzD5Kl4eDEqm_PBRlsDvJ5zefTN1nAfCTzivjUJhjTw5EkE0DdwcC0R-PBIyEDCeOLzHgrguX6Ng-LX8yZSwvQjd1P_BCopFdeAg4SeCA4YUM4Vj9eSZDJmbaLOtiScVq7isskhtk_ZR95SM3ElQry49IFXDImRj6NexPOPPWXxFpUotIYGX5TKXxLzFuBJntCmOuaV_ahmofOn4nhnEgaaBEnJi_K-kUQo6MGq9B-ejETVEd82qcDXC7XYQyz1dNz1XJ0N8bjfcugy8vvwLVCa2TkG_6D07uBzqGmrklr9kIMUuLZTxK4dPWcCP9tScRXBtzhEjoBQBMGTQC6ZRfCJBRpuccj6C5hGu4ZQqvTj4owPnHYEiRPMx8hgPJVH--GZ8E2BVT0a_7aFxxYehQ_O1QCgfVFwu6f1SDmW5TC4bImtBftnFbn4LI7AZdpSXHA_"  # ← DÁN TOKEN MỚI

ACCOUNTS_FILE = "accounts.txt"
REPORT_FILE = "check_report.txt"
SKIP_FILE = "skip_accounts.txt"      # Danh sách email bỏ qua (account đã finalize thủ công)
TARGET_UID = "HhKOSvr9nhS4wQy1PbPKPTs3Wy52"

PROFILE_WORKER_URL = "https://get-info-locket.tuquangnamht2007.workers.dev"

API_LOCKET_URL = "https://api.locketcamera.com"
REQUEST_TIMEOUT = 20
DELAY_BETWEEN_ACCOUNTS = 2.0

# --- Cấu hình finalize ---
AUTO_FINALIZE = True
DEFAULT_FIRST_NAME = "Locket"
EMOJI_POOL = ['😀','😂','😍','🥰','😊','😎','🤩','💖','🔥','⭐','🌟','✨','🎉','🎈','🌈','🍀','🌺','🌸','🎸','🎮']
USERNAME_LENGTH = 12                 # Tăng lên 12 để giảm trùng
MAX_FINALIZE_ATTEMPTS = 4            # Số lần thử với các username khác nhau
WORKER_VERIFY_ATTEMPTS = 2           # Số lần query worker (mỗi lần cách nhau vài giây)
WORKER_VERIFY_DELAYS = [2, 5]        # Giây chờ giữa các lần worker retry
# ===================================================


def log(msg, level="info"):
    colors = {"info": Fore.CYAN, "ok": Fore.GREEN, "err": Fore.RED,
              "warn": Fore.YELLOW, "title": Fore.MAGENTA}
    c = colors.get(level, Fore.WHITE)
    print(f"{c}{msg}{Style.RESET_ALL}")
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


def token_remaining(token):
    payload = decode_jwt_payload(token)
    if not payload:
        return None
    exp = payload.get("exp")
    return (exp - int(time.time())) if exp else None


def load_accounts(filepath, skip_emails=None):
    """Đọc accounts.txt, bỏ qua các email trong skip_emails."""
    accounts = []
    skip_emails = skip_emails or set()
    try:
        with open(filepath, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                if ":" in line:
                    email, pw = line.split(":", 1)
                    email = email.strip()
                    pw = pw.strip()
                    if email not in skip_emails:
                        accounts.append((email, pw))
    except FileNotFoundError:
        log(f"Không tìm thấy {filepath}", "err")
        return []
    return accounts


def load_skip_list(filepath):
    """Đọc skip_accounts.txt (mỗi dòng một email)."""
    skip = set()
    try:
        with open(filepath, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#"):
                    # Chỉ lấy phần email (bỏ password nếu có)
                    email = line.split(":", 1)[0].strip()
                    skip.add(email)
    except FileNotFoundError:
        pass
    return skip


def extract_id_token(client):
    if not hasattr(client, "session"):
        return None
    for attr in ("id_token", "idToken", "_id_token", "token", "_token"):
        if hasattr(client.session, attr):
            val = getattr(client.session, attr)
            if val and isinstance(val, str) and val.count(".") == 2:
                return val
    if hasattr(client.session, "__dict__"):
        for k, v in client.session.__dict__.items():
            if isinstance(v, str) and v.count(".") == 2 and len(v) > 500:
                return v
    return None


def api_call(endpoint, id_token, payload, method="POST"):
    headers = {
        "Host": "api.locketcamera.com",
        "Authorization": f"Bearer {id_token}",
        "X-Firebase-AppCheck": FIREBASE_APP_CHECK_TOKEN,
        "Content-Type": "application/json",
        "Accept": "*/*",
        "User-Agent": "com.locket.Locket/1.121.1 iPhone/18.2 hw/iPhone12_1",
    }
    try:
        if method == "POST":
            r = requests.post(f"{API_LOCKET_URL}{endpoint}", headers=headers,
                              json=payload, timeout=REQUEST_TIMEOUT, verify=False)
        else:
            r = requests.get(f"{API_LOCKET_URL}{endpoint}", headers=headers,
                             timeout=REQUEST_TIMEOUT, verify=False)
        try:
            return r.status_code, r.json()
        except Exception:
            return r.status_code, r.text
    except requests.exceptions.RequestException as e:
        return None, str(e)


# ==================== FINALIZE PROFILE ====================
def generate_username():
    """Sinh username HỢP LỆ: bắt đầu bằng CHỮ CÁI, sau đó chữ+số."""
    first = random.choice(string.ascii_lowercase)
    rest = ''.join(random.choices(string.ascii_lowercase + string.digits, k=USERNAME_LENGTH - 1))
    return first + rest


def finalize_profile(id_token, username=None, first_name=None):
    """
    Gọi finalizeTemporaryUser. Trả về dict:
      { "outcome": "success" | "already" | "invalid_username" | "error" | "ambiguous",
        "username_used": str,
        "last_name": str,
        "raw": response_dict }
    
    Phân loại "ambiguous": response có user_uid nhưng không có username/status/errors.
    Cần verify thêm bằng worker để quyết định.
    """
    if username is None:
        username = generate_username()
    if first_name is None:
        first_name = DEFAULT_FIRST_NAME

    last_name = ' '.join(random.choices(EMOJI_POOL, k=5))

    headers = {
        "Host": "api.locketcamera.com",
        "Authorization": f"Bearer {id_token}",
        "X-Firebase-AppCheck": FIREBASE_APP_CHECK_TOKEN,
        "Content-Type": "application/json",
        "Accept": "*/*",
        "User-Agent": "com.locket.Locket/1.121.1 iPhone/18.2 hw/iPhone12_1",
    }
    payload = {
        "data": {
            "username": username,
            "last_name": last_name,
            "require_username": True,
            "first_name": first_name,
        }
    }

    try:
        r = requests.post(
            f"{API_LOCKET_URL}/finalizeTemporaryUser",
            headers=headers, json=payload,
            timeout=REQUEST_TIMEOUT, verify=False,
        )
    except Exception as e:
        return {"outcome": "error", "username_used": username,
                "last_name": last_name, "raw": {"exception": str(e)[:200]}}

    if r.status_code != 200:
        return {"outcome": "error", "username_used": username,
                "last_name": last_name,
                "raw": {"http_status": r.status_code, "body": r.text[:200]}}

    try:
        data = r.json()
    except Exception:
        return {"outcome": "error", "username_used": username,
                "last_name": last_name, "raw": {"body": r.text[:200]}}

    result = data.get("result", {})

    # 1. Có lỗi rõ ràng
    errs = result.get("errors") or []
    if errs:
        err_str = " | ".join(str(e) for e in errs)
        if "invalid username" in err_str.lower():
            return {"outcome": "invalid_username", "username_used": username,
                    "last_name": last_name, "raw": data}
        return {"outcome": "error", "username_used": username,
                "last_name": last_name, "raw": data}

    # 2. Status 200 + có username trong response = success thật
    if result.get("status") == 200:
        data_part = result.get("data", {}) or {}
        if data_part.get("username") or data_part.get("user_uid"):
            return {"outcome": "success", "username_used": username,
                    "last_name": last_name, "raw": data}

    # 3. Có data.user_uid nhưng không có username/status = AMBIGUOUS
    #    - Có thể đã finalized trước đó (account 1)
    #    - Có thể Locket nhận nhưng không thực sự lưu username
    #    → Cần verify bằng worker
    data_part = result.get("data", {}) or {}
    if data_part.get("user_uid"):
        return {"outcome": "ambiguous", "username_used": username,
                "last_name": last_name, "raw": data}

    # 4. Có "message" kiểu "already finalized"
    msg = (result.get("message") or data.get("message") or "").lower()
    if "already" in msg or "finalized" in msg:
        return {"outcome": "already", "username_used": username,
                "last_name": last_name, "raw": data}

    # 5. Không rõ
    return {"outcome": "error", "username_used": username,
            "last_name": last_name, "raw": data}


# ==================== VERIFY QUA WORKER ====================
def verify_via_worker(username):
    """
    Query worker Cloudflare để xác nhận username đã được Locket index.
    Trả về dict {"found": bool, "uid": str|None, "attempts": int, "last_error": str}
    """
    for i, delay in enumerate(WORKER_VERIFY_DELAYS[:WORKER_VERIFY_ATTEMPTS]):
        try:
            r = requests.get(
                f"{PROFILE_WORKER_URL}/api/user",
                params={"username": username},
                timeout=15, verify=False,
            )
            if r.status_code == 200:
                data = r.json()
                # Worker trả về có uid → tìm thấy
                uid = (data.get("uid")
                       or (data.get("data") or {}).get("uid")
                       or (data.get("user") or {}).get("uid"))
                if uid:
                    return {"found": True, "uid": uid, "attempts": i + 1, "data": data}
                # Response 200 nhưng không có uid → chưa index
                # Không retry nhanh, chờ delay tiếp
            elif r.status_code == 404:
                pass  # Not found, retry
            else:
                pass
        except Exception:
            pass

        # Chờ trước lần retry kế tiếp (nếu còn)
        if i < WORKER_VERIFY_ATTEMPTS - 1:
            time.sleep(delay)

    return {"found": False, "uid": None, "attempts": WORKER_VERIFY_ATTEMPTS,
            "last_error": "not_found_or_not_indexed"}


# ==================== CHECK 1 ACCOUNT ====================
def check_one_account(email, password, index, total, target_uid=None):
    log(f"\n{'=' * 65}", "title")
    log(f"[{index}/{total}] {email}", "title")

    report = {
        "email": email,
        "ok_login": False,
        "uid": None,
        "finalize_outcome": None,   # "success" | "already" | "failed"
        "final_username": None,
        "first_name": None,
        "last_name": None,
        "worker_confirmed": None,
        "worker_uid": None,
        "send_ok": None,
        "attempts": [],              # Chi tiết từng lần thử
        "errors": [],
    }

    # --- 1. Login ---
    try:
        client = LocketClient(session_path=None)
        client.set_device(auto_emulate=False, appcheck_token=FIREBASE_APP_CHECK_TOKEN)
        client.login(email, password)
        report["ok_login"] = True
        log("  ✓ Đăng nhập thành công", "ok")
    except AuthenticationError as e:
        log(f"  ✗ Đăng nhập thất bại: {e}", "err")
        report["errors"].append(f"login_fail")
        return report
    except Exception as e:
        log(f"  ✗ Lỗi đăng nhập: {str(e)[:120]}", "err")
        report["errors"].append(f"login_error: {str(e)[:80]}")
        return report

    if hasattr(client.session, "uid"):
        report["uid"] = getattr(client.session, "uid", None)
    if report["uid"]:
        log(f"  • UID: {report['uid']}", "info")

    id_token = extract_id_token(client)
    if not id_token:
        log("  ⚠ Không lấy được idToken", "warn")
        report["errors"].append("no_id_token")
        return report

    # --- 2. FINALIZE với retry + worker verify ---
    if AUTO_FINALIZE:
        log("  → Bắt đầu finalize profile...", "info")
        finalize_ok = False
        already_finalized = False

        for attempt in range(1, MAX_FINALIZE_ATTEMPTS + 1):
            new_username = generate_username()
            result = finalize_profile(id_token, username=new_username)
            outcome = result["outcome"]
            used_name = result["username_used"]
            used_last = result["last_name"]

            attempt_info = {
                "attempt": attempt,
                "username": used_name,
                "outcome": outcome,
            }
            report["attempts"].append(attempt_info)

            if outcome == "success":
                log(f"  ✓ Lần {attempt}: Finalize thành công — username: {used_name}", "ok")
                report["finalize_outcome"] = "success"
                report["final_username"] = used_name
                report["first_name"] = DEFAULT_FIRST_NAME
                report["last_name"] = used_last
                finalize_ok = True
                break

            elif outcome == "already":
                log(f"  • Lần {attempt}: Account đã có profile từ trước", "info")
                report["finalize_outcome"] = "already"
                already_finalized = True
                finalize_ok = True
                break

            elif outcome == "invalid_username":
                log(f"  ⚠ Lần {attempt}: Username '{used_name}' bị từ chối (Invalid) — thử lại", "warn")
                time.sleep(1)
                continue

            elif outcome == "ambiguous":
                # Verify bằng worker để quyết định thật/giả
                log(f"  ? Lần {attempt}: Response mơ hồ — verify qua worker ({used_name})...", "warn")
                worker = verify_via_worker(used_name)

                if worker["found"]:
                    log(f"    ✓ Worker xác nhận — UID: {worker['uid']}", "ok")
                    report["finalize_outcome"] = "success"
                    report["final_username"] = used_name
                    report["first_name"] = DEFAULT_FIRST_NAME
                    report["last_name"] = used_last
                    report["worker_confirmed"] = True
                    report["worker_uid"] = worker["uid"]
                    finalize_ok = True
                    break
                else:
                    log(f"    ✗ Worker KHÔNG thấy username '{used_name}' → thử username khác", "warn")
                    time.sleep(1.5)
                    continue

            else:  # outcome == "error"
                err_preview = str(result["raw"])[:150]
                log(f"  ✗ Lần {attempt}: Lỗi — {err_preview}", "err")
                time.sleep(1)
                continue

        if not finalize_ok:
            report["finalize_outcome"] = "failed"
            report["errors"].append("finalize_failed_all_attempts")
            log("  ✗ Finalize THẤT BẠI sau nhiều lần thử", "err")

        # Nếu finalize thành công mà chưa verify worker → verify lần cuối
        if report["finalize_outcome"] == "success" and report["worker_confirmed"] is None:
            log(f"  → Xác nhận cuối qua worker: {report['final_username']}", "info")
            worker = verify_via_worker(report["final_username"])
            if worker["found"]:
                log(f"    ✓ Worker xác nhận — UID: {worker['uid']}", "ok")
                report["worker_confirmed"] = True
                report["worker_uid"] = worker["uid"]
            else:
                log(f"    ⚠ Worker chưa index (có thể cần chờ thêm) — không ảnh hưởng send FR", "warn")
                report["worker_confirmed"] = False

    # --- 3. GỬI FRIEND REQUEST TEST ---
    if target_uid:
        log(f"  → Gửi friend request tới target...", "info")
        payload = {
            "data": {
                "user_uid": target_uid,
                "source": "signUp",
                "platform": "iOS",
                "messenger": "Messages",
                "invite_variant": {"value": "1002",
                                   "@type": "type.googleapis.com/google.protobuf.Int64Value"},
                "share_history_eligible": True,
                "rollcall": False,
                "prompted_reengagement": False,
                "create_ofr_for_temp_users": False,
                "get_reengagement_status": False,
            }
        }
        status, data = api_call("/sendFriendRequest", id_token, payload)
        if status == 200:
            log("  ✓ Send friend request OK", "ok")
            report["send_ok"] = True
        else:
            log(f"  ✗ Send fail (HTTP {status}): {str(data)[:100]}", "err")
            report["send_ok"] = False
            report["errors"].append(f"send_{status}")

    return report


# ==================== MAIN ====================
def main():
    log("╔═══════════════════════════════════════════════════════╗", "title")
    log("║      LOCKET CHECK + AUTO FINALIZE - v2.1             ║", "title")
    log("╚═══════════════════════════════════════════════════════╝", "title")

    if len(FIREBASE_APP_CHECK_TOKEN) < 100:
        log("Chưa dán token AppCheck", "err")
        return

    rem = token_remaining(FIREBASE_APP_CHECK_TOKEN)
    if rem is None or rem <= 0:
        log("Token hết hạn — lấy token mới", "err")
        return
    log(f"\nToken OK — còn {rem // 60}p {rem % 60}s", "ok")

    if AUTO_FINALIZE:
        log(f"Auto-finalize: BẬT (username bắt đầu bằng chữ cái, {USERNAME_LENGTH} ký tự)", "warn")
        log(f"  → Verify worker: {PROFILE_WORKER_URL}", "info")

    target_uid = TARGET_UID.strip() or None
    if target_uid:
        log(f"Target UID: {target_uid}", "info")

    skip = load_skip_list(SKIP_FILE)
    if skip:
        log(f"Skip list: bỏ qua {len(skip)} email đã finalize thủ công", "info")
        for e in skip:
            log(f"    - {e}", "info")

    accounts = load_accounts(ACCOUNTS_FILE, skip_emails=skip)
    if not accounts:
        log(f"Không có tài khoản cần xử lý", "err")
        return
    log(f"Xử lý {len(accounts)} tài khoản\n", "ok")

    reports = []
    try:
        for i, (email, pw) in enumerate(accounts, 1):
            if (token_remaining(FIREBASE_APP_CHECK_TOKEN) or 0) < 60:
                log("Token sắp hết — dừng an toàn", "warn")
                break
            r = check_one_account(email, pw, i, len(accounts), target_uid)
            reports.append(r)
            time.sleep(DELAY_BETWEEN_ACCOUNTS)
    except KeyboardInterrupt:
        log("\nDừng — vẫn ghi báo cáo", "warn")

    # --- Ghi report ---
    log("\n" + "=" * 65, "title")
    log(f"Ghi báo cáo → {REPORT_FILE}", "info")
    with open(REPORT_FILE, "w", encoding="utf-8") as f:
        f.write(f"# LOCKET CHECK REPORT v2.1 — {time.strftime('%Y-%m-%d %H:%M:%S')}\n")
        f.write(f"# Token remaining: {token_remaining(FIREBASE_APP_CHECK_TOKEN) or 0}s\n")
        f.write(f"# Target UID: {target_uid}\n\n")
        for r in reports:
            f.write("=" * 65 + "\n")
            f.write(f"EMAIL            : {r['email']}\n")
            f.write(f"LOGIN            : {'OK' if r['ok_login'] else 'FAIL'}\n")
            f.write(f"UID              : {r['uid']}\n")
            f.write(f"FINALIZE         : {r['finalize_outcome']}\n")
            f.write(f"FINAL_USERNAME   : {r['final_username']}\n")
            f.write(f"FIRST_NAME       : {r['first_name']}\n")
            f.write(f"LAST_NAME        : {r['last_name']}\n")
            f.write(f"WORKER_CONFIRMED : {r['worker_confirmed']}\n")
            f.write(f"WORKER_UID       : {r['worker_uid']}\n")
            f.write(f"SEND_OK          : {r['send_ok']}\n")
            if r["attempts"]:
                f.write("ATTEMPTS         :\n")
                for a in r["attempts"]:
                    f.write(f"  - lần {a['attempt']}: username={a['username']} → {a['outcome']}\n")
            if r["errors"]:
                f.write(f"ERRORS           : {r['errors']}\n")
            f.write("\n")

    # --- Summary ---
    ok_login = sum(1 for r in reports if r["ok_login"])
    ok_final_new = sum(1 for r in reports if r["finalize_outcome"] == "success")
    ok_final_already = sum(1 for r in reports if r["finalize_outcome"] == "already")
    final_fail = sum(1 for r in reports if r["finalize_outcome"] == "failed")
    worker_ok = sum(1 for r in reports if r["worker_confirmed"] is True)
    send_ok = sum(1 for r in reports if r["send_ok"] is True)

    log("\n" + "=" * 65, "title")
    log(f"TỔNG KẾT: {len(reports)} tài khoản", "title")
    log(f"  • Đăng nhập OK        : {ok_login}/{len(reports)}", "info")
    log(f"  • Finalize MỚI        : {ok_final_new}/{len(reports)}", "ok")
    log(f"  • Đã finalize trước   : {ok_final_already}/{len(reports)}", "info")
    log(f"  • Finalize thất bại   : {final_fail}/{len(reports)}", "err" if final_fail else "info")
    log(f"  • Worker xác nhận     : {worker_ok}/{len(reports)}", "info")
    log(f"  • Gửi FR test OK      : {send_ok}/{len(reports)}", "info")
    log(f"  • Báo cáo: {REPORT_FILE}", "ok")

    # Cảnh báo nếu có account fail
    if final_fail > 0:
        log(f"\n⚠ CÓ {final_fail} ACCOUNT FINALIZE THẤT BẠI — friend request sẽ KHÔNG hiển thị", "warn")
        log("  Xem chi tiết ATTEMPTS trong report để biết lý do", "info")

    # Hướng dẫn test thủ công
    log(f"\n📱 KIỂM TRA THỦ CÔNG:", "title")
    log(f"  1. Mở app Locket trên điện thoại", "info")
    log(f"  2. Đăng nhập tài khoản target UID: {target_uid}", "info")
    log(f"  3. Vào mục 'Friend requests' — sẽ thấy các yêu cầu từ username trong report", "info")
    log(f"  4. Nếu KHÔNG thấy → finalize chưa thực sự work, cần điều tra thêm", "warn")


if __name__ == "__main__":
    main()