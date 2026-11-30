#!/usr/bin/env python3
# =====================================================================
# MANAGE.PY - Quản lý trạng thái các tài khoản Locket của bạn
#
# Chức năng:
#   1. Đăng nhập từng tài khoản trong accounts.txt -> kiểm tra còn sống không
#   2. Lấy profile: UID, tên, username, ngày sinh, avatar
#   3. (Tùy chọn) Đếm số bạn bè hiện có
#   4. Xuất báo cáo ra file accounts_report.txt
#
# Script này dùng ĐÚNG các method có sẵn trong thư viện locketlam
# (client.login, client.user.get_profile, client.friends.get_all_friends)
# thay vì tự gọi thẳng endpoint API (dễ sai route/payload -> lỗi 404).
#
# KHÔNG có chức năng: gửi yêu cầu kết bạn, nhắn tin, đăng bài, hay bất kỳ
# thao tác tự động hóa tương tác nào giữa các tài khoản với nhau.
# =====================================================================

from __future__ import annotations

import os
import sys
import time
import json
import base64

from colorama import Fore, Style, init as colorama_init

from locketlam import LocketClient
from locketlam.exceptions import AuthenticationError, LocketError

colorama_init(autoreset=True)

# ==================== CẤU HÌNH ====================
# Dán App Check token của chính bạn vào đây (lấy từ thiết bị/app thật của bạn)
FIREBASE_APP_CHECK_TOKEN = "eyJhbGciOiJFUzI1NiIsInR5cCI6IkpXVCJ9.eyJhcHBJZCI6IjE6NjQxMDI5MDc2MDgzOmlvczpjYzhlYjQ2MjkwZDY5YjIzNGZhNjA2IiwiZXhwIjoxNzk2NjEzMzExLCJmaWQiOiJmT2ZaZDZlU0FrYm92SExxLUpfX2JFIiwicHJvamVjdE51bWJlciI6NjQxMDI5MDc2MDgzfQ.AB2LPV8wRQIgcj2WiGR-q4v1TbWmBQSlKkMl0qfYV8N3Lnw_KYsoaZECIQCvuO_aDXHsh00rC_2IbT9jTm6jbTqXdhduDj_vQr_7Dg"

ACCOUNTS_FILE = "accounts.txt"          # mỗi dòng: email:password
REPORT_FILE = "accounts_report.txt"

DELAY_BETWEEN_ACCOUNTS = 2.0   # giây nghỉ giữa các tài khoản (tránh bị rate-limit)
FETCH_FRIEND_COUNT = False     # True = gọi thêm get_all_friends() để đếm bạn bè
                                # (chậm hơn vì phải fetch profile từng người bạn)
# ===================================================


# ---------- Hàm tiện ích ----------
def log(msg: str, level: str = "info"):
    colors = {
        "info": Fore.CYAN,
        "ok": Fore.GREEN,
        "err": Fore.RED,
        "warn": Fore.YELLOW,
        "title": Fore.MAGENTA,
    }
    c = colors.get(level, Fore.WHITE)
    print(f"{c}{msg}{Style.RESET_ALL}")
    sys.stdout.flush()


def decode_jwt_payload(token: str) -> dict | None:
    """Giải mã phần payload của JWT (không verify chữ ký) để đọc hạn dùng."""
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        pad = "=" * (-len(parts[1]) % 4)
        return json.loads(base64.urlsafe_b64decode(parts[1] + pad))
    except Exception:
        return None


def token_remaining(token: str) -> int | None:
    """Số giây còn lại trước khi App Check token hết hạn."""
    payload = decode_jwt_payload(token)
    if not payload:
        return None
    exp = payload.get("exp")
    return (exp - int(time.time())) if exp else None


def load_accounts(filepath: str) -> list[tuple[str, str]]:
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


# ---------- Kiểm tra 1 tài khoản ----------
def check_one_account(email: str, password: str, index: int, total: int) -> dict:
    """
    Đăng nhập 1 tài khoản và lấy thông tin profile bằng các method
    chính thức của locketlam. Trả về dict báo cáo.
    """
    log(f"\n{'=' * 65}", "title")
    log(f"[{index}/{total}] {email}", "title")

    report = {
        "email": email,
        "ok_login": False,
        "uid": None,
        "name": None,
        "username": None,
        "birthdate": None,
        "avatar_url": None,
        "friend_count": None,
        "profile_fetch_ok": False,
        "errors": [],
    }

    # 1. Khởi tạo client riêng cho mỗi tài khoản (session_path=None -> không ghi file session ra đĩa)
    client = LocketClient(session_path=None)
    client.set_device(auto_emulate=False, appcheck_token=FIREBASE_APP_CHECK_TOKEN)

    # 2. Đăng nhập
    try:
        client.login(email, password)
        report["ok_login"] = True
        report["uid"] = client.session.uid
        log("  OK - Đăng nhập thành công", "ok")
        log(f"  - UID: {report['uid']}", "info")
    except AuthenticationError as e:
        log(f"  LỖI - Đăng nhập thất bại (sai email/password?): {e}", "err")
        report["errors"].append(f"login_fail: {e}")
        return report
    except LocketError as e:
        log(f"  LỖI - Lỗi hệ thống khi đăng nhập: {e}", "err")
        report["errors"].append(f"login_error: {e}")
        return report
    except Exception as e:
        log(f"  LỖI - Lỗi không xác định khi đăng nhập: {e}", "err")
        report["errors"].append(f"login_error: {e}")
        return report

    # 3. Lấy profile bằng method chính thức: client.user.get_profile()
    try:
        prof = client.user.get_profile()
        report["profile_fetch_ok"] = True

        first_name = prof.get("first_name") or ""
        last_name = prof.get("last_name") or ""
        report["name"] = (first_name + " " + last_name).strip() or None
        report["username"] = prof.get("username")
        report["birthdate"] = prof.get("birthdate")
        report["avatar_url"] = prof.get("profile_picture_url")

        log(f"  - Tên       : {report['name'] or '(trống)'}", "info")
        log(f"  - Username  : {report['username'] or '(chưa có)'}", "info")
        log(f"  - Ngày sinh : {report['birthdate'] or '(chưa có)'}", "info")
    except LocketError as e:
        log(f"  CẢNH BÁO - Lấy profile thất bại: {e}", "warn")
        report["errors"].append(f"profile_error: {e}")
    except Exception as e:
        log(f"  CẢNH BÁO - Lỗi không xác định khi lấy profile: {e}", "warn")
        report["errors"].append(f"profile_error: {e}")

    # 4. (Tùy chọn) Đếm số bạn bè qua client.friends.get_all_friends()
    if FETCH_FRIEND_COUNT:
        try:
            friends = client.friends.get_all_friends()
            report["friend_count"] = len(friends)
            log(f"  - Số bạn bè : {report['friend_count']}", "info")
        except Exception as e:
            log(f"  CẢNH BÁO - Lấy danh sách bạn bè thất bại: {e}", "warn")
            report["errors"].append(f"friends_error: {e}")

    return report


# ---------- Main ----------
def main():
    log("=========================================================", "title")
    log("              QUAN LY ACCOUNT LOCKET - manage.py        ", "title")
    log("=========================================================", "title")

    if "DÁN_TOKEN" in FIREBASE_APP_CHECK_TOKEN:
        log("Chưa dán App Check token của bạn vào FIREBASE_APP_CHECK_TOKEN", "err")
        return

    rem = token_remaining(FIREBASE_APP_CHECK_TOKEN)
    if rem is None or rem <= 0:
        log("Token App Check hết hạn hoặc không hợp lệ", "err")
        return
    log(f"\nToken App Check OK - còn {rem // 60} phút {rem % 60} giây", "ok")

    accounts = load_accounts(ACCOUNTS_FILE)
    if not accounts:
        log(f"Không có tài khoản nào trong {ACCOUNTS_FILE}", "err")
        return
    log(f"Tải được {len(accounts)} tài khoản\n", "ok")

    reports = []
    try:
        for i, (email, pw) in enumerate(accounts, 1):
            if (token_remaining(FIREBASE_APP_CHECK_TOKEN) or 0) < 60:
                log("Token App Check sắp hết hạn - dừng để tránh lỗi 401", "warn")
                break
            r = check_one_account(email, pw, i, len(accounts))
            reports.append(r)
            if i < len(accounts):
                time.sleep(DELAY_BETWEEN_ACCOUNTS)
    except KeyboardInterrupt:
        log("\nDừng theo yêu cầu - vẫn ghi báo cáo", "warn")

    # Ghi báo cáo
    log("\n" + "=" * 65, "title")
    log(f"Ghi báo cáo ra {REPORT_FILE}", "info")
    with open(REPORT_FILE, "w", encoding="utf-8") as f:
        f.write(f"# BAO CAO TAI KHOAN LOCKET - {time.strftime('%Y-%m-%d %H:%M:%S')}\n")
        f.write(f"# Token App Check remaining: {(token_remaining(FIREBASE_APP_CHECK_TOKEN) or 0)}s\n\n")
        for r in reports:
            f.write("=" * 65 + "\n")
            f.write(f"EMAIL        : {r['email']}\n")
            f.write(f"LOGIN        : {'OK' if r['ok_login'] else 'FAIL'}\n")
            f.write(f"UID          : {r['uid']}\n")
            f.write(f"NAME         : {r['name']}\n")
            f.write(f"USERNAME     : {r['username']}\n")
            f.write(f"BIRTHDATE    : {r['birthdate']}\n")
            f.write(f"AVATAR       : {r['avatar_url']}\n")
            if FETCH_FRIEND_COUNT:
                f.write(f"FRIEND COUNT : {r['friend_count']}\n")
            if r["errors"]:
                f.write(f"ERRORS       : {r['errors']}\n")
            f.write("\n")

    # Tóm tắt trên màn hình
    ok_login = sum(1 for r in reports if r["ok_login"])
    ok_profile = sum(1 for r in reports if r["profile_fetch_ok"])
    log("\n" + "=" * 65, "title")
    log(f"TỔNG KẾT: {len(reports)} tài khoản", "title")
    log(f"  - Đăng nhập OK     : {ok_login}/{len(reports)}", "info")
    log(f"  - Lấy profile OK   : {ok_profile}/{len(reports)}", "info")
    log(f"  - Báo cáo chi tiết : {REPORT_FILE}", "info")


if __name__ == "__main__":
    main()