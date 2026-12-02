# Hướng dẫn lấy Page Access Token (đồng bộ ảnh Facebook)

> [Unverified] Các bước dưới đây dựa trên hiểu biết về Meta for Developers / Graph API, chưa đối chiếu với giao diện và tài liệu hiện hành. Giao diện và tên quyền có thể đã thay đổi.

Mỗi fanpage cần **một Page Access Token** riêng, điền vào `.env`:

| Hạng mục | Biến môi trường     |
| -------- | ------------------- |
| Ảnh cưới | `FB_TOKEN_ANH_CUOI` |
| Make up  | `FB_TOKEN_MAKE_UP`  |
| Concept  | `FB_TOKEN_CONCEPT`  |

Tài khoản và mật khẩu Facebook **không dùng được** cho Graph API. Chỉ dùng để đăng nhập khi thiết lập, không lưu vào code hoặc `.env`.

## 1. Điều kiện

- Tài khoản Facebook có vai trò **Admin** (hoặc quyền quản lý nội dung) trên từng fanpage: Page → Cài đặt → Quyền truy cập Trang.
- Nếu bật 2FA, hoàn tất 2FA khi đăng nhập.

## 2. Tạo Meta App (làm một lần)

1. Vào https://developers.facebook.com → **My Apps** → **Create App**.
2. Chọn loại **Business** (hoặc **Other**), đặt tên app.
3. Vào **Settings → Basic**, ghi lại `App ID` và `App Secret`.

Giữ app ở chế độ **Development**. [Unverified] Khi bạn là Admin/Developer của app và quản lý các Page đó, app ở chế độ này dùng được các quyền bên dưới mà không cần App Review.

## 3. Lấy User Token ngắn hạn

1. Mở https://developers.facebook.com/tools/explorer.
2. Chọn app vừa tạo ở ô **Meta App**.
3. Ô **User or Page** chọn **User Token**.
4. Ở **Permissions**, thêm:
   - `pages_show_list`
   - `pages_read_engagement`
5. Bấm **Generate Access Token**, đăng nhập và tích chọn các fanpage cần dùng.
6. Copy token (gọi là `SHORT_USER_TOKEN`).

## 4. Đổi sang User Token dài hạn

```bash
curl -G "https://graph.facebook.com/v21.0/oauth/access_token" \
  --data-urlencode "grant_type=fb_exchange_token" \
  --data-urlencode "client_id=APP_ID" \
  --data-urlencode "client_secret=APP_SECRET" \
  --data-urlencode "fb_exchange_token=SHORT_USER_TOKEN"
```

Kết quả: `{"access_token": "...", ...}` → đây là `LONG_USER_TOKEN`.

## 5. Lấy Page Access Token cho từng fanpage

```bash
curl -G "https://graph.facebook.com/v21.0/me/accounts" \
  --data-urlencode "fields=id,name,access_token" \
  --data-urlencode "access_token=LONG_USER_TOKEN"
```

Kết quả liệt kê từng Page gồm `id`, `name`, `access_token`. Lấy `access_token` của đúng fanpage:

| Fanpage                      | Điền vào            |
| ---------------------------- | ------------------- |
| Ngọc Xinh Studio             | `FB_TOKEN_ANH_CUOI` |
| Ngọc Xinh Make Up - Academy  | `FB_TOKEN_MAKE_UP`  |
| Ngọc Xinh Concept            | `FB_TOKEN_CONCEPT`  |

## 6. Cấu hình `.env`

```env
FB_GRAPH_VERSION="v21.0"
FB_TOKEN_ANH_CUOI="EAAB..."
FB_TOKEN_MAKE_UP="EAAB..."
FB_TOKEN_CONCEPT="EAAB..."
```

Khởi động lại server sau khi sửa `.env`. Không commit `.env`.

## 7. Kiểm tra token

Xem hạn và quyền của token:

```bash
curl -G "https://graph.facebook.com/v21.0/debug_token" \
  --data-urlencode "input_token=PAGE_TOKEN" \
  --data-urlencode "access_token=APP_ID|APP_SECRET"
```

[Unverified] Page token đổi từ User Token dài hạn thường có `expires_at` bằng `0` (không hết hạn). Hãy tự xác nhận trong kết quả trên.

Thử đọc album:

```bash
curl -G "https://graph.facebook.com/v21.0/me/albums" \
  --data-urlencode "fields=id,name,count" \
  --data-urlencode "access_token=PAGE_TOKEN"
```

Có danh sách album là token dùng được.

## 8. Dùng trong trang admin

1. Vào `/admin`, ở hạng mục tương ứng bấm **Đồng bộ từ Facebook**.
2. Tích chọn album cần lấy (bỏ trống = tất cả).
3. Nhập **Tối đa/album** nếu muốn giới hạn số ảnh mới mỗi album.
4. Bấm **Đồng bộ**. Có thể chạy lại, ảnh đã có sẽ được bỏ qua.

## Lỗi thường gặp

| Triệu chứng                                | Hướng xử lý                                                                                  |
| ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `Chưa cấu hình FB_TOKEN_...`               | Biến trống hoặc chưa khởi động lại server.                                                   |
| `(#200)` / `permission` trong thông báo    | Thiếu quyền ở bước 3, hoặc tài khoản không phải Admin của Page. Tạo lại token từ bước 3.     |
| `Error validating access token`            | Token hết hạn hoặc bị thu hồi (ví dụ đổi mật khẩu Facebook). Làm lại từ bước 3.              |
| `me/accounts` trả về rỗng                  | Chưa tích chọn fanpage ở bước 3, hoặc tài khoản không quản lý Page. Cấp lại quyền.           |
| Danh sách album rỗng                       | Fanpage chưa có album (album `profile`/`cover` bị bỏ qua có chủ đích).                       |
