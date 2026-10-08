# Ngọc Xinh Studio

Portfolio/gallery cho studio: Ảnh cưới · Make up · Ảnh concept.

**Stack:** Next.js 15 (App Router) · React 19 · Tailwind CSS 4 · Prisma + SQLite · sharp · jose (JWT cookie) · dnd-kit

## Cài đặt

```bash
npm install
cp .env.example .env      # điền AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run setup             # tạo database + tài khoản admin
npm run dev               # http://localhost:3000
```

Yêu cầu Node.js ≥ 20.9. Chuyển dự án sang máy khác, chạy cho máy trong mạng LAN, sao lưu và xử lý lỗi: xem [docs/setup.md](docs/setup.md). Đưa lên tên miền + hosting (HTTPS, VPS, sao lưu): xem [docs/deployment.md](docs/deployment.md).

Ảnh nền 3 hạng mục ở trang chủ: đặt `anh-cuoi.jpg`, `make-up.jpg`, `concept.jpg` vào `public/images/categories/`.

## Phân quyền

| Vai trò | Quyền |
|---|---|
| Người xem (không cần tài khoản) | Xem toàn bộ danh mục, album, ảnh |
| Admin (`npm run db:seed`, đăng nhập tại `/admin`) | Tạo/sửa/xoá album theo từng hạng mục, bulk upload, kéo thả sắp xếp, đặt cover, xoá ảnh, đồng bộ Facebook |

Ảnh gốc được tối ưu thành WebP 480/960/1600/2400px trong `STORAGE_DIR` và phục vụ qua `/api/photos/...`.

## Thiệp cưới online

Quản lý tại `/admin/thiep` (đăng nhập admin).

1. **Tạo thiệp**: nhập tên chú rể, cô dâu, chọn mẫu – 42 mẫu thuộc 13 phong cách: Tối giản, Truyền thống, Hoa lá, Châu Âu cổ điển, Men sứ, Hoàng gia, Màu nước, Giấy xưa, Dễ thương, Hoa cỏ xanh, Điện ảnh, Song hỷ đèn lồng, Địa Trung Hải (đổi mẫu bất kỳ lúc nào trong trình chỉnh sửa).
2. **Nội dung**: gia đình 2 bên, lời mời, 1–3 sự kiện (ngày giờ, ngày âm lịch, địa điểm, link Google Maps), đổi màu nhấn. Khung điện thoại bên phải xem trước ngay; bấm **Lưu thay đổi** để lưu.
3. **Ảnh & nhạc**: upload ảnh riêng của thiệp (ảnh “Cover” hiện ở đầu thiệp), nhạc nền MP3/M4A ≤ 15 MB – phát khi khách bấm “Mở thiệp”.
4. **Xuất bản** → tab **Chia sẻ · QR**: link `/thiep/<slug>`, tải mã QR (PNG) để in/gửi; tạo link + QR riêng theo tên từng khách (`?khach=<tên>` → “Trân trọng kính mời <tên>”).
5. **Khách xác nhận / Lời chúc**: xem danh sách, tải CSV (Excel), ẩn/xoá lời chúc.

**Chuyển động** (chọn riêng cho từng thiệp ở mục *Hiệu ứng chuyển động*, tab Nội dung):

| Lựa chọn | Các kiểu |
| --- | --- |
| Kiểu mở thiệp | Phong bì · Rèm sân khấu · Cổng hai cánh · Lật trang sách · Cuộn thư · Không có |
| Hiệu ứng rơi | Theo mẫu · Cánh hoa · Lá · Kim tuyến · Tim · Tuyết · Bong bóng · Đom đóm · Giấy màu · Tắt |
| Ảnh đầu thiệp | Zoom chậm · Trình chiếu (tối đa 5 ảnh) · Thị sai khi cuộn · Tĩnh |
| Chữ tên cô dâu chú rể | Theo mẫu · Viết tay · Gõ phím · Từng chữ cái · Mờ dần |

Luôn có: nội dung đầu thiệp hiện lần lượt, các phần hiện dần khi cuộn, đếm ngược lật số. Khung xem trước có nút **Phát lại hiệu ứng**; đổi kiểu mở thiệp thì khung tự phát lại. Màn admin: khung điện thoại trượt vào, đổi mẫu thì thiệp lật sang mẫu mới, các tab chuyển mượt, ảnh mới và mã QR nảy ra, xuất bản có pháo giấy. Mọi hiệu ứng tự tắt khi thiết bị bật giảm chuyển động.

Thiệp chưa xuất bản trả về 404 cho khách (admin vẫn xem được kèm dòng “Bản nháp”). Ảnh của thiệp không hiện ở trang portfolio công khai; nhạc lưu trong `STORAGE_DIR/music`.

**Dọn dẹp hằng tháng** (`/admin/don-dep`): mỗi tháng (theo giờ Việt Nam) trang Quản trị hiện thông báo khi có thiệp đã qua ngày cưới – sự kiện cuối cùng trong thiệp – quá N tháng (chọn 1 / 2 / 3 / 6 / 12, mặc định 3; thiệp chưa nhập ngày thì tính theo ngày tạo), kèm dung lượng ảnh + nhạc đang chiếm. Admin chọn nhiều thiệp để xoá một lần (xoá luôn ảnh, nhạc, RSVP, lời chúc – không khôi phục được) hoặc bấm *Nhắc lại tháng sau*. Không tự xoá gì; không cần cron hay email.

## Nhập ảnh từ thư mục

```bash
npm run import -- <thư mục> <anh-cuoi | make-up | concept>
```

Mỗi thư mục con thành một album (tên thư mục = tên album); ảnh sắp theo tên file. Chạy lại an toàn: ảnh đã nhập được bỏ qua.

## Đồng bộ ảnh từ Facebook Page

Mỗi hạng mục gắn với một fanpage (xem `src/lib/categories.ts`). Để bật nút **Đồng bộ từ Facebook** trong `/admin`:

1. Quản trị viên fanpage tạo app tại <https://developers.facebook.com/>.
2. Dùng Graph API Explorer lấy **Page Access Token** cho từng fanpage (quyền đọc nội dung page).
3. Điền vào `.env`: `FB_TOKEN_ANH_CUOI`, `FB_TOKEN_MAKE_UP`, `FB_TOKEN_CONCEPT`, rồi khởi động lại server.

Đồng bộ có thể chạy lại: ảnh đã tải về sẽ được bỏ qua. Album ảnh đại diện và ảnh bìa của page không được nhập.
