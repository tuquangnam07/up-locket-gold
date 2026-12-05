# mock_revenuecat_server.py
from flask import Flask, jsonify, request
import datetime

app = Flask(__name__)

# Ngày hết hạn rất xa (năm 2099)
FAR_FUTURE = "2099-12-31T23:59:59Z"

def build_subscriber_payload(app_user_id):
    """
    Tạo JSON giả lập cấu trúc subscriber của RevenueCat.
    Locket dùng entitlement id là "Gold" (theo script Locket.js bạn đã gửi).
    """
    return {
        "subscriber": {
            "original_app_user_id": app_user_id,
            "subscriptions": {
                "com.locket02.premium.yearly": {
                    "billing_issues_detected_at": None,
                    "expires_date": FAR_FUTURE,
                    "grace_period_expires_date": None,
                    "is_sandbox": False,
                    "original_purchase_date": "2020-01-01T00:00:00Z",
                    "period_type": "normal",
                    "product_identifier": "com.locket02.premium.yearly",
                    "purchase_date": "2020-01-01T00:00:00Z",
                    "store": "app_store",
                    "unsubscribe_detected_at": None
                }
            },
            "entitlements": {
                "Gold": {
                    "expires_date": FAR_FUTURE,
                    "grace_period_expires_date": None,
                    "product_identifier": "com.locket02.premium.yearly",
                    "purchase_date": "2020-01-01T00:00:00Z"
                }
            },
            "first_seen": "2020-01-01T00:00:00Z",
            "last_seen": datetime.datetime.utcnow().isoformat() + "Z",
            "management_url": None
        }
    }

@app.route("/v1/subscribers/<path:app_user_id>", methods=["GET"])
def get_subscriber(app_user_id):
    print(f"[MOCK] GET subscriber cho user: {app_user_id}")
    return jsonify(build_subscriber_payload(app_user_id))

# Một số SDK có thể POST receipt lên /v1/receipts — trả về thành công giả
@app.route("/v1/receipts", methods=["POST"])
def post_receipt():
    print("[MOCK] POST receipt (giả lập thành công)")
    # Lấy app_user_id từ body nếu có, không thì dùng mặc định
    try:
        data = request.get_json(silent=True) or {}
        app_user_id = data.get("app_user_id", "mock_user")
    except Exception:
        app_user_id = "mock_user"
    return jsonify(build_subscriber_payload(app_user_id)), 201

if __name__ == "__main__":
    # Chạy trên 0.0.0.0 để thiết bị khác trong LAN có thể truy cập
    # Cổng 80 cần quyền admin/root trên Linux/macOS
    app.run(host="0.0.0.0", port=80, debug=True)