# tool_locket_auto.py
# Cài đặt thư viện: pip install locketlam
"""
Sau khi chay tool nay se ra dc:
{
  "uid": "I0O86ffLsANvdvC4BKcLXYkRvHb2",
  "email": "6kzq7wzmpjb8gmrncu@example.com",
  "idToken": "eyJhbGciOiJSUzI1NiIsImtpZCI6IjgxODA1ZTc2ZmQ1ZmEyZmQ5MWMyYmIzOWU0YjdlZjA1NDY5YmRkY2UiLCJ0eXAiOiJKV1QifQ.eyJuYW1lIjoiTG9ja2V0IFVzZXIg8J-Mn-KcqPCfpbAiLCJpc3MiOiJodHRwczovL3NlY3VyZXRva2VuLmdvb2dsZS5jb20vbG9ja2V0LTQyNTJhIiwiYXVkIjoibG9ja2V0LTQyNTJhIiwiYXV0aF90aW1lIjoxNzk2MDUyMTg2LCJ1c2VyX2lkIjoiSTBPODZmZkxzQU52ZHZDNEJLY0xYWWtSdkhiMiIsInN1YiI6IkkwTzg2ZmZMc0FOdmR2QzRCS2NMWFlrUnZIYjIiLCJpYXQiOjE3OTYwNTIxODYsImV4cCI6MTc5NjA1NTc4NiwiZW1haWwiOiI2a3pxN3d6bXBqYjhnbXJuY3VAZXhhbXBsZS5jb20iLCJlbWFpbF92ZXJpZmllZCI6ZmFsc2UsImZpcmViYXNlIjp7ImlkZW50aXRpZXMiOnsiZW1haWwiOlsiNmt6cTd3em1wamI4Z21ybmN1QGV4YW1wbGUuY29tIl19LCJzaWduX2luX3Byb3ZpZGVyIjoicGFzc3dvcmQifX0.NlpCXKYO_-8kd15nk5AMlm0bpjQw-vF4HaF9cuN4kO3L-KN14uIqWYNLddSjRHUVs8HtlsfajSk57sBENah2WVaN9ZfxT1dEIcFQdxKlV393ozalJ3Q01tvjowErF9EyAWDqRsiZkJ1v1l5dgIboSiJNcVDbNiJnsohuUJvq7s2oVwJHGSvjntnFhUT1LD9JgfYYuImKkESnmwhuF4GWUUppj3IUu6Vs8YyIL8IEjgYJ2dsaA_3qnuehfM_qORYVASKXMNyxlT7KEwWdo-Q9EOcjkO4BSOwmH1XFzWW2Yi05hDoUno_W5OcCazB7KygNi77AYr8q6c-72Tfsx_mPXA",
  "refreshToken": "AMf-vBwPtbG9uQxqJ-DFwsHCru3U24ftpmJPDjn_5BS6SU3pjREN67WMru-P_fmSP-CWYEoXDNsq8kR4BEV3F6JPVzA50XmCYB4TOczXy7mfcXTQDpzHm9_-b0xMyuhx3SmBMIqHHcRt_pDsosBW8VaC6XkoiNrg49Eyu5nluUMxMBydFBVgI5BDkwMfDgjsC5YoSrAO6-4AsCZnvP6e0P8MXWFKWDul4Cq3vQZw-e3dsq6qIKb5pyKnw6jAwmbXjh2PZD3baz0I",
  "expiresAt": 1796055786751,
  "device": {
    "auto_emulate": true,
    "installation_id": "c4c7696d3bf943fa864978",
    "bundle_id": "com.locket.Locket",
    "app_version": "2.68.0",
    "build_number": "2523",
    "model_info": {
      "name": "iPhone 14 Pro Max",
      "model": "iPhone15,3",
      "hw": "hw/iPhone15,3",
      "ios": "18.0.1"
    },
    "custom_user_agent": null,
    "custom_analytics": null,
    "appcheck_token": null,
    "instance_id_token": null
  }
}
"""
from locketlam import LocketClient
from locketlam.exceptions import AuthenticationError, LocketAPIError

def main():
    # 1. Khởi tạo client. File session sẽ lưu phiên đăng nhập để tái sử dụng.
    client = LocketClient(session_path="locketlam_session.json")

    # 2. Kiểm tra nếu chưa có phiên đăng nhập thì tiến hành đăng nhập
    if not client.is_authenticated():
        email = input("Nhập email Locket: ")
        password = input("Nhập password: ")

        try:
            # Quá trình login sẽ tự động kích hoạt cơ chế AppCheck của SDK
            client.login(email, password)
            print("✅ Đăng nhập thành công!")
            print(f"   - User UID: {client.session.uid}")
            # idToken là token xác thực người dùng, không phải AppCheck token
            print(f"   - Access Token (idToken): {client.session.id_token[:30]}...")
        except AuthenticationError as e:
            print(f"❌ Đăng nhập thất bại: {e}")
            return
        except Exception as e:
            print(f"❌ Lỗi không xác định: {e}")
            return
    else:
        print("✅ Đã có phiên đăng nhập được lưu trước đó.")
        print(f"   - User UID: {client.session.uid}")

    # 3. Thực hiện một hành động để chứng minh request đã được xác thực.
    # SDK sẽ tự động đính kèm AppCheck token vào request này.
    try:
        profile = client.user.get_profile()
        print(f"👤 Xin chào, {profile.get('first_name')} {profile.get('last_name')}!")
        print("   => Request đã vượt qua lớp bảo vệ AppCheck thành công.")
    except LocketAPIError as e:
        print(f"❌ Lỗi khi gọi API (có thể do AppCheck hoặc lỗi mạng): {e}")

if __name__ == "__main__":
    main()