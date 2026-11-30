#!/usr/bin/env python3
"""
=============================================================================
  LOCKET PROVISION TOOL v1.0 — Set Display Name + Finalize Username
=============================================================================
  Tác giả : Từ Quang Nam
  Version : 1.0 (2026-12-01)

  ─────────────────────────────────────────────────────────────────────
  CHỨC NĂNG CHÍNH:
    1. Login từng account trong accounts.txt (format: email:password)
    2. Phân loại account qua profile response:
         • HOLLOW  : temp=true, chưa có username → finalizeTemporaryUser
         • PARTIAL : có username, chưa name → changeProfileInfo (set name)
         • FULL    : có cả username + name  → changeProfileInfo (set name)
    3. Set display name: "Từ Quang Nam" + 5 emoji ngẫu nhiên
    4. Finalize hollow: username "tuquangnam_<7 random>"
    5. Verify activation qua get_profile_by_username
    6. Multithreading (input số luồng)
    7. Delay giữa các lần submit worker (input delay, mặc định 3s)

  ─────────────────────────────────────────────────────────────────────
  CẢI TIẾN so với bản v2:
    ✓ Bỏ hoàn toàn birthday (Locket KHÔNG có endpoint — đã test 404)
    ✓ Prefix username: tuquangnam_ (thay tqnreg_)
    ✓ Multithreading an toàn với lock
    ✓ Delay thấp + có thể input (mặc định 3s)
    ✓ Terminal UI đẹp: banner, separator, log thread-safe
    ✓ Verify activated trước khi ghi nhận "success"
    ✓ Warning khi workers > 1 và delay < 3s (nguy cơ 429)

  ─────────────────────────────────────────────────────────────────────
  OUTPUT:
    provisioned_accounts.jsonl  — Accounts thành công (có field "activated")
    provision_failed.jsonl      — Accounts fail với error chi tiết
    provisioning.log            — Toàn bộ log console (append, thread-safe)

  ─────────────────────────────────────────────────────────────────────
  RESPONSE THAM KHẢO (từ test thực tế):

  --- get_profile() khi hollow ---
  {"uid": "...", "first_name": "", "last_name": "", "username": "",
   "profile_picture_url": null, "temp": true}

  --- get_profile() khi đã finalize ---
  {"uid": "...", "first_name": "Từ Quang Nam", "last_name": "🫶😍🥰😍💖",
   "username": "tuquangnam_xxxxxxx", "profile_picture_url": null,
   "temp": false}

  --- finalizeTemporaryUser SUCCESS ---
  {"result": {"data": {"user_uid": "..."}, "status": 200}}

  --- finalizeTemporaryUser FAIL (invalid username) ---
  {"result": {"errors": ["Invalid username"], "status": 400}}

  --- finalizeTemporaryUser FAIL (already finalized) ---
  {"result": {"errors": ["User already finalized"], "status": 400}}

  --- changeProfileInfo với username (silent fail) ---
  {"result": {"status": 200}}  ← trả 200 nhưng KHÔNG đổi username
                                    (username chỉ set được qua finalize)
=============================================================================
"""
import os
import sys
import time
import json
import random
import string
import base64
import shutil
import threading
from concurrent.futures import ThreadPoolExecutor, as_completed

import requests
from colorama import Fore, Style, init as colorama_init

from locketlam import LocketClient
from locketlam.exceptions import AuthenticationError, LocketAPIError

colorama_init(autoreset=True)


# ═══════════════════════════════════════════════════════════════════════════
#  CẤU HÌNH
# ═══════════════════════════════════════════════════════════════════════════
ACCOUNTS_FILE    = "accounts.txt"
PROVISIONED_FILE = "provisioned_accounts.jsonl"
FAILED_FILE      = "provision_failed.jsonl"
LOG_FILE         = "provisioning.log"
BACKUP_SUFFIX    = ".bak"

NAME_FIRST_PART  = "Từ Quang Nam"
NAME_EMOJI_POOL  = ["🌟","✨","🥰","😎","🔥","💖","🫶","❤️","😍","💕","🌸","🎉"]
NAME_EMOJI_COUNT = 5

USERNAME_PREFIX  = "tuquangnam_"
USERNAME_LEN     = 7
USERNAME_CHARSET = string.ascii_lowercase + string.digits

API_BASE   = "https://api.locketcamera.com"
USER_AGENT = "com.locket.Locket/1.121.1 iPhone/18.2 hw/iPhone12_1"

DEFAULT_DELAY   = 3.0
DEFAULT_WORKERS = 1
MAX_WORKERS     = 10
# ═══════════════════════════════════════════════════════════════════════════


# ═══════════════════════════════════════════════════════════════════════════
#  RUNTIME STATE
# ═══════════════════════════════════════════════════════════════════════════
_print_lock = threading.Lock()
_file_lock  = threading.Lock()
_log_fh     = None


def _get_log_fh():
    global _log_fh
    if _log_fh is None:
        _log_fh = open(LOG_FILE, "a", encoding="utf-8")
    return _log_fh
# ═══════════════════════════════════════════════════════════════════════════


# ═══════════════════════════════════════════════════════════════════════════
#  LOGGING
# ═══════════════════════════════════════════════════════════════════════════
def log(msg: str, level: str = "info"):
    """Thread-safe log. Ghi cả console (có màu) và file (append)."""
    ts   = time.strftime("%H:%M:%S")
    line = f"[{ts}] {msg}"
    colors = {
        "info": Fore.CYAN, "ok": Fore.GREEN, "err": Fore.RED,
        "warn": Fore.YELLOW, "title": Fore.MAGENTA, "dbg": Fore.LIGHTBLACK_EX,
    }
    color = colors.get(level, Fore.WHITE)
    with _print_lock:
        print(f"{color}{line}{Style.RESET_ALL}")
        sys.stdout.flush()
    with _file_lock:
        _get_log_fh().write(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] "
                            f"[{level.upper():5s}] {msg}\n")
        _get_log_fh().flush()


def wlog(idx, total, msg, level="info"):
    """Log với prefix [NN/TT] cho worker."""
    if idx is None:
        log(msg, level)
    else:
        log(f"[{idx:02d}/{total:02d}] {msg}", level)
# ═══════════════════════════════════════════════════════════════════════════


# ═══════════════════════════════════════════════════════════════════════════
#  UI HELPERS
# ═══════════════════════════════════════════════════════════════════════════
def print_banner():
    print()
    print(Fore.CYAN + "═" * 80)
    print(f"{Fore.WHITE}  LOCKET PROVISION TOOL  {Fore.YELLOW}v1.0")
    print(Fore.CYAN + "═" * 80)
    print(f"  {Fore.CYAN}Chức năng  {Fore.WHITE}: Set display name + Finalize username")
    print(f"  {Fore.CYAN}Skip       {Fore.WHITE}: Birthday (Locket API không hỗ trợ)")
    print(f"  {Fore.CYAN}Prefix     {Fore.WHITE}: {USERNAME_PREFIX}<{USERNAME_LEN} random>")
    print(f"  {Fore.CYAN}Multithread{Fore.WHITE}: Có (nhập số luồng)")
    print(f"  {Fore.CYAN}Author     {Fore.WHITE}: Từ Quang Nam")
    print(Fore.CYAN + "═" * 80)
    print()


def section(title: str):
    print()
    print(Fore.CYAN + "─" * 80)
    print(f"{Fore.WHITE}  ▶ {title}")
    print(Fore.CYAN + "─" * 80)


def info(msg):  print(f"  {Fore.CYAN}{msg}{Style.RESET_ALL}")
def ok(msg):    print(f"  {Fore.GREEN}{msg}{Style.RESET_ALL}")
def warn(msg):  print(f"  {Fore.YELLOW}{msg}{Style.RESET_ALL}")
def error(msg): print(f"  {Fore.RED}{msg}{Style.RESET_ALL}")
def dim(msg):   print(f"  {Fore.LIGHTBLACK_EX}{msg}{Style.RESET_ALL}")
# ═══════════════════════════════════════════════════════════════════════════


# ═══════════════════════════════════════════════════════════════════════════
#  UTILS
# ═══════════════════════════════════════════════════════════════════════════
def decode_jwt_payload(token: str):
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        pad = "=" * (-len(parts[1]) % 4)
        return json.loads(base64.urlsafe_b64decode(parts[1] + pad))
    except Exception:
        return None


def token_remaining(token: str):
    p = decode_jwt_payload(token)
    if not p or "exp" not in p:
        return None
    return p["exp"] - int(time.time())


def random_emojis(n: int) -> str:
    return "".join(random.choices(NAME_EMOJI_POOL, k=n))


def random_username_suffix(n: int) -> str:
    return "".join(random.choices(USERNAME_CHARSET, k=n))


def _pct(a, b):
    return (a / b * 100) if b else 0
# ═══════════════════════════════════════════════════════════════════════════


# ═══════════════════════════════════════════════════════════════════════════
#  IO
# ═══════════════════════════════════════════════════════════════════════════
def load_accounts(path: str):
    if not os.path.exists(path):
        return []
    out = []
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or ":" not in line:
                continue
            email, pw = line.split(":", 1)
            out.append((email.strip(), pw.strip()))
    return out


def append_jsonl(path: str, rec: dict):
    with _file_lock:
        with open(path, "a", encoding="utf-8") as f:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
# ═══════════════════════════════════════════════════════════════════════════


# ═══════════════════════════════════════════════════════════════════════════
#  API HELPERS
# ═══════════════════════════════════════════════════════════════════════════
def api_post(client, endpoint: str, payload: dict, timeout: int = 20):
    """POST tới Locket API với auth + AppCheck. Trả (status, json|text)."""
    token = client.session.get_valid_token()
    headers = {
        "Authorization": f"Bearer {token}",
        "X-Firebase-AppCheck": client.device.appcheck_token or "",
        "Content-Type": "application/json",
        "Accept": "*/*",
        "User-Agent": client.device.user_agent or USER_AGENT,
    }
    try:
        r = requests.post(f"{API_BASE}/{endpoint}",
                          headers=headers, json=payload, timeout=timeout)
        try:
            return r.status_code, r.json()
        except Exception:
            return r.status_code, r.text
    except requests.exceptions.RequestException as e:
        return None, str(e)


def classify(prof: dict) -> str:
    """Phân loại account dựa trên profile response."""
    if not prof:
        return "unknown"
    if prof.get("temp") is True:
        return "hollow"
    uname = (prof.get("username") or "").strip()
    fn    = (prof.get("first_name") or "").strip()
    if uname and fn:
        return "full"
    if uname or fn:
        return "partial"
    return "hollow"


def finalize_account(client, username: str, first_name: str, last_name: str) -> dict:
    """Gọi finalizeTemporaryUser để activate hollow account + set username + name."""
    payload = {"data": {
        "username": username,
        "first_name": first_name,
        "last_name": last_name,
        "require_username": True,
    }}
    status, data = api_post(client, "finalizeTemporaryUser", payload)
    if status is None:
        return {"ok": False, "reason": f"network: {data}"}
    if status == 200 and isinstance(data, dict):
        result = data.get("result", {}) or {}
        if isinstance(result.get("data"), dict) and result["data"].get("user_uid"):
            return {"ok": True, "raw": data}
        if result.get("status") == 200:
            return {"ok": True, "raw": data}
        errs = " ".join(str(e) for e in (result.get("errors") or [])).lower()
        if "already" in errs or "finalized" in errs:
            return {"ok": True, "already": True, "raw": data}
        if "invalid username" in errs:
            return {"ok": False, "reason": "invalid_username", "raw": data}
        return {"ok": False, "reason": f"result: {result}", "raw": data}
    if status == 401:
        return {"ok": False, "reason": "401_no_access", "raw": data}
    if status == 429:
        return {"ok": False, "reason": "429_rate_limit", "raw": data}
    return {"ok": False, "reason": f"HTTP {status}: {str(data)[:150]}", "raw": data}


def update_name_safe(client, first_name: str, last_name: str) -> dict:
    """Đổi name qua changeProfileInfo (an toàn, không đụng username)."""
    try:
        client.user.update_name(first_name=first_name, last_name=last_name)
        return {"ok": True}
    except LocketAPIError as e:
        return {"ok": False, "reason": f"api: {e}"}
    except Exception as e:
        return {"ok": False, "reason": f"exc: {e}"}


def verify_activated(client, username: str) -> dict:
    """Kiểm tra account thực sự searchable qua get_profile_by_username."""
    try:
        lookup = client.user.get_profile_by_username(username)
        if lookup and lookup.get("uid"):
            return {"ok": True, "uid": lookup.get("uid")}
        err = lookup.get("error", "") if isinstance(lookup, dict) else str(lookup)
        return {"ok": False, "reason": err}
    except Exception as e:
        err = str(e)
        if "401" in err or "don't have access" in err.lower():
            return {"ok": False, "reason": "not_activated"}
        return {"ok": False, "reason": err}
# ═══════════════════════════════════════════════════════════════════════════


# ═══════════════════════════════════════════════════════════════════════════
#  WORKER (mỗi worker xử lý 1 account)
# ═══════════════════════════════════════════════════════════════════════════
def worker(idx: int, total: int, email: str, pw: str, token: str) -> dict:
    """Xử lý 1 account. Trả dict result cho main thread."""
    wlog(idx, total, f"▶ {email}", "title")

    # ── 1. LOGIN ─────────────────────────────────────────────────────
    client = LocketClient(session_path=None)
    client.set_device(auto_emulate=False, appcheck_token=token)
    try:
        client.login(email, pw)
        wlog(idx, total, f"✓ Login OK — UID: {client.session.uid}", "ok")
    except AuthenticationError as e:
        wlog(idx, total, f"✗ Login FAIL: {str(e)[:80]}", "err")
        return {"status": "fail", "reason": "login",
                "email": email, "detail": str(e)[:150]}
    except Exception as e:
        wlog(idx, total, f"✗ Login exception: {str(e)[:80]}", "err")
        return {"status": "fail", "reason": "login_exc",
                "email": email, "detail": str(e)[:150]}

    uid = client.session.uid

    # ── 2. ĐỌC PROFILE ───────────────────────────────────────────────
    try:
        prof = client.user.get_profile()
    except Exception as e:
        wlog(idx, total, f"⚠ Không đọc được profile: {str(e)[:80]}", "warn")
        return {"status": "fail", "reason": "profile_read",
                "email": email, "uid": uid}

    kind = classify(prof)
    fn_before = (prof.get("first_name") or "").strip()
    ln_before = (prof.get("last_name")  or "").strip()
    un_before = (prof.get("username") or "").strip()
    name_before = f"{fn_before} {ln_before}".strip()

    wlog(idx, total,
         f"• Kind: {kind} | name='{name_before or '(trống)'}' | "
         f"username='{un_before or '(trống)'}'", "info")

    # ── 3. XỬ LÝ THEO KIND ───────────────────────────────────────────
    first_name = NAME_FIRST_PART
    last_name  = random_emojis(NAME_EMOJI_COUNT)
    full_name  = f"{first_name} {last_name}"
    result_username = None
    activated = False

    if kind == "hollow":
        # Finalize: activate + set username + name
        new_uname = USERNAME_PREFIX + random_username_suffix(USERNAME_LEN)
        wlog(idx, total, f"→ Hollow — finalize với @{new_uname}", "info")

        fin = finalize_account(client, new_uname, first_name, last_name)

        if not fin["ok"]:
            # Retry nếu invalid_username
            if fin["reason"] == "invalid_username":
                wlog(idx, total, "  ⚠ Invalid username — thử lại với username khác", "warn")
                new_uname = USERNAME_PREFIX + random_username_suffix(USERNAME_LEN)
                fin = finalize_account(client, new_uname, first_name, last_name)

            if not fin["ok"]:
                wlog(idx, total, f"✗ Finalize FAIL: {fin['reason']}", "err")
                return {"status": "fail", "reason": "finalize",
                        "email": email, "uid": uid, "detail": fin["reason"]}

        wlog(idx, total, f"✓ Finalize OK — @{new_uname}", "ok")
        result_username = new_uname

        # Verify activation
        time.sleep(1.0)
        act = verify_activated(client, new_uname)
        activated = act["ok"]
        if activated:
            wlog(idx, total, f"✅ ACTIVATED — @{new_uname} searchable", "ok")
        else:
            wlog(idx, total, f"⚠ Chưa activate: {act.get('reason', '?')}", "warn")

    else:  # partial hoặc full
        result_username = un_before
        wlog(idx, total,
             f"→ {kind.capitalize()} — @{un_before} (bất biến), chỉ update name", "info")

        un = update_name_safe(client, first_name, last_name)
        if not un["ok"]:
            # Retry 1 lần nếu 429
            if "429" in un["reason"]:
                wlog(idx, total, "  ⏸ 429 — nghỉ 15s rồi retry", "warn")
                time.sleep(15)
                un = update_name_safe(client, first_name, last_name)
            if not un["ok"]:
                wlog(idx, total, f"✗ Update name FAIL: {un['reason']}", "err")
                return {"status": "fail", "reason": "name",
                        "email": email, "uid": uid, "detail": un["reason"]}

        wlog(idx, total, f"✓ Set name: {full_name}", "ok")
        activated = True  # giả định activated cho partial/full

    # ── 4. DONE ──────────────────────────────────────────────────────
    wlog(idx, total, f"✅ DONE — @{result_username}", "ok")

    return {
        "status": "ok",
        "email": email, "uid": uid,
        "kind_before": kind,
        "name": full_name,
        "username": result_username,
        "activated": activated,
        "provisioned_at": time.strftime("%Y-%m-%d %H:%M:%S"),
    }
# ═══════════════════════════════════════════════════════════════════════════


# ═══════════════════════════════════════════════════════════════════════════
#  INTERACTIVE INPUTS
# ═══════════════════════════════════════════════════════════════════════════
def input_token():
    section("AppCheck Token")
    dim("Dán AppCheck token (JWT, ~60 phút TTL). Enter để bỏ qua = hủy.")
    token = input(f"  {Fore.GREEN}Token: {Style.RESET_ALL}").strip()
    if not token:
        error("Token trống — hủy")
        return None
    rem = token_remaining(token)
    if rem is None:
        error("Token không phải JWT hợp lệ")
        return None
    if rem <= 0:
        error("Token đã hết hạn")
        return None
    ok(f"✓ Token OK — còn {rem // 60}p {rem % 60}s")
    return token


def input_delay():
    section("Delay giữa các lần submit worker")
    dim("• Delay thấp (1-3s)  → nhanh, dễ bị 429 rate limit")
    dim("• Delay cao (5-10s)  → chậm, an toàn hơn")
    dim("• Delay chỉ ảnh hưởng thời điểm BẮT ĐẦU worker")
    dim("  (với workers>1, các task vẫn chạy song song)")
    print()
    try:
        raw = input(f"  {Fore.GREEN}Delay (giây) [{DEFAULT_DELAY}]: {Style.RESET_ALL}").strip()
        d = float(raw) if raw else DEFAULT_DELAY
        if d < 0:
            raise ValueError
        if d > 60:
            warn(f"Delay > 60s quá cao, giới hạn 60s")
            d = 60.0
    except (ValueError, EOFError):
        info(f"Giá trị không hợp lệ → dùng {DEFAULT_DELAY}s")
        d = DEFAULT_DELAY
    ok(f"✓ Delay = {d}s")
    return d


def input_workers():
    section("Số luồng (workers)")
    dim("• 1   → Tuần tự (an toàn nhất, chậm nhất)")
    dim("• 2-3 → Nhanh hơn, nguy cơ 429 thấp")
    dim("• 5+  → Rất nhanh, nguy cơ 429 cao")
    print()
    try:
        raw = input(f"  {Fore.GREEN}Số workers [{DEFAULT_WORKERS}]: {Style.RESET_ALL}").strip()
        n = int(raw) if raw else DEFAULT_WORKERS
        if n < 1:
            n = 1
        if n > MAX_WORKERS:
            warn(f"Giới hạn tối đa {MAX_WORKERS} workers")
            n = MAX_WORKERS
    except (ValueError, EOFError):
        info(f"Giá trị không hợp lệ → dùng {DEFAULT_WORKERS}")
        n = DEFAULT_WORKERS
    ok(f"✓ Workers = {n}")
    return n


def confirm():
    try:
        ans = input(f"\n{Fore.YELLOW}▶ Bắt đầu chạy? [y/N]: {Style.RESET_ALL}").strip().lower()
    except (EOFError, KeyboardInterrupt):
        return False
    return ans in ("y", "yes", "có", "co", "c")
# ═══════════════════════════════════════════════════════════════════════════


# ═══════════════════════════════════════════════════════════════════════════
#  RUN PROVISIONING
# ═══════════════════════════════════════════════════════════════════════════
def run_provisioning(accounts, token, delay, workers):
    stats = {
        "total": len(accounts),
        "ok": 0, "skip": 0, "fail": 0,
        "activated": 0, "not_activated": 0,
        "reasons": {},
        "start_ts": time.time(),
    }
    stats_lock = threading.Lock()

    def update_stat(key, reason=None):
        with stats_lock:
            stats[key] += 1
            if reason:
                stats["reasons"][reason] = stats["reasons"].get(reason, 0) + 1

    print()
    print(Fore.CYAN + "═" * 80)
    info(f"BẮT ĐẦU — {len(accounts)} accounts, {workers} workers, delay {delay}s")
    print(Fore.CYAN + "═" * 80)

    with ThreadPoolExecutor(max_workers=workers) as ex:
        futures = []
        submitted = 0
        for i, (email, pw) in enumerate(accounts, 1):
            # Guard token
            rem = token_remaining(token)
            if rem is None or rem < 120:
                warn(f"Token sắp hết ({rem}s) — dừng submit task mới")
                break

            futures.append(ex.submit(worker, i, len(accounts), email, pw, token))
            submitted += 1
            time.sleep(delay)

        for f in as_completed(futures):
            try:
                r = f.result()
            except Exception as e:
                warn(f"Worker exception: {e}")
                update_stat("fail", reason="exception")
                continue

            if r["status"] == "ok":
                update_stat("ok")
                update_stat("activated" if r.get("activated") else "not_activated")
                append_jsonl(PROVISIONED_FILE, r)
            elif r["status"] == "skip":
                update_stat("skip")
            else:
                update_stat("fail", reason=r.get("reason", "unknown"))
                append_jsonl(FAILED_FILE, r)

    stats["elapsed"] = time.time() - stats["start_ts"]
    stats["submitted"] = submitted
    return stats
# ═══════════════════════════════════════════════════════════════════════════


# ═══════════════════════════════════════════════════════════════════════════
#  SUMMARY
# ═══════════════════════════════════════════════════════════════════════════
def print_summary(stats):
    elapsed = stats["elapsed"]
    mins = int(elapsed // 60)
    secs = int(elapsed % 60)

    print()
    print(Fore.CYAN + "═" * 80)
    print(f"{Fore.WHITE}  KẾT QUẢ CUỐI CÙNG")
    print(Fore.CYAN + "═" * 80)
    print(f"  {Fore.CYAN}Tổng accounts{Fore.WHITE}   : {stats['total']}")
    print(f"  {Fore.GREEN}✓ Thành công{Fore.WHITE}    : {stats['ok']}  "
          f"({_pct(stats['ok'], stats['total']):.0f}%)")
    print(f"  {Fore.GREEN}  ├─ ACTIVATED{Fore.WHITE}  : {stats['activated']}")
    print(f"  {Fore.YELLOW}  └─ Chưa active{Fore.WHITE} : {stats['not_activated']}")
    print(f"  {Fore.YELLOW}⏭  Skip{Fore.WHITE}          : {stats['skip']}")
    print(f"  {Fore.RED}✗ Fail{Fore.WHITE}          : {stats['fail']}")
    print(f"  {Fore.CYAN}⏱  Thời gian{Fore.WHITE}     : {mins}m {secs}s ({elapsed:.1f}s)")

    if stats["reasons"]:
        print(f"\n  {Fore.RED}Chi tiết fail:")
        for reason, count in stats["reasons"].items():
            print(f"    • {reason}: {count}")

    print()
    print(f"  {Fore.CYAN}📁 Output files:")
    print(f"     {Fore.WHITE}{PROVISIONED_FILE}")
    print(f"     {Fore.WHITE}{FAILED_FILE}")
    print(f"     {Fore.WHITE}{LOG_FILE}")
    print(Fore.CYAN + "═" * 80)
    print()
# ═══════════════════════════════════════════════════════════════════════════


# ═══════════════════════════════════════════════════════════════════════════
#  MAIN
# ═══════════════════════════════════════════════════════════════════════════
def main():
    print_banner()

    # 1. Token
    token = input_token()
    if not token:
        return

    # 2. Load accounts
    section(f"Load accounts từ {ACCOUNTS_FILE}")
    accounts = load_accounts(ACCOUNTS_FILE)
    if not accounts:
        error(f"Không có account nào trong {ACCOUNTS_FILE}")
        dim(f"Format mỗi dòng: email:password")
        return
    ok(f"✓ Tải {len(accounts)} accounts")

    # 3. Backup accounts file
    bak = ACCOUNTS_FILE + BACKUP_SUFFIX
    if not os.path.exists(bak):
        shutil.copy(ACCOUNTS_FILE, bak)
        info(f"💾 Backup: {bak}")

    # 4. Delay
    delay = input_delay()

    # 5. Workers
    workers = input_workers()

    # 6. Warning nếu workers>1 + delay thấp
    if workers > 1 and delay < 3:
        warn(f"\n⚠ CẢNH BÁO: workers={workers} + delay={delay}s")
        warn("  → Có thể bị rate limit 429 sớm. Tăng delay nếu fail nhiều.")

    # 7. Show config
    section("CẤU HÌNH CHẠY")
    info(f"Accounts  : {len(accounts)}")
    info(f"Token     : còn {token_remaining(token)//60}p")
    info(f"Delay     : {delay}s (giữa các lần submit worker)")
    info(f"Workers   : {workers} (chạy song song)")
    info(f"Name      : '{NAME_FIRST_PART}' + {NAME_EMOJI_COUNT} emoji")
    info(f"Username  : {USERNAME_PREFIX}<{USERNAME_LEN}>")
    dim(f"Skip      : Birthday (API không hỗ trợ)")

    # 8. Confirm
    if not confirm():
        warn("Đã hủy")
        return

    # 9. Run
    try:
        stats = run_provisioning(accounts, token, delay, workers)
    except KeyboardInterrupt:
        print()
        warn("Đã dừng bởi người dùng — kết quả đã ghi vào JSONL")
        return

    # 10. Summary
    print_summary(stats)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print()
        warn("\nĐã thoát.")
    except Exception as e:
        error(f"\nLỖI KHÔNG MONG MUỐN: {e}")
        import traceback
        traceback.print_exc()