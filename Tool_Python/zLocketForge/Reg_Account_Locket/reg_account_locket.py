# =====================================================================
# LOCKET REGISTER v1.0 — FIX 429 + MULTI-TOKEN + FAST
# Fix chính:
#   ✓ Bỏ verifyCustomToken (chỉ decode UID từ custom JWT) → giảm 50% request
#   ✓ Phát hiện 429 diện rộng → cooldown token, dừng worker (không thử proxy vô ích)
#   ✓ Pre-check proxy bằng 1.1.1.1/cdn-cgi/trace (nhanh & chính xác)
#   ✓ Hỗ trợ nhiều token (tokens.txt) — mỗi worker 1 token → nhân quota
#   ✓ Workers mặc định 2 (không phải 4) để tránh đốt quota
# =====================================================================

import requests, random, string, time, os, sys, json, base64
import threading, urllib3
from concurrent.futures import ThreadPoolExecutor, as_completed
from colorama import Fore, Style, init

init(autoreset=True)
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

# ==================== CẤU HÌNH ====================
EMAIL_DOMAIN = "tuquangnam.id.vn"
API_URL = "https://api.locketcamera.com/createAccountWithEmailPassword"
FIREBASE_API_KEY = "AIzaSyCQngaaXQIfJaH0aS2l7REgIjD7nL431So"

REQUEST_TIMEOUT      = 10
PROXY_CHECK_TIMEOUT  = 5
PROXY_CHECK_WORKERS  = 200
PROXY_CHECK_URL      = "http://1.1.1.1/cdn-cgi/trace"

MAX_PROXY_RETRIES = 3
MAX_WORKERS       = 2
WORKER_STAGGER    = 8.0
DELAY_MIN, DELAY_MAX = 10.0, 20.0

TOKEN_STOP_THRESHOLD = 120
MAX_CONSECUTIVE_ERRORS = 8

# 429 → cooldown token
TOKEN_COOLDOWN_SECONDS = 60 * 60        # 1 giờ
RATE_LIMIT_BURST       = 3              # 3 lần 429 trong 30s → cooldown
RATE_LIMIT_WINDOW      = 30.0

ACCOUNTS_FILE  = "accounts.txt"
INFO_JSON_FILE = "info_accounts.json"
PROXY_FILE     = "proxy.txt"
TOKENS_FILE    = "tokens.txt"           # (tùy chọn) mỗi dòng 1 AppCheck token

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

_print_lock = threading.Lock()

def log(msg, level="info"):
    colors = {"info": Fore.CYAN, "ok": Fore.GREEN, "err": Fore.RED,
              "warn": Fore.YELLOW, "title": Fore.MAGENTA}
    with _print_lock:
        print(f"{colors.get(level, Fore.WHITE)}[{time.strftime('%H:%M:%S')}] {msg}{Style.RESET_ALL}")
        sys.stdout.flush()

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

# ==================== Token Pool ====================
class TokenState:
    """Bọc 1 AppCheck token + theo dõi cooldown khi bị 429."""
    def __init__(self, token, label=""):
        self.token = token
        self.label = label or mask_token(token, 12, 8)
        self.cool_until = 0
        self.lock = threading.Lock()
        self._recent_429 = []
        self.dead = False       # token hết hạn / bị 401

    def is_available(self):
        with self.lock:
            if self.dead: return False
            return time.time() >= self.cool_until

    def remaining_seconds(self):
        rem = check_token(self.token)
        return rem or 0

    def report_429(self):
        """Trả True nếu token cần cooldown (429 dồn dập)."""
        with self.lock:
            now = time.time()
            self._recent_429 = [t for t in self._recent_429 if now - t < RATE_LIMIT_WINDOW]
            self._recent_429.append(now)
            if len(self._recent_429) >= RATE_LIMIT_BURST:
                self.cool_until = now + TOKEN_COOLDOWN_SECONDS
                self._recent_429 = []
                return True
        return False

    def mark_dead(self):
        with self.lock:
            self.dead = True

    def status_label(self):
        if self.dead: return "DEAD"
        if time.time() < self.cool_until:
            return f"COOLDOWN ({int(self.cool_until - time.time())}s)"
        return "OK"

# ==================== Proxy Pool ====================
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
    def alive(self): return len(self.proxies) - len(self.dead)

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

    def prevalidate(self):
        if not self.proxies: return
        log(f"Test {self.total()} proxy ({PROXY_CHECK_WORKERS} threads)...", "info")
        working = 0
        def check(p):
            try:
                r = requests.get(PROXY_CHECK_URL,
                                 proxies={"http": p["http"], "https": p["https"]},
                                 timeout=PROXY_CHECK_TIMEOUT, verify=False)
                # 1.1.1.1 trả về text; 200 = proxy OK
                return p, r.status_code == 200
            except Exception:
                return p, False
        with ThreadPoolExecutor(max_workers=PROXY_CHECK_WORKERS) as ex:
            for fut in as_completed([ex.submit(check, p) for p in self.proxies]):
                p, ok = fut.result()
                if not ok: self.dead.add(p["raw"])
                else: working += 1
        log(f"✅ Proxy sống: {working}/{self.total()} — loại {self.total()-working} chết", "ok")

# ==================== Create account ====================
def create_one(token_state, proxy_pool, idx, total, use_proxy):
    """Trả dict nếu OK, hoặc 1 trong: 'rate_limit', 'token_dead', 'no_proxy', 'other'."""
    appcheck = token_state.token
    email = random_email()
    password = random_password()
    last_err = "other"

    for attempt in range(MAX_PROXY_RETRIES + 1):
        p = None; proxy_dict = None; proxy_label = "direct"

        if use_proxy:
            p = proxy_pool.get_next()
            if p is None:
                proxy_dict = None; proxy_label = "direct"
            else:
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

        try:
            r = requests.post(API_URL, headers=headers, json=payload,
                              proxies=proxy_dict, timeout=REQUEST_TIMEOUT, verify=False)
        except requests.exceptions.ProxyError:
            if p: proxy_pool.mark_dead(p)
            continue
        except requests.exceptions.Timeout:
            if p: proxy_pool.mark_dead(p)
            continue
        except Exception:
            continue

        # --- Xử lý status ---
        if r.status_code == 200:
            data = r.json()
            result = data.get("result", {}) or {}
            if result.get("status") != 200:
                # có thể là 429 ẩn trong body
                if result.get("status") == 429:
                    if token_state.report_429():
                        return "rate_limit"
                    return "other"
                log(f"  ✗ create status={result.get('status')}", "err")
                return "other"

            custom_token = result.get("token", "")
            if not custom_token:
                return "other"

            # Decode UID từ custom JWT — KHÔNG cần verifyCustomToken nữa
            payload_jwt = decode_jwt(custom_token) or {}
            uid = payload_jwt.get("uid", "")

            return {
                "email": email,
                "password": password,
                "uid": uid,
                "customToken": custom_token,
                "idToken": "",        # bỏ qua exchange
                "refreshToken": "",
                "displayName": "",
                "proxy_used": proxy_label,
                "created_at": time.strftime("%Y-%m-%d %H:%M:%S"),
            }

        elif r.status_code == 401:
            log("  ✗ 401 — token bị từ chối", "err")
            token_state.mark_dead()
            return "token_dead"

        elif r.status_code == 403:
            if p: proxy_pool.mark_dead(p)
            last_err = "blocked_403"; continue

        elif r.status_code == 429:
            # ⚡ 429 = token-level, không phải proxy → báo lên
            if token_state.report_429():
                return "rate_limit"
            # nếu chưa burst, thử lại với proxy khác
            last_err = "rate_limit"; continue

        elif r.status_code in (502, 503, 504):
            if p: proxy_pool.mark_dead(p)
            last_err = "blocked_502"; continue

        else:
            log(f"  ✗ HTTP {r.status_code}: {r.text[:80]}", "err")
            return "other"

    return last_err

# ==================== Save / display ====================
_save_lock = threading.Lock()

def save_all(info):
    with _save_lock:
        with open(ACCOUNTS_FILE, "a", encoding="utf-8") as f:
            f.write(f"{info['email']}:{info['password']}\n")
        existing = []
        if os.path.exists(INFO_JSON_FILE):
            try:
                with open(INFO_JSON_FILE, "r", encoding="utf-8") as f:
                    existing = json.load(f)
                if not isinstance(existing, list): existing = []
            except Exception:
                existing = []
        existing.append(info)
        with open(INFO_JSON_FILE, "w", encoding="utf-8") as f:
            json.dump(existing, f, ensure_ascii=False, indent=2)

def display_account(info, idx, total):
    W = 65
    def row(l, v):
        t = f"{l}: {v}"
        if len(t) > W - 3: t = t[:W-6] + "..."
        return "║ " + t.ljust(W - 3) + " ║"
    with _print_lock:
        print(Fore.GREEN + "╔" + "═"*(W-2) + "╗")
        print("║ " + f"✓ ACCOUNT {idx}/{total}".ljust(W-3) + " ║")
        print("╠" + "═"*(W-2) + "╣")
        print(row("Email", info["email"]))
        print(row("Password", info["password"]))
        print(row("UID", info["uid"] or "(trống)"))
        print(row("Proxy", info["proxy_used"]))
        print(row("Created at", info["created_at"]))
        print("╚" + "═"*(W-2) + "╝" + Style.RESET_ALL)

# ==================== Main ====================
def main():
    print(Fore.CYAN + "╔═══════════════════════════════════════════════════════╗")
    print("║   LOCKET REGISTER v1.0 — FIX 429 + MULTI-TOKEN       ║")
    print("╚═══════════════════════════════════════════════════════╝" + Style.RESET_ALL)

    # --- 1. Tokens ---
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
            log(f"  Token#{i+1} OK — còn {rem//60}p{rem%60}s", "ok")
        else:
            log(f"  Token#{i+1} hết hạn/sắp hết — bỏ", "warn")
    if not token_states:
        log("Không có token khả dụng.", "err"); return

    # --- 2. Mode ---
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

    # --- 3. Số lượng ---
    try:
        total = int(input(Fore.GREEN + f"\n[3] Số account (10): " + Style.RESET_ALL) or "10")
    except ValueError:
        total = 10

    # --- 4. Workers ---
    n_tok = len(token_states)
    default_workers = min(MAX_WORKERS, n_tok) if not use_proxy else min(MAX_WORKERS, max(1, n_tok))
    try:
        workers = int(input(Fore.GREEN + f"[4] Workers ({default_workers}): " + Style.RESET_ALL) or str(default_workers))
        workers = max(1, min(workers, 4))
    except ValueError:
        workers = default_workers

    # Summary
    log("=" * 62, "title")
    log(f"Domain     : @{EMAIL_DOMAIN}")
    log(f"Chế độ     : {'PROXY' if use_proxy else 'DIRECT'}")
    if use_proxy: log(f"Proxy sống : {proxy_pool.alive()}/{proxy_pool.total()}")
    log(f"Tokens     : {n_tok}")
    log(f"Số lượng   : {total}")
    log(f"Workers    : {workers}")
    log("=" * 62, "title")

    start_ts = time.time()
    success = 0; fails = 0
    consecutive = 0
    stop_event = threading.Event()

    def pick_token():
        """Round-robin lấy token đang available."""
        while True:
            available = [t for t in token_states if t.is_available()]
            if not available:
                return None
            return random.choice(available)

    def worker(idx):
        nonlocal success, fails, consecutive
        if stop_event.is_set(): return
        ts = pick_token()
        if ts is None:
            # all tokens cooldown → dừng
            stop_event.set()
            log("Tất cả token đã cooldown → dừng.", "err")
            return

        if ts.remaining_seconds() < TOKEN_STOP_THRESHOLD:
            ts.mark_dead(); return

        result = create_one(ts, proxy_pool, idx, total, use_proxy)

        if isinstance(result, dict):
            display_account(result, idx, total)
            save_all(result)
            with _print_lock:
                success += 1; consecutive = 0
            log(f"  ✓ [{idx}] đã lưu (token {ts.label})", "ok")

        elif result == "rate_limit":
            log(f"  ⚠ Token {ts.label} bị 429 burst → cooldown {TOKEN_COOLDOWN_SECONDS//60} phút", "warn")
            # nếu tất cả token đều cooldown → stop
            if not any(t.is_available() for t in token_states):
                stop_event.set()
                log("Tất cả token đang cooldown → dừng.", "err")

        elif result == "token_dead":
            log(f"  ✗ Token {ts.label} dead", "err")
            if not any(t.is_available() for t in token_states):
                stop_event.set()

        elif result == "no_proxy":
            stop_event.set(); log("Hết proxy.", "err")

        else:
            with _print_lock:
                fails += 1; consecutive += 1
                if consecutive >= MAX_CONSECUTIVE_ERRORS:
                    stop_event.set()
                    log(f"  ✗ {consecutive} lỗi liên tiếp — dừng.", "err")

    # Chạy
    if workers == 1:
        for i in range(1, total + 1):
            if stop_event.is_set(): break
            worker(i)
            if i < total:
                d = random.uniform(DELAY_MIN, DELAY_MAX)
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

    # Tổng kết
    elapsed = time.time() - start_ts
    print("")
    log("=" * 62, "title")
    log(f"KẾT THÚC — {success} ✓ / {fails} ✗ / {int(elapsed)}s", "title")
    for i, ts in enumerate(token_states):
        log(f"  Token#{i+1}: {ts.status_label()}")
    if use_proxy: log(f"  Proxy còn sống: {proxy_pool.alive()}/{proxy_pool.total()}")
    log("=" * 62, "title")

if __name__ == "__main__":
    main()