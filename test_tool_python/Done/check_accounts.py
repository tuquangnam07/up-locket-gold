# =====================================================================
# CHECK ACCOUNTS - Kiểm tra trạng thái tài khoản Locket đã tạo
#
# Chức năng:
#   1. Đăng nhập từng tài khoản trong accounts.txt → kiểm tra còn sống không
#   2. Lấy profile: UID, tên, username, số bạn bè, có phải temporary không
#   3. Kiểm tra quan hệ với UID mục tiêu (đã gửi yêu cầu chưa? đã là bạn chưa?)
#   4. Thử gửi 1 yêu cầu test → verify ngay bằng cách check lại quan hệ
#   5. Xuất báo cáo ra file check_report.txt
# =====================================================================
# login + add / done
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
FIREBASE_APP_CHECK_TOKEN = "eyJraWQiOiJBNzFLSHciLCJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxOjY0MTAyOTA3NjA4Mzppb3M6Y2M4ZWI0NjI5MGQ2OWIyMzRmYTYwNiIsImF1ZCI6WyJwcm9qZWN0cy82NDEwMjkwNzYwODMiLCJwcm9qZWN0cy9sb2NrZXQtNDI1MmEiXSwicHJvdmlkZXIiOiJkZXZpY2VfY2hlY2tfZGV2aWNlX2lkZW50aWZpY2F0aW9uIiwiaXNzIjoiaHR0cHM6Ly9maXJlYmFzZWFwcGNoZWNrLmdvb2dsZWFwaXMuY29tLzY0MTAyOTA3NjA4MyIsImV4cCI6MTc5NjAwODQxNSwiaWF0IjoxNzk2MDA0ODE1LCJqdGkiOiJGbllIUXNyN203ZHdCN2t2NGMwOWNhcEpVZFNNUHNpNDBLNS05MnE3WGRZIn0.en3b9eASCgp1PT7L7crVyo9VHZ_Gf25yo-FktaE7K9HXqqxkdqfBuc4HSDFPtTzD5Kl4eDEqm_PBRlsDvJ5zefTN1nAfCTzivjUJhjTw5EkE0DdwcC0R-PBIyEDCeOLzHgrguX6Ng-LX8yZSwvQjd1P_BCopFdeAg4SeCA4YUM4Vj9eSZDJmbaLOtiScVq7isskhtk_ZR95SM3ElQry49IFXDImRj6NexPOPPWXxFpUotIYGX5TKXxLzFuBJntCmOuaV_ahmofOn4nhnEgaaBEnJi_K-kUQo6MGq9B-ejETVEd82qcDXC7XYQyz1dNz1XJ0N8bjfcugy8vvwLVCa2TkG_6D07uBzqGmrklr9kIMUuLZTxK4dPWcCP9tScRXBtzhEjoBQBMGTQC6ZRfCJBRpuccj6C5hGu4ZQqvTj4owPnHYEiRPMx8hgPJVH--GZ8E2BVT0a_7aFxxYehQ_O1QCgfVFwu6f1SDmW5TC4bImtBftnFbn4LI7AZdpSXHA_"
ACCOUNTS_FILE = "accounts.txt"
REPORT_FILE = "check_report.txt"

# UID mục tiêu để kiểm tra quan hệ (để trống nếu chỉ muốn check account)
TARGET_UID = "HhKOSvr9nhS4wQy1PbPKPTs3Wy52"

API_LOCKET_URL = "https://api.locketcamera.com"
REQUEST_TIMEOUT = 20
DELAY_BETWEEN_ACCOUNTS = 2.0   # giây giữa các account
# ===================================================


# ---------- Hàm tiện ích ----------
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


# ---------- Lấy idToken từ session của locketlam ----------
def extract_id_token(client):
    """Cố gắng lấy idToken từ nhiều thuộc tính khác nhau của locketlam."""
    if not hasattr(client, "session"):
        return None
    for attr in ("id_token", "idToken", "_id_token", "token", "_token"):
        if hasattr(client.session, attr):
            val = getattr(client.session, attr)
            if val and isinstance(val, str) and val.count(".") == 2:
                return val
    # Một số phiên bản lưu trong dict
    if hasattr(client.session, "__dict__"):
        for k, v in client.session.__dict__.items():
            if isinstance(v, str) and v.count(".") == 2 and len(v) > 500:
                return v
    return None


# ---------- Gọi API trực tiếp với idToken ----------
def api_call(endpoint, id_token, payload, method="POST"):
    """Gọi API Locket trực tiếp. Trả về (status_code, json_data | text)."""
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


# ---------- Kiểm tra 1 tài khoản ----------
def check_one_account(email, password, index, total, target_uid=None):
    """
    Trả về dict báo cáo:
    {
        email, ok_login, uid, name, username,
        friend_count, is_temporary, profile_fetch_ok,
        relation_with_target (raw json nếu có),
        can_send_test (True/False/None)
    }
    """
    log(f"\n{'=' * 65}", "title")
    log(f"[{index}/{total}] {email}", "title")
    report = {
        "email": email,
        "ok_login": False,
        "uid": None,
        "name": None,
        "username": None,
        "friend_count": None,
        "is_temporary": None,
        "profile_fetch_ok": False,
        "relation_with_target": None,
        "can_send_test": None,
        "errors": [],
    }

    # 1. Đăng nhập
    client = None
    try:
        client = LocketClient(session_path=None)
        client.set_device(auto_emulate=False, appcheck_token=FIREBASE_APP_CHECK_TOKEN)
        client.login(email, password)
        report["ok_login"] = True
        log("  ✓ Đăng nhập thành công", "ok")
    except AuthenticationError as e:
        log(f"  ✗ Đăng nhập thất bại (sai pass?) : {e}", "err")
        report["errors"].append(f"login_fail: {e}")
        return report
    except Exception as e:
        log(f"  ✗ Lỗi đăng nhập: {e}", "err")
        report["errors"].append(f"login_error: {e}")
        return report

    # 2. Lấy UID từ session
    if hasattr(client.session, "uid"):
        report["uid"] = getattr(client.session, "uid", None)
    if report["uid"]:
        log(f"  • UID: {report['uid']}", "info")

    # 3. Lấy idToken để gọi API trực tiếp
    id_token = extract_id_token(client)
    if not id_token:
        log("  ⚠ Không lấy được idToken từ session → hạn chế check sâu", "warn")
        report["errors"].append("no_id_token")

    # 4. Lấy profile bản thân qua API /getUserProfile
    if id_token and report["uid"]:
        status, data = api_call(
            "/getUserProfile",
            id_token,
            {"data": {"user_uid": report["uid"]}},
        )
        if status == 200 and isinstance(data, dict):
            result = data.get("result", {})
            # Profile có thể nằm trong result.data hoặc result.profile
            prof = result.get("data") or result.get("profile") or result
            report["profile_fetch_ok"] = True
            report["name"] = prof.get("first_name") or prof.get("display_name")
            report["username"] = prof.get("username")
            # Đếm bạn bè nếu có
            friends = prof.get("friends") or prof.get("friend_users") or []
            if isinstance(friends, list):
                report["friend_count"] = len(friends)
            # Cờ temporary thường có trong response
            report["is_temporary"] = prof.get("is_temporary") or prof.get("temporary")
            log(f"  • Tên: {report['name'] or '(trống)'}", "info")
            log(f"  • Username: {report['username'] or '(chưa có)'}", "info")
            log(f"  • Số bạn bè: {report['friend_count']}", "info")
            if report["is_temporary"] is not None:
                level = "warn" if report["is_temporary"] else "ok"
                log(f"  • Temporary: {report['is_temporary']}", level)
        else:
            log(f"  ⚠ /getUserProfile trả về {status}: {str(data)[:100]}", "warn")
            report["errors"].append(f"profile_status_{status}")

    # 5. Kiểm tra quan hệ với target (nếu có TARGET_UID)
    if id_token and target_uid:
        status, data = api_call(
            "/getFriendRequestStatus",
            id_token,
            {"data": {"user_uid": target_uid}},
        )
        if status == 200 and isinstance(data, dict):
            report["relation_with_target"] = data
            result = data.get("result", {})
            relation = result.get("status") or result.get("relation") or "unknown"
            log(f"  • Quan hệ với target: {relation}", "info")
        else:
            log(f"  • Không query được quan hệ (HTTP {status})", "warn")

    # 6. Thử gửi 1 yêu cầu test → verify
    if target_uid and id_token:
        log("  → Thử gửi 1 yêu cầu test...", "info")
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
            log("  ✓ API chấp nhận gửi yêu cầu test", "ok")
            report["can_send_test"] = True
            # Verify bằng cách gọi lại status
            time.sleep(1)
            status2, data2 = api_call(
                "/getFriendRequestStatus", id_token,
                {"data": {"user_uid": target_uid}},
            )
            if status2 == 200:
                log(f"  • Sau khi gửi: {str(data2.get('result', {}))[:120]}", "info")
                report["relation_with_target"] = data2
        else:
            log(f"  ✗ Gửi test thất bại (HTTP {status}): {str(data)[:120]}", "err")
            report["can_send_test"] = False
            report["errors"].append(f"send_test_{status}")

    return report


# ---------- Main ----------
def main():
    log("╔═══════════════════════════════════════════════════════╗", "title")
    log("║        LOCKET CHECK ACCOUNTS - v1.0                  ║", "title")
    log("╚═══════════════════════════════════════════════════════╝", "title")

    if "DÁN_TOKEN" in FIREBASE_APP_CHECK_TOKEN:
        log("Chưa dán token AppCheck vào FIREBASE_APP_CHECK_TOKEN", "err")
        return

    rem = token_remaining(FIREBASE_APP_CHECK_TOKEN)
    if rem is None or rem <= 0:
        log("Token hết hạn hoặc không hợp lệ", "err")
        return
    log(f"\nToken OK — còn {rem // 60}p {rem % 60}s", "ok")

    target_uid = TARGET_UID.strip() or None
    if target_uid:
        log(f"UID mục tiêu để check quan hệ: {target_uid}", "info")

    accounts = load_accounts(ACCOUNTS_FILE)
    if not accounts:
        log(f"Không có tài khoản nào trong {ACCOUNTS_FILE}", "err")
        return
    log(f"Tải được {len(accounts)} tài khoản\n", "ok")

    reports = []
    try:
        for i, (email, pw) in enumerate(accounts, 1):
            # Check token trước mỗi account
            if (token_remaining(FIREBASE_APP_CHECK_TOKEN) or 0) < 60:
                log("Token sắp hết hạn — dừng để tránh lỗi 401", "warn")
                break
            r = check_one_account(email, pw, i, len(accounts), target_uid)
            reports.append(r)
            time.sleep(DELAY_BETWEEN_ACCOUNTS)
    except KeyboardInterrupt:
        log("\nDừng theo yêu cầu — vẫn ghi báo cáo", "warn")

    # Ghi báo cáo
    log("\n" + "=" * 65, "title")
    log(f"Ghi báo cáo ra {REPORT_FILE}", "info")
    with open(REPORT_FILE, "w", encoding="utf-8") as f:
        f.write(f"# LOCKET CHECK REPORT — {time.strftime('%Y-%m-%d %H:%M:%S')}\n")
        f.write(f"# Token remaining: {(token_remaining(FIREBASE_APP_CHECK_TOKEN) or 0)}s\n")
        f.write(f"# Target UID: {target_uid}\n\n")
        for r in reports:
            f.write("=" * 65 + "\n")
            f.write(f"EMAIL        : {r['email']}\n")
            f.write(f"LOGIN        : {'OK' if r['ok_login'] else 'FAIL'}\n")
            f.write(f"UID          : {r['uid']}\n")
            f.write(f"NAME         : {r['name']}\n")
            f.write(f"USERNAME     : {r['username']}\n")
            f.write(f"FRIEND COUNT : {r['friend_count']}\n")
            f.write(f"TEMPORARY    : {r['is_temporary']}\n")
            f.write(f"CAN SEND     : {r['can_send_test']}\n")
            if r["relation_with_target"]:
                f.write(f"RELATION RAW : {json.dumps(r['relation_with_target'], ensure_ascii=False)[:500]}\n")
            if r["errors"]:
                f.write(f"ERRORS       : {r['errors']}\n")
            f.write("\n")

    # Tóm tắt trên màn hình
    ok_login = sum(1 for r in reports if r["ok_login"])
    ok_send = sum(1 for r in reports if r["can_send_test"] is True)
    log("\n" + "=" * 65, "title")
    log(f"TỔNG KẾT: {len(reports)} tài khoản", "title")
    log(f"  • Đăng nhập OK : {ok_login}/{len(reports)}", "info")
    log(f"  • Gửi test OK  : {ok_send}/{len(reports)}", "info")
    log(f"  • Báo cáo chi tiết: {REPORT_FILE}", "info")


if __name__ == "__main__":
    main()