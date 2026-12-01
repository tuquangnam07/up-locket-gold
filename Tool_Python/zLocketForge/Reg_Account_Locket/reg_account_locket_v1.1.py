# =====================================================================
# LOCKET REGISTER v1.1 — FULL LOGGING + ROBUST ERROR HANDLING
# =====================================================================
# Thay đổi so với v1.0:
#   ✓ VERBOSE mode: log request/response đầy đủ ra debug.log
#   ✓ Log mọi fail (trước đây "other" im lặng)
#   ✓ Sửa bug "burst" log sai khi chỉ cạn retry
#   ✓ Body 429 được retry có backoff, không trả "other" ngay
#   ✓ Global delay backoff khi fail liên tiếp (IP-level)
#   ✓ Token cooldown ngắn (5s) khi 429 chưa burst
#   ✓ Cache JWT payload trong TokenState
#   ✓ Lưu info_accounts.jsonl (JSON Lines, append-only)
#   ✓ fails.log + raw_responses.jsonl để debug
#   ✓ Hiển thị đầy đủ: customToken, idToken, refreshToken, elapsed, attempts
#   ✓ ConnectError được mark proxy dead
#   ✓ Pre-validate proxy qua generate_204 (chính xác hơn 1.1.1.1)
#   ✓ Counters thread-safe hoàn toàn
# =====================================================================
#
# Cách dùng:
#   python3 reg_account_locket_v11.py
#   VERBOSE=1 python3 reg_account_locket_v11.py    # bật debug log
#
# =====================================================================

import requests, random, string, time, os, sys, json, base64
import threading, urllib3
from concurrent.futures import ThreadPoolExecutor, as_completed
from colorama import Fore, Style, init

init(autoreset=True)
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

# ==================== CẤU HÌNH ====================
EMAIL_DOMAIN = "tuquangnam.id.vn"
API_URL      = "https://api.locketcamera.com/createAccountWithEmailPassword"
FIREBASE_API_KEY = "AIzaSyCQngaaXQIfJaH0aS2l7REgIjD7nL431So"  # reserved, unused

REQUEST_TIMEOUT      = 10
PROXY_CHECK_TIMEOUT  = 8
PROXY_CHECK_WORKERS  = 200
PROXY_CHECK_URL      = "https://www.google.com/generate_204"

MAX_PROXY_RETRIES = 3           # tổng = MAX_PROXY_RETRIES + 1
MAX_WORKERS       = 2
WORKER_STAGGER    = 8.0
DELAY_MIN, DELAY_MAX = 20.0, 35.0
DELAY_BACKOFF_FACTOR = 1.5
DELAY_BACKOFF_MAX    = 120.0

TOKEN_STOP_THRESHOLD     = 120
MAX_CONSECUTIVE_ERRORS   = 8

TOKEN_COOLDOWN_SECONDS   = 60 * 60     # burst 429 → 1h
TOKEN_SHORT_COOLDOWN     = 5           # 429 lẻ → 5s
RATE_LIMIT_BURST         = 3
RATE_LIMIT_WINDOW        = 30.0

ACCOUNTS_FILE   = "accounts.txt"
INFO_JSONL_FILE = "info_accounts.jsonl"
PROXY_FILE      = "proxy.txt"
TOKENS_FILE     = "tokens.txt"
FAILS_LOG       = "fails.log"
RAW_RESP_LOG    = "raw_responses.jsonl"
DEBUG_LOG       = "debug.log"

VERBOSE = os.getenv("VERBOSE", "0") == "1"

# ==================== HEADERS ====================
BASE_HEADERS = {
    "Host": "api.locketcamera.com",
    "Accept": "*/*",
    "Accept-Language": "vi-VN,vi;q=0.9",
    "User-Agent": "com.locket.Locket/1.121.1 iPhone/18.2 hw/iPhone12_1",
    "Firebase-Instance-ID-Token": "d7ChZwJHhEtsluXwXxbjmj:APA91bFoMIgxwf-2tmY9QLy82lKMEWL6S4d8vb9ctY3JxLLTQB1k6312TcgtqJjWFhQVz_J4wIFvE0Kfroztu1vbZDOFc65s0vvj68lNJM4XuJg1onEODiBG3r7YGrQLiHkBV1gEoJ5f",
    "Connection": "keep-alive",
    "Content-Type": "application/json",
}

# ==================== LOGGING ====================
_print_lock = threading.Lock()
_file_lock  = threading.Lock()

def log(msg, level="info"):
    colors = {"info": Fore.CYAN, "ok": Fore.GREEN, "err": Fore.RED,
              "warn": Fore.YELLOW, "title": Fore.MAGENTA, "dbg": Fore.LIGHTBLACK_EX}
    line = f"[{time.strftime('%H:%M:%S')}] {msg}"
    with _print_lock:
        print(f"{colors.get(level, Fore.WHITE)}{line}{Style.RESET_ALL}")
        sys.stdout.flush()

def dbg(msg):
    if not VERBOSE: return
    line = f"[{time.strftime('%H:%M:%S')}] [DBG] {msg}"
    with _print_lock:
        print(Fore.LIGHTBLACK_EX + line + Style.RESET_ALL)
    with _file_lock:
        with open(DEBUG_LOG, "a", encoding="utf-8") as f:
            f.write(line + "\n")

def dbg_json(label, obj):
    if not VERBOSE: return
    try:
        dbg(f"{label}: {json.dumps(obj, ensure_ascii=False)[:2000]}")
    except Exception:
        dbg(f"{label}: <unserializable>")

def log_token_status(token_states):
    if not token_states: return
    log("── TOKEN STATUS ──", "title")
    for i, ts in enumerate(token_states):
        rem = ts.remaining_seconds()
        log(f"  Token#{i+1} [{ts.label}]: {ts.status_label()} "
            f"| còn {rem//60}p{rem%60}s | ok={ts.success_count} fail={ts.fail_count}")

# ==================== UTILITY ====================
def decode_jwt(token):
    try:
        parts = token.split(".")
        if len(parts) != 3: return None
        pad = "=" * (-len(parts[1]) % 4)
        return json.loads(base64.urlsafe_b64decode(parts[1] + pad))
    except Exception:
        return None

def check_token(token):
    p = decode_jwt(token)
    if not p or "exp" not in p: return None
    rem = p["exp"] - int(time.time())
    return rem if rem > 0 else None

def mask_token(tok, head=20, tail=10):
    if not tok or len(tok) < head + tail + 5: return tok or ""
    return f"{tok[:head]}...{tok[-tail:]}"

def random_email():
    return "".join(random.choices(string.ascii_lowercase + string.digits, k=18)) + f"@{EMAIL_DOMAIN}"

def random_password():
    return "Zl" + "".join(random.choices(string.ascii_letters + string.digits, k=12))

def random_client_token():
    return "".join(random.choices("0123456789abcdef", k=40))

# ==================== GLOBAL DELAY BACKOFF ====================
_delay_factor = 1.0
_delay_lock   = threading.Lock()

def get_current_delay():
    base = random.uniform(DELAY_MIN, DELAY_MAX)
    with _delay_lock:
        return base * _delay_factor

def increase_delay():
    global _delay_factor
    with _delay_lock:
        _delay_factor = min(_delay_factor * DELAY_BACKOFF_FACTOR,
                            DELAY_BACKOFF_MAX / DELAY_MIN)
        dbg(f"delay factor → {_delay_factor:.2f}")

def reset_delay():
    global _delay_factor
    with _delay_lock:
        _delay_factor = 1.0

# ==================== TOKEN STATE ====================
class TokenState:
    """Bọc 1 AppCheck token + theo dõi cooldown/fail/success."""

    def __init__(self, token, label=""):
        self.token = token
        self.label = label or mask_token(token, 12, 8)
        self.cool_until = 0
        self.lock = threading.Lock()
        self._recent_429 = []
        self.dead = False
        self.fail_count = 0
        self.success_count = 0
        self._payload_cache = None
        self._payload_cache_time = 0.0

    def _payload(self):
        now = time.time()
        if self._payload_cache is None or (now - self._payload_cache_time) > 10:
            self._payload_cache = decode_jwt(self.token)
            self._payload_cache_time = now
        return self._payload_cache

    def is_available(self):
        with self.lock:
            if self.dead: return False
            return time.time() >= self.cool_until

    def remaining_seconds(self):
        p = self._payload()
        if not p or "exp" not in p: return 0
        return max(0, p["exp"] - int(time.time()))

    def report_fail(self, is_rate_limit=False):
        """Trả 'long_cooldown' | 'short_cooldown' | None."""
        with self.lock:
            self.fail_count += 1
            now = time.time()
            if is_rate_limit:
                self._recent_429 = [t for t in self._recent_429 if now - t < RATE_LIMIT_WINDOW]
                self._recent_429.append(now)
                if len(self._recent_429) >= RATE_LIMIT_BURST:
                    self.cool_until = now + TOKEN_COOLDOWN_SECONDS
                    self._recent_429 = []
                    return "long_cooldown"
                self.cool_until = max(self.cool_until, now + TOKEN_SHORT_COOLDOWN)
                return "short_cooldown"
        return None

    def report_success(self):
        with self.lock:
            self.success_count += 1
            self.fail_count = 0
            self._recent_429 = []

    def mark_dead(self):
        with self.lock:
            self.dead = True

    def status_label(self):
        if self.dead: return "DEAD"
        rem = self.cool_until - time.time()
        if rem > 0:
            return f"COOLDOWN ({int(rem)}s)"
        return "OK"

# ==================== PROXY POOL ====================
class ProxyPool:
    def __init__(self, filepath=PROXY_FILE):
        self.proxies, self.dead = [], set()
        self.idx = 0
        self._lock = threading.Lock()
        if not os.path.exists(filepath):
            log(f"Không thấy {filepath}", "warn"); return
        with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#"): continue
                if not line.startswith(("http://", "https://")):
                    line = "http://" + line
                self.proxies.append({"http": line, "https": line, "raw": line})
        random.shuffle(self.proxies)
        log(f"Đã tải {len(self.proxies)} proxy")

    def total(self): return len(self.proxies)
    def alive(self):
        with self._lock:
            return len(self.proxies) - len(self.dead)

    def get_next(self):
        with self._lock:
            if self.alive() == 0: return None
            for _ in range(self.total()):
                if self.idx >= self.total(): self.idx = 0
                p = self.proxies[self.idx]; self.idx += 1
                if p["raw"] not in self.dead: return p
            return None

    def mark_dead(self, p):
        if not p: return
        with self._lock:
            if p["raw"] not in self.dead:
                self.dead.add(p["raw"])
                dbg(f"proxy dead: {p['raw']}")

    def prevalidate(self):
        if not self.proxies: return
        log(f"Test {self.total()} proxy ({PROXY_CHECK_WORKERS} threads)...", "info")
        working = 0
        def check(p):
            try:
                r = requests.get(PROXY_CHECK_URL,
                                 proxies={"http": p["http"], "https": p["https"]},
                                 timeout=PROXY_CHECK_TIMEOUT, verify=False)
                # generate_204 trả 204 hoặc 200 khi OK
                return p, r.status_code in (200, 204)
            except Exception:
                return p, False
        with ThreadPoolExecutor(max_workers=PROXY_CHECK_WORKERS) as ex:
            for fut in as_completed([ex.submit(check, p) for p in self.proxies]):
                p, ok = fut.result()
                if not ok: self.mark_dead(p)
                else: working += 1
        log(f"✅ Proxy sống: {working}/{self.total()} — loại {self.total()-working} chết", "ok")

# ==================== FILE WRITERS ====================
def save_success(info):
    with _file_lock:
        with open(ACCOUNTS_FILE, "a", encoding="utf-8") as f:
            f.write(f"{info['email']}:{info['password']}\n")
        with open(INFO_JSONL_FILE, "a", encoding="utf-8") as f:
            f.write(json.dumps(info, ensure_ascii=False) + "\n")

def save_fail(idx, reason, token_label, proxy_used, extra=None):
    rec = {
        "idx": idx,
        "reason": reason,
        "token": token_label,
        "proxy": proxy_used,
        "time": time.strftime("%Y-%m-%d %H:%M:%S"),
    }
    if extra: rec.update(extra)
    with _file_lock:
        with open(FAILS_LOG, "a", encoding="utf-8") as f:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")

def save_raw(idx, attempt, req_headers, req_body, status_code, resp_text, elapsed_ms):
    rec = {
        "idx": idx, "attempt": attempt, "status": status_code,
        "elapsed_ms": elapsed_ms,
        "req_headers": {k: mask_token(v, 20, 10) for k, v in req_headers.items()},
        "req_body": req_body,
        "resp_preview": (resp_text or "")[:1500],
        "time": time.strftime("%Y-%m-%d %H:%M:%S"),
    }
    with _file_lock:
        with open(RAW_RESP_LOG, "a", encoding="utf-8") as f:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")

# ==================== CREATE ONE ====================
def create_one(token_state, proxy_pool, idx, total, use_proxy):
    """
    Trả dict nếu OK, hoặc string status:
      "rate_limit" | "token_dead" | "no_proxy" | "retry_exhausted" | "other"
    Mọi lý do fail đều được log + ghi fails.log (ngoại trừ rate_limit cần token
    report trước đó).
    """
    appcheck = token_state.token
    email = random_email()
    password = random_password()
    last_status = "retry_exhausted"
    last_extra = {}

    for attempt in range(MAX_PROXY_RETRIES + 1):
        p = None; proxy_dict = None; proxy_label = "direct"

        if use_proxy:
            p = proxy_pool.get_next()
            if p is None:
                log(f"  [{idx}] hết proxy → no_proxy", "err")
                return "no_proxy"
            proxy_dict = {"http": p["http"], "https": p["https"]}
            proxy_label = p["raw"]

        headers = BASE_HEADERS.copy()
        headers["X-Firebase-AppCheck"] = appcheck
        payload = {"data": {
            "email": email, "password": password,
            "client_email_verif": True,
            "client_token": random_client_token(),
            "platform": "ios",
        }}

        dbg(f"[{idx}] attempt={attempt+1}/{MAX_PROXY_RETRIES+1} proxy={proxy_label} email={email}")
        dbg_json(f"[{idx}] req_body", payload)
        dbg(f"[{idx}] req appcheck={mask_token(appcheck, 20, 10)}")

        t0 = time.time()
        try:
            r = requests.post(API_URL, headers=headers, json=payload,
                              proxies=proxy_dict, timeout=REQUEST_TIMEOUT, verify=False)
            elapsed_ms = int((time.time() - t0) * 1000)
        except requests.exceptions.ProxyError as e:
            elapsed_ms = int((time.time() - t0) * 1000)
            dbg(f"[{idx}] ProxyError: {e}")
            if p: proxy_pool.mark_dead(p)
            last_status = "retry_exhausted"; last_extra = {"error": "proxy_error"}
            continue
        except requests.exceptions.ConnectError as e:
            elapsed_ms = int((time.time() - t0) * 1000)
            dbg(f"[{idx}] ConnectError: {e}")
            if p: proxy_pool.mark_dead(p)
            last_status = "retry_exhausted"; last_extra = {"error": "connect_error"}
            continue
        except requests.exceptions.Timeout as e:
            elapsed_ms = int((time.time() - t0) * 1000)
            dbg(f"[{idx}] Timeout: {e}")
            if p: proxy_pool.mark_dead(p)
            last_status = "retry_exhausted"; last_extra = {"error": "timeout"}
            continue
        except Exception as e:
            elapsed_ms = int((time.time() - t0) * 1000)
            dbg(f"[{idx}] Exception: {type(e).__name__}: {e}")
            last_status = "retry_exhausted"; last_extra = {"error": type(e).__name__}
            continue

        # Log raw
        dbg(f"[{idx}] resp HTTP {r.status_code} in {elapsed_ms}ms")
        dbg(f"[{idx}] resp body: {r.text[:500]}")
        save_raw(idx, attempt, headers, payload, r.status_code, r.text, elapsed_ms)

        # ---------- Handle status ----------
        if r.status_code == 200:
            try:
                data = r.json()
            except Exception:
                log(f"  [{idx}] 200 nhưng body không phải JSON: {r.text[:100]}", "err")
                last_status = "other"; last_extra = {"error": "invalid_json"}
                continue

            result = data.get("result", {}) or {}
            body_status = result.get("status")

            if body_status == 200:
                custom_token = result.get("token", "")
                if not custom_token:
                    log(f"  [{idx}] body status 200 nhưng thiếu token", "err")
                    last_status = "other"; last_extra = {"error": "no_token"}
                    continue

                payload_jwt = decode_jwt(custom_token) or {}
                uid = payload_jwt.get("uid", "")
                dbg_json(f"[{idx}] customToken payload", payload_jwt)

                return {
                    "email": email,
                    "password": password,
                    "uid": uid,
                    "customToken": custom_token,
                    "idToken": "",
                    "refreshToken": "",
                    "displayName": payload_jwt.get("name", "") or "",
                    "proxy_used": proxy_label,
                    "created_at": time.strftime("%Y-%m-%d %H:%M:%S"),
                    "elapsed_ms": elapsed_ms,
                    "attempts": attempt + 1,
                    "token_used": token_state.label,
                    "custom_exp": payload_jwt.get("exp"),
                }

            elif body_status == 429:
                log(f"  [{idx}] body 429 (rate_limit)", "warn")
                action = token_state.report_fail(is_rate_limit=True)
                if action == "long_cooldown":
                    return "rate_limit"
                last_status = "rate_limit"; last_extra = {"error": "body_429"}
                # backoff trước khi retry
                time.sleep(TOKEN_SHORT_COOLDOWN)
                continue

            else:
                log(f"  [{idx}] body status={body_status}: {r.text[:120]}", "err")
                last_status = "other"
                last_extra = {"error": f"body_status_{body_status}"}
                continue

        elif r.status_code == 401:
            log(f"  [{idx}] HTTP 401 — token bị từ chối", "err")
            token_state.mark_dead()
            return "token_dead"

        elif r.status_code == 403:
            log(f"  [{idx}] HTTP 403 — bị block (proxy/IP)", "warn")
            if p: proxy_pool.mark_dead(p)
            last_status = "retry_exhausted"; last_extra = {"error": "http_403"}
            continue

        elif r.status_code == 429:
            log(f"  [{idx}] HTTP 429 (rate_limit)", "warn")
            action = token_state.report_fail(is_rate_limit=True)
            if action == "long_cooldown":
                return "rate_limit"
            last_status = "rate_limit"; last_extra = {"error": "http_429"}
            time.sleep(TOKEN_SHORT_COOLDOWN)
            continue

        elif r.status_code in (502, 503, 504):
            log(f"  [{idx}] HTTP {r.status_code} — server/proxy lỗi", "warn")
            if p: proxy_pool.mark_dead(p)
            last_status = "retry_exhausted"; last_extra = {"error": f"http_{r.status_code}"}
            continue

        else:
            log(f"  [{idx}] HTTP {r.status_code}: {r.text[:120]}", "err")
            last_status = "other"; last_extra = {"error": f"http_{r.status_code}"}
            return "other"

    # Hết retry
    dbg(f"[{idx}] retry exhausted → {last_status} {last_extra}")
    save_fail(idx, last_status, token_state.label, proxy_label if use_proxy else "direct", last_extra)
    return last_status

# ==================== DISPLAY ====================
def display_account(info, idx, total):
    W = 78
    def row(l, v):
        t = f"{l}: {v}"
        if len(t) > W - 3: t = t[:W-6] + "..."
        return "║ " + t.ljust(W - 3) + " ║"
    with _print_lock:
        print(Fore.GREEN + "╔" + "═"*(W-2) + "╗")
        print("║ " + f"✓ ACCOUNT {idx}/{total}".ljust(W-3) + " ║")
        print("╠" + "═"*(W-2) + "╣")
        print(row("Email",        info["email"]))
        print(row("Password",     info["password"]))
        print(row("UID",          info["uid"] or "(trống)"))
        print(row("CustomToken",  mask_token(info["customToken"], 40, 20)))
        print(row("IDToken",      info["idToken"] or "(chưa exchange)"))
        print(row("RefreshToken", info["refreshToken"] or "(chưa exchange)"))
        print(row("DisplayName",  info["displayName"] or "(trống)"))
        print(row("Proxy used",   info["proxy_used"]))
        print(row("Token used",   info["token_used"]))
        print(row("Attempts",     info["attempts"]))
        print(row("Elapsed",      f"{info['elapsed_ms']}ms"))
        print(row("Created at",   info["created_at"]))
        print("╚" + "═"*(W-2) + "╝" + Style.RESET_ALL)

# ==================== MAIN ====================
def main():
    print(Fore.CYAN + "╔═══════════════════════════════════════════════════════════╗")
    print("║   LOCKET REGISTER v1.1 — FULL LOG + ROBUST HANDLING      ║")
    print("╚═══════════════════════════════════════════════════════════╝" + Style.RESET_ALL)

    if VERBOSE:
        log(f"VERBOSE mode ON — debug → {DEBUG_LOG}", "info")

    # ---------- 1. Tokens ----------
    tokens = []
    if os.path.exists(TOKENS_FILE):
        with open(TOKENS_FILE, "r", encoding="utf-8", errors="ignore") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#"):
                    tokens.append(line)
        if tokens:
            log(f"Đã tải {len(tokens)} token từ {TOKENS_FILE}", "info")
    if not tokens:
        token = input(Fore.GREEN + "[1] AppCheck Token: " + Style.RESET_ALL).strip()
        if not token: log("Token trống.", "err"); return
        tokens = [token]

    token_states = []
    for i, tk in enumerate(tokens):
        ts = TokenState(tk, f"token#{i+1}")
        rem = ts.remaining_seconds()
        if rem and rem > TOKEN_STOP_THRESHOLD:
            token_states.append(ts)
            log(f"  Token#{i+1} [{ts.label}] OK — còn {rem//60}p{rem%60}s", "ok")
        else:
            log(f"  Token#{i+1} hết hạn/sắp hết ({rem}s) — bỏ", "warn")
    if not token_states:
        log("Không có token khả dụng.", "err"); return

    # ---------- 2. Mode ----------
    print(Fore.YELLOW + "\n[2] Chế độ:" + Style.RESET_ALL)
    print("  [1] Proxy")
    print("  [2] Direct")
    use_proxy = (input(Fore.GREEN + "Chọn (1): " + Style.RESET_ALL).strip() or "1") == "1"

    proxy_pool = None
    if use_proxy:
        proxy_pool = ProxyPool(PROXY_FILE)
        if proxy_pool.total() == 0:
            log("Không có proxy.", "err")
            if input("Chuyển direct? [y/N]: ").strip().lower() not in ("y","yes"): return
            use_proxy = False
        else:
            proxy_pool.prevalidate()
            if proxy_pool.alive() == 0:
                log("Không còn proxy sống.", "err")
                if input("Chuyển direct? [y/N]: ").strip().lower() not in ("y","yes"): return
                use_proxy = False

    # ---------- 3. Số lượng ----------
    try:
        total = int(input(Fore.GREEN + f"\n[3] Số account (10): " + Style.RESET_ALL) or "10")
    except ValueError:
        total = 10

    # ---------- 4. Workers ----------
    n_tok = len(token_states)
    default_workers = min(MAX_WORKERS, n_tok) if not use_proxy else min(MAX_WORKERS, max(1, n_tok))
    try:
        workers = int(input(Fore.GREEN + f"[4] Workers ({default_workers}): " + Style.RESET_ALL) or str(default_workers))
        workers = max(1, min(workers, 4))
    except ValueError:
        workers = default_workers

    # ---------- Summary ----------
    log("=" * 62, "title")
    log(f"Domain     : @{EMAIL_DOMAIN}")
    log(f"Chế độ     : {'PROXY' if use_proxy else 'DIRECT'}")
    if use_proxy: log(f"Proxy sống : {proxy_pool.alive()}/{proxy_pool.total()}")
    log(f"Tokens     : {n_tok}")
    log(f"Số lượng   : {total}")
    log(f"Workers    : {workers}")
    log(f"Delay base : {DELAY_MIN}-{DELAY_MAX}s (factor ×{DELAY_BACKOFF_FACTOR} on fail)")
    log(f"VERBOSE    : {'ON' if VERBOSE else 'OFF'}")
    log("=" * 62, "title")

    log_token_status(token_states)

    # ---------- Run ----------
    start_ts = time.time()
    success = 0; fails = 0
    consecutive = 0
    counter_lock = threading.Lock()
    stop_event = threading.Event()

    def pick_token():
        available = [t for t in token_states if t.is_available()]
        if not available: return None
        return random.choice(available)

    def worker(idx):
        nonlocal success, fails, consecutive
        if stop_event.is_set(): return

        ts = pick_token()
        if ts is None:
            stop_event.set()
            log("Tất cả token đã cooldown → dừng.", "err")
            return

        if ts.remaining_seconds() < TOKEN_STOP_THRESHOLD:
            ts.mark_dead()
            log(f"  [{idx}] Token {ts.label} sắp hết hạn → bỏ", "warn")
            return

        result = create_one(ts, proxy_pool, idx, total, use_proxy)

        if isinstance(result, dict):
            display_account(result, idx, total)
            save_success(result)
            ts.report_success()
            with counter_lock:
                success += 1
                consecutive = 0
            reset_delay()
            log(f"  ✓ [{idx}] OK (token={ts.label}, {result['elapsed_ms']}ms, {result['attempts']} attempt)", "ok")
            return

        # ---- fail ----
        with counter_lock:
            fails += 1
            consecutive += 1
            cur_consec = consecutive

        if result == "rate_limit":
            log(f"  ⚠ [{idx}] Token {ts.label} 429 burst → cooldown 60 phút", "warn")
            save_fail(idx, "rate_limit_burst", ts.label,
                      "direct" if not use_proxy else "proxy")
            if not any(t.is_available() for t in token_states):
                stop_event.set()
                log("Tất cả token cooldown → dừng.", "err")
            return

        if result == "token_dead":
            log(f"  ✗ [{idx}] Token {ts.label} dead (401)", "err")
            save_fail(idx, "token_dead", ts.label, "direct" if not use_proxy else "proxy")
            if not any(t.is_available() for t in token_states):
                stop_event.set()
            return

        if result == "no_proxy":
            stop_event.set()
            log("Hết proxy → dừng.", "err")
            return

        # retry_exhausted / other
        increase_delay()
        log(f"  ✗ [{idx}] {result} (consecutive={cur_consec})", "err")
        if cur_consec >= MAX_CONSECUTIVE_ERRORS:
            stop_event.set()
            log(f"  ✗ {cur_consec} lỗi liên tiếp — dừng.", "err")

    if workers == 1:
        for i in range(1, total + 1):
            if stop_event.is_set(): break
            worker(i)
            if i < total and not stop_event.is_set():
                d = get_current_delay()
                dbg(f"sleep {d:.1f}s before next")
                time.sleep(d)
    else:
        with ThreadPoolExecutor(max_workers=workers) as ex:
            futures = []
            for i in range(1, total + 1):
                if stop_event.is_set(): break
                futures.append(ex.submit(worker, i))
                time.sleep(WORKER_STAGGER)
            for f in as_completed(futures):
                try: f.result()
                except Exception as e: log(f"Worker err: {e}", "err")

    # ---------- Final ----------
    elapsed = time.time() - start_ts
    print("")
    log("=" * 62, "title")
    log(f"KẾT THÚC — {success} ✓ / {fails} ✗ / {int(elapsed)}s", "title")
    log_token_status(token_states)
    if use_proxy: log(f"  Proxy còn sống: {proxy_pool.alive()}/{proxy_pool.total()}")
    log(f"  Output: {ACCOUNTS_FILE}, {INFO_JSONL_FILE}, {FAILS_LOG}, {RAW_RESP_LOG}")
    if VERBOSE: log(f"  Debug:  {DEBUG_LOG}")
    log("=" * 62, "title")

if __name__ == "__main__":
    main()