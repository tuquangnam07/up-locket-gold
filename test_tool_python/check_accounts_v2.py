# =====================================================================
# CHECK ACCOUNTS + AUTO FINALIZE - v2.0
# =====================================================================
# Chức năng mới so với v1.0:
#   1. Tự động gọi finalizeTemporaryUser cho mỗi account sau khi login
#   2. Verify profile qua Cloudflare Worker (get-info-locket)
#   3. Gửi friend request test SAU KHI đã finalize (để thực sự hiển thị)
#   4. Xử lý trường hợp account đã được finalize trước đó (không overwrite)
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
# ⚠️ DÁN TOKEN MỚI VÀO ĐÂY MỖI KHI CHẠY
FIREBASE_APP_CHECK_TOKEN = "eyJraWQiOiJBNzFLSHciLCJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxOjY0MTAyOTA3NjA4Mzppb3M6Y2M4ZWI0NjI5MGQ2OWIyMzRmYTYwNiIsImF1ZCI6WyJwcm9qZWN0cy82NDEwMjkwNzYwODMiLCJwcm9qZWN0cy9sb2NrZXQtNDI1MmEiXSwicHJvdmlkZXIiOiJkZXZpY2VfY2hlY2tfZGV2aWNlX2lkZW50aWZpY2F0aW9uIiwiaXNzIjoiaHR0cHM6Ly9maXJlYmFzZWFwcGNoZWNrLmdvb2dsZWFwaXMuY29tLzY0MTAyOTA3NjA4MyIsImV4cCI6MTc5NjAwODQxNSwiaWF0IjoxNzk2MDA0ODE1LCJqdGkiOiJGbllIUXNyN203ZHdCN2t2NGMwOWNhcEpVZFNNUHNpNDBLNS05MnE3WGRZIn0.en3b9eASCgp1PT7L7crVyo9VHZ_Gf25yo-FktaE7K9HXqqxkdqfBuc4HSDFPtTzD5Kl4eDEqm_PBRlsDvJ5zefTN1nAfCTzivjUJhjTw5EkE0DdwcC0R-PBIyEDCeOLzHgrguX6Ng-LX8yZSwvQjd1P_BCopFdeAg4SeCA4YUM4Vj9eSZDJmbaLOtiScVq7isskhtk_ZR95SM3ElQry49IFXDImRj6NexPOPPWXxFpUotIYGX5TKXxLzFuBJntCmOuaV_ahmofOn4nhnEgaaBEnJi_K-kUQo6MGq9B-ejETVEd82qcDXC7XYQyz1dNz1XJ0N8bjfcugy8vvwLVCa2TkG_6D07uBzqGmrklr9kIMUuLZTxK4dPWcCP9tScRXBtzhEjoBQBMGTQC6ZRfCJBRpuccj6C5hGu4ZQqvTj4owPnHYEiRPMx8hgPJVH--GZ8E2BVT0a_7aFxxYehQ_O1QCgfVFwu6f1SDmW5TC4bImtBftnFbn4LI7AZdpSXHA_"

ACCOUNTS_FILE = "accounts.txt"
REPORT_FILE = "check_report.txt"
TARGET_UID = "HhKOSvr9nhS4wQy1PbPKPTs3Wy52"

PROFILE_WORKER_URL = "https://get-info-locket.tuquangnamht2007.workers.dev"

API_LOCKET_URL = "https://api.locketcamera.com"
REQUEST_TIMEOUT = 20
DELAY_BETWEEN_ACCOUNTS = 2.0

# --- Cấu hình finalize ---
AUTO_FINALIZE = True          # Bật/tắt finalize tự động
DEFAULT_FIRST_NAME = "Locket" # Tên hiển thị (tối đa 20 ký tự)
EMOJI_POOL = ['😀','😂','😍','🥰','😊','😎','🤩','💖','🔥','⭐','🌟','✨','🎉','🎈','🌈','🍀','🌺','🌸','🎸','🎮']
USERNAME_LENGTH = 10          # Độ dài username random
MAX_FINALIZE_ATTEMPTS = 5     # Số lần thử finalize (khi username bị trùng)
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


def load_accounts(filepath):
    accounts = []
    try:
        with open(filepath, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and ":" in line:
                    email, pw = line.split(":", 1)
                    accounts.append((email, pw))
    except FileNotFoundError:
        log(f"Không tìm thấy {filepath}", "err")
        return []
    return accounts


def extract_id_token(client):
    """Lấy idToken từ session của locketlam."""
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
    """Gọi API Locket trực tiếp với idToken."""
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
    """Sinh username ngẫu nhiên: 10 ký tự lowercase+digits."""
    chars = string.ascii_lowercase + string.digits
    return ''.join(random.choices(chars, k=USERNAME_LENGTH))


def finalize_profile(id_token, first_name=None, username=None):
    """
    Gọi finalizeTemporaryUser để đặt họ tên + username.
    
    Returns:
        (status, username_used, last_name, raw_response)
        status ∈ {True, False, "already"}
    """
    if first_name is None:
        first_name = DEFAULT_FIRST_NAME
    if username is None:
        username = generate_username()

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

        if r.status_code != 200:
            return False, username, last_name, {"http_status": r.status_code, "text": r.text[:200]}

        data = r.json()

        # Thành công
        if data.get("result", {}).get("status") == 200:
            return True, username, last_name, data

        # Phân tích lỗi
        err = (data.get("result", {}).get("error")
               or data.get("error")
               or data.get("msg")
               or str(data))
        err_lower = str(err).lower()

        # Account đã được finalize trước đó
        if "already" in err_lower or "finalized" in err_lower or "temporary" in err_lower:
            return "already", username, last_name, data

        # Username bị trùng → cần thử username khác
        return False, username, last_name, data

    except Exception as e:
        return False, username, last_name, {"error": str(e)[:200]}


# ==================== VERIFY QUA WORKER ====================
def verify_profile_via_worker(username, retries=4):
    """
    Dùng Worker Cloudflare của bạn để verify username đã có trên Locket.
    Retry với exponential backoff vì Locket cần thời gian index.
    """
    delays = [2, 5, 10, 20]
    for i in range(retries):
        try:
            r = requests.get(
                f"{PROFILE_WORKER_URL}/api/user",
                params={"username": username},
                timeout=15,
                verify=False,
            )
            if r.status_code == 200:
                data = r.json()
                # Worker trả về có uid → tìm thấy
                uid = data.get("uid") or (data.get("data", {}) or {}).get("uid")
                if uid:
                    return {"found": True, "uid": uid, "data": data, "attempt": i + 1}
                # Worker trả 404/không tìm thấy
                if data.get("success") is False or data.get("error"):
                    return {"found": False, "data": data, "attempt": i + 1}
                # Có response 200 nhưng không có uid → có thể worker khác format
                return {"found": bool(uid), "data": data, "attempt": i + 1}
            elif r.status_code == 404:
                if i < retries - 1:
                    time.sleep(delays[i])
                    continue
                return {"found": False, "error": "404 (chưa index)", "attempt": i + 1}
            else:
                return {"found": False, "error": f"HTTP {r.status_code}", "attempt": i + 1}
        except Exception as e:
            if i < retries - 1:
                time.sleep(delays[i])
                continue
            return {"found": False, "error": str(e)[:100], "attempt": i + 1}
    return {"found": False, "error": "max_retries", "attempt": retries}


# ==================== CHECK 1 ACCOUNT ====================
def check_one_account(email, password, index, total, target_uid=None):
    log(f"\n{'=' * 65}", "title")
    log(f"[{index}/{total}] {email}", "title")

    report = {
        "email": email,
        "ok_login": False,
        "uid": None,
        "finalized": None,        # None=chưa thử, True/False/"already"
        "username": None,
        "first_name": None,
        "last_name": None,
        "worker_found": None,     # True/False/None
        "worker_uid": None,
        "send_ok": None,          # True/False/None
        "errors": [],
    }

    # --- 1. Login ---
    client = None
    try:
        client = LocketClient(session_path=None)
        client.set_device(auto_emulate=False, appcheck_token=FIREBASE_APP_CHECK_TOKEN)
        client.login(email, password)
        report["ok_login"] = True
        log("  ✓ Đăng nhập thành công", "ok")
    except AuthenticationError as e:
        log(f"  ✗ Đăng nhập thất bại (sai pass?): {e}", "err")
        report["errors"].append(f"login_fail")
        return report
    except Exception as e:
        log(f"  ✗ Lỗi đăng nhập: {str(e)[:120]}", "err")
        report["errors"].append(f"login_error: {str(e)[:80]}")
        return report

    # --- 2. UID ---
    if hasattr(client.session, "uid"):
        report["uid"] = getattr(client.session, "uid", None)
    if report["uid"]:
        log(f"  • UID: {report['uid']}", "info")

    # --- 3. idToken ---
    id_token = extract_id_token(client)
    if not id_token:
        log("  ⚠ Không lấy được idToken từ session", "warn")
        report["errors"].append("no_id_token")
        return report

    # --- 4. FINALIZE PROFILE (QUAN TRỌNG NHẤT) ---
    if AUTO_FINALIZE:
        log("  → Finalize profile (đặt họ tên + username)...", "info")
        finalize_ok = False

        for attempt in range(MAX_FINALIZE_ATTEMPTS):
            ok, uname, lname, resp = finalize_profile(id_token)

            if ok is True:
                report["finalized"] = True
                report["username"] = uname
                report["first_name"] = DEFAULT_FIRST_NAME
                report["last_name"] = lname
                log(f"  ✓ Finalize OK — username: {uname}", "ok")
                finalize_ok = True
                break

            elif ok == "already":
                report["finalized"] = "already"
                log("  • Account đã được finalize trước đó — giữ nguyên", "info")
                finalize_ok = True
                break

            else:
                # In lỗi để user biết tại sao fail
                err_text = ""
                if isinstance(resp, dict):
                    err_text = (resp.get("result", {}).get("error")
                                or resp.get("error")
                                or resp.get("msg")
                                or resp.get("text")
                                or str(resp))[:150]
                else:
                    err_text = str(resp)[:150]

                log(f"  ⚠ Lần {attempt+1}/{MAX_FINALIZE_ATTEMPTS} fail: {err_text}", "warn")
                time.sleep(1.5)

        if not finalize_ok:
            report["finalized"] = False
            report["errors"].append("finalize_failed")
            log("  ✗ Finalize thất bại sau nhiều lần thử", "err")
    else:
        log("  ⏭ Bỏ qua finalize (AUTO_FINALIZE=False)", "info")

    # --- 5. VERIFY QUA WORKER ---
    if report["username"]:
        log(f"  → Verify qua Worker: /api/user?username={report['username']}", "info")
        worker_result = verify_profile_via_worker(report["username"])
        if worker_result.get("found"):
            report["worker_found"] = True
            report["worker_uid"] = worker_result.get("uid")
            log(f"  ✓ Worker tìm thấy (lần {worker_result['attempt']}) — UID: {report['worker_uid']}", "ok")
        else:
            report["worker_found"] = False
            err = worker_result.get("error", "unknown")
            log(f"  ⚠ Worker không tìm thấy: {err}", "warn")
            log(f"    (có thể Locket cần vài phút để index, không ảnh hưởng send FR)", "info")
            report["errors"].append(f"worker_not_found:{err}")

    # --- 6. GỬI FRIEND REQUEST TEST ---
    if target_uid:
        log(f"  → Gửi friend request tới target: {target_uid[:12]}...", "info")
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
    log("║      LOCKET CHECK + AUTO FINALIZE - v2.0             ║", "title")
    log("╚═══════════════════════════════════════════════════════╝", "title")

    if len(FIREBASE_APP_CHECK_TOKEN) < 100:
        log("Chưa dán token AppCheck (hoặc token quá ngắn)", "err")
        return

    rem = token_remaining(FIREBASE_APP_CHECK_TOKEN)
    if rem is None or rem <= 0:
        log("Token hết hạn hoặc không hợp lệ — lấy token mới từ HAR/thiết bị", "err")
        return
    log(f"\nToken OK — còn {rem // 60}p {rem % 60}s", "ok")

    if AUTO_FINALIZE:
        log(f"Auto-finalize: BẬT", "warn")
        log(f"  → first_name = '{DEFAULT_FIRST_NAME}'", "info")
        log(f"  → username   = random {USERNAME_LENGTH} ký tự", "info")
        log(f"  → last_name  = 5 emoji ngẫu nhiên", "info")
        log(f"  → Mục đích: biến temp user thành real user", "info")
        log(f"              để friend request hiển thị cho target", "info")

    target_uid = TARGET_UID.strip() or None
    if target_uid:
        log(f"Target UID: {target_uid}", "info")

    accounts = load_accounts(ACCOUNTS_FILE)
    if not accounts:
        log(f"Không có tài khoản trong {ACCOUNTS_FILE}", "err")
        return
    log(f"Tải {len(accounts)} tài khoản\n", "ok")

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
        f.write(f"# LOCKET CHECK REPORT — {time.strftime('%Y-%m-%d %H:%M:%S')}\n")
        f.write(f"# Token remaining: {token_remaining(FIREBASE_APP_CHECK_TOKEN) or 0}s\n")
        f.write(f"# Target UID: {target_uid}\n\n")
        for r in reports:
            f.write("=" * 65 + "\n")
            f.write(f"EMAIL         : {r['email']}\n")
            f.write(f"LOGIN         : {'OK' if r['ok_login'] else 'FAIL'}\n")
            f.write(f"UID           : {r['uid']}\n")
            f.write(f"FINALIZED     : {r['finalized']}\n")
            f.write(f"USERNAME      : {r['username']}\n")
            f.write(f"FIRST_NAME    : {r['first_name']}\n")
            f.write(f"LAST_NAME     : {r['last_name']}\n")
            f.write(f"WORKER_FOUND  : {r['worker_found']}\n")
            f.write(f"WORKER_UID    : {r['worker_uid']}\n")
            f.write(f"SEND_OK       : {r['send_ok']}\n")
            if r["errors"]:
                f.write(f"ERRORS        : {r['errors']}\n")
            f.write("\n")

    # --- Summary ---
    ok_login = sum(1 for r in reports if r["ok_login"])
    ok_final = sum(1 for r in reports if r["finalized"] in (True, "already"))
    ok_worker = sum(1 for r in reports if r["worker_found"] is True)
    ok_send = sum(1 for r in reports if r["send_ok"] is True)

    log("\n" + "=" * 65, "title")
    log(f"TỔNG KẾT: {len(reports)} tài khoản", "title")
    log(f"  • Đăng nhập OK  : {ok_login}/{len(reports)}", "info")
    log(f"  • Finalize OK   : {ok_final}/{len(reports)}   ← quan trọng", "info")
    log(f"  • Worker thấy   : {ok_worker}/{len(reports)}", "info")
    log(f"  • Gửi FR test   : {ok_send}/{len(reports)}", "info")
    log(f"  • Báo cáo: {REPORT_FILE}", "ok")

    if ok_final < len(reports):
        log("\n⚠ CÓ ACCOUNT CHƯA FINALIZE ĐƯỢC — friend request sẽ không hiển thị!", "warn")
        log("  Kiểm tra lỗi trong report, có thể do:", "info")
        log("    - Username bị trùng nhiều lần (thử tăng USERNAME_LENGTH)", "info")
        log("    - Token AppCheck bị từ chối (kiểm tra log)", "info")
        log("    - Account đã bị khóa (login vẫn OK nhưng finalize fail)", "info")


if __name__ == "__main__":
    main()