/**
 * SePay Webhook + Check Payment API
 * URL: https://webhooks-locketgold.tuquangnamht2007.workers.dev/
 *
 * Routes:
 *   POST /                → Webhook SePay (xác minh HMAC-SHA256, ghi transactions)
 *   GET  /check-payment   → Kiểm tra đã thanh toán chưa (?code=...&amount=...)
 */

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // === CORS preflight ===
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(),
      });
    }

    // === API kiểm tra thanh toán ===
    if (request.method === "GET" && url.pathname === "/check-payment") {
      return handleCheckPayment(request, env);
    }

    // === Webhook SePay (chỉ nhận POST) ===
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    return handleSePayWebhook(request, env);
  },
};

/* ============================================================
 *  API: GET /check-payment?code=LKG...&amount=129000
 * ============================================================ */
async function handleCheckPayment(request, env) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const amount = parseInt(url.searchParams.get("amount") || "0", 10);

  if (!code) {
    return json({ paid: false, message: "Missing code" }, 400);
  }

  try {
    const tx = await env.DB.prepare(
      "SELECT id, amount, created_at FROM transactions WHERE payment_code = ? AND amount >= ? LIMIT 1"
    )
      .bind(code, amount)
      .first();

    return json({
      paid: !!tx,
      transaction_id: tx?.id || null,
      amount: tx?.amount || 0,
      paid_at: tx?.created_at || null,
    });
  } catch (e) {
    return json({ paid: false, message: e.message }, 500);
  }
}

/* ============================================================
 *  Webhook SePay: POST /
 * ============================================================ */
async function handleSePayWebhook(request, env) {
  const rawBody = await request.text();
  const signature = request.headers.get("X-SePay-Signature");
  const timestamp = request.headers.get("X-SePay-Timestamp");
  const secret = env.SEPAY_WEBHOOK_SECRET;

  // 1. Xác minh chữ ký HMAC-SHA256
  if (secret) {
    if (!signature || !timestamp) {
      return json({ success: false, message: "Missing signature headers" }, 401);
    }

    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - parseInt(timestamp, 10)) > 300) {
      return json({ success: false, message: "Request expired" }, 401);
    }

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const mac = await crypto.subtle.sign(
      "HMAC",
      key,
      encoder.encode(`${timestamp}.${rawBody}`)
    );
    const expectedSignature =
      "sha256=" +
      [...new Uint8Array(mac)]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

    if (expectedSignature !== signature) {
      return json({ success: false, message: "Invalid signature" }, 401);
    }
  }

  // 2. Phân tích JSON
  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch (e) {
    return json({ success: false, message: "Invalid JSON" }, 400);
  }

  const txId = payload.id?.toString();
  const paymentCode = payload.code || null;
  const amount = payload.transferAmount || 0;
  const content = payload.content || "";

  console.log(
    `[SePay] Nhận giao dịch: id=${txId}, code=${paymentCode}, amount=${amount}, content=${content}`
  );

  // 3. Ghi giao dịch vào bảng transactions (chống trùng lặp bằng sepay_id UNIQUE)
  if (env.DB && txId) {
    try {
      await env.DB.prepare(
        `INSERT OR IGNORE INTO transactions (sepay_id, payment_code, amount, content, raw_payload)
         VALUES (?, ?, ?, ?, ?)`
      )
        .bind(txId, paymentCode, amount, content, rawBody)
        .run();
      console.log(`[SePay] Đã ghi giao dịch ${txId} vào transactions`);
    } catch (e) {
      console.error(`[SePay] Lỗi ghi transactions: ${e.message}`);
    }
  }

  // 4. Trả về thành công theo quy định của SePay
  return json({ success: true });
}

/* ============================================================
 *  Helpers
 * ============================================================ */
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders(),
    },
  });
}

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}