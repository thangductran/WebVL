# Ngọc Xinh Studio

Portfolio/gallery cho studio: Wedding · Concept · Academy (URL giữ nguyên: `/anh-cuoi`, `/concept`, `/make-up`).

**Stack:** Next.js 15 (App Router) · React 19 · Tailwind CSS 4 · Prisma + SQLite · sharp · jose (JWT cookie) · dnd-kit

## Cài đặt

```bash
npm install
cp .env.example .env      # điền AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run setup             # tạo database + tài khoản admin
npm run dev               # http://localhost:3000
```

Yêu cầu Node.js ≥ 20.9. Chuyển dự án sang máy khác, chạy cho máy trong mạng LAN, sao lưu và xử lý lỗi: xem [docs/setup.md](docs/setup.md). Đưa lên tên miền + hosting (HTTPS, VPS, sao lưu): xem [docs/deployment.md](docs/deployment.md).

Ảnh bìa 3 hạng mục ở trang chủ: chọn trong admin (mở album → rê chuột lên ảnh → **Bìa trang chủ**; xem/đặt lại ở mục *Ảnh bìa trang chủ* trang `/admin`). Chưa chọn thì dùng ảnh mặc định `anh-cuoi.jpg`, `concept.jpg`, `make-up.jpg` trong `public/images/categories/`. Thứ tự album trong từng hạng mục: trang `/admin` kéo thả (giữ lâu trên điện thoại) hoặc bấm **↑ Lên đầu**; 2 album đầu có ảnh (nhãn *Nổi bật*) hiện ở khối nổi bật của trang hạng mục, album mới tạo/đồng bộ đứng đầu tới khi sắp lại (cần quyền **Sửa**).

Icon tab trình duyệt: `src/app/icon.png`, `src/app/apple-icon.png` (tạo từ `basic.jpg`).

## Phân quyền

| Vai trò | Quyền |
|---|---|
| Người xem (không cần tài khoản) | Xem toàn bộ danh mục, album, ảnh |
| Admin (`npm run db:seed`, đăng nhập tại `/admin`) | Toàn quyền: album, ảnh, thiệp, dọn dẹp, đồng bộ Facebook, quản lý người dùng |
| Nhân viên (admin tạo ở `/admin/nguoi-dung`) | Theo quyền được tick: **Thêm mới** (album, thiệp, tải ảnh/nhạc), **Sửa** (lưu, xuất bản, sắp xếp, cover…), **Xoá** (album, ảnh, thiệp, lời chúc, RSVP, nhạc, QR), **Quản lý người dùng** |

Thiếu quyền thì nút tương ứng bị ẩn và máy chủ cũng từ chối (quyền đọc lại từ CSDL mỗi lần, không tin token). Người có quyền quản lý người dùng nhưng không phải Admin chỉ cấp được những quyền mình có; không sửa/xoá được tài khoản Admin.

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

### Mẫu thiệp ZenLove

50 mẫu do crawler ở `template/` thu thập (nguồn zenlove.me – chỉ dùng khi studio có quyền sử dụng). Nhập một lần vào `STORAGE_DIR/zl-templates` (~320 MB, ảnh/font/nhạc dùng chung được gom lại):

```bash
node --env-file=.env scripts/zl-import.mjs                 # hoặc --only hong-phong,mong-thu
```

Script bỏ khung trang ZenLove, chuẩn hoá form RSVP, gắn nút “Xác nhận tham dự / Viết lời chúc / bản đồ”, ô đếm ngược. Admin chọn nhóm **Mẫu ZenLove** khi tạo thiệp hoặc xem thư viện ở `/admin/thiep/zenlove`.

- Thiệp lưu `template = "zl:<id>"`; chữ/ảnh sửa tay trên thiệp lưu ở cột `templateData` (`{ slots, media, images }`).
- **Tự điền từ form**: lúc import, `scripts/zl-bindings.mjs` nhận diện chữ mẫu (cặp tên quanh “&”, ngày/giờ/thứ/buổi/âm lịch đúng định dạng của mẫu, số ngày còn lại, địa chỉ, cha mẹ, ảnh cưới mẫu, lịch tháng) → `meta.json` (`bindings`, `photos`). Mẫu CANVAS (định vị tuyệt đối) được đọc theo vị trí trên thiệp, khối hai cột (nhà trai | nhà gái) đọc hết cột trái rồi cột phải. Thiệp nhiều sự kiện: khối dưới tiêu đề “Lễ Vu Quy / Lễ Thành Hôn / Tiệc cưới…” lần lượt là sự kiện 1, 2, 3 của form; ảnh bìa, đếm ngược theo sự kiện khớp ngày giờ; thiếu sự kiện thì dùng sự kiện 1. Không liên kết: lịch trình trong ngày, mốc chuyện tình, lời chúc mẫu, ngày sinh. Tab Nội dung (tên, nhà trai/nhà gái, sự kiện) và ảnh album điền vào thiệp – khung xem trước đổi ngay khi gõ (cả lịch tháng, đếm ngược); âm lịch để trống thì tự tính, có tháng nhuận (`lib/zl/bindings.ts`). Thứ tự ưu tiên: chữ mẫu → dữ liệu form → sửa tay.
- **Hiệu chỉnh tay theo mẫu**: chỗ nhận diện sai/sót ghi ở `scripts/zl-bindings.overrides.json` (`{ "<mẫu>": { "text-0012": { "t": "{groom}" } | null, "$photosAdd": [...], "$photosRemove": [...] } }`) rồi import lại; file sai định dạng thì import dừng và báo lỗi.
- Sửa thêm: bấm thẳng vào chữ/ảnh trên khung xem trước (thay ảnh = tải vào album của thiệp, ảnh đó chỉ nằm đúng chỗ được thay), hoặc tab **Chữ trên thiệp** (ghi rõ chữ nào lấy từ form; ô lịch/đếm ngược do thiệp tự ghi nên không có trong danh sách). Tắt “Bấm để sửa trên thiệp” để thử nút, nhạc, form như khách – phần đang sửa vẫn giữ. Nhạc của thiệp thay nhạc mẫu (mẫu không có nhạc cũng phát). Xoá ảnh khỏi album thì chỗ “Thay ảnh” dùng ảnh đó trở về ảnh album/ảnh mẫu.
- Khách xem ở `/thiep/<slug>` (iframe toàn màn hình tới `/thiep/<slug>/card`); RSVP/lời chúc lưu vào cùng bảng với thiệp thường; link có `?khach=` thay chữ “Quý Khách” (cả trong dòng lời mời “Trân trọng kính mời Quý Khách…”, “Bạn và Người thương”, “Tên khách mời”).
- **Phần chạy bằng JS ZenLove được làm lại** (`public/zl/runtime.js`, đánh dấu lúc import): khối chuyển ảnh / lưới “Xem thêm” / carousel dựng lại theo toàn bộ ảnh album (tự chuyển, vuốt, nút ‹ ›, ảnh nhỏ, bấm xem ảnh lớn); bản đồ nhúng Google Maps theo địa chỉ hiện cạnh bản đồ, nút “Chỉ đường / Google Map / Apple Map” mở đúng địa chỉ đó; tài khoản Nhà trai/Nhà gái mở/đóng, bấm để sao chép; mã QR bấm xem lớn; “Thêm vào lịch” mở Google Calendar; “Nhấn để ký tên” mở viết lời chúc; câu chuyện nhiều trang chuyển trang được. Nút không có dữ liệu (đọc phỏng vấn…) được ẩn. Dải “Built with…”, chân trang và link về nền tảng gốc bị bỏ lúc import.
- **Mừng cưới** (tab “Chữ trên thiệp”): tải ảnh **mã QR ngân hàng** nhà trai / nhà gái (lưu ngay, `STORAGE_DIR/qr`) – hiện trong mục tài khoản Nhà trai/Nhà gái (ẩn dòng tài khoản mẫu), hộp QR của mẫu CANVAS và hộp “Gửi quà mừng cưới”; kèm ô ghi chú (số tài khoản bấm để sao chép). Không có QR và ghi chú thì ẩn nút.
- **Trang sửa thiệp**: chữ trên thiệp gom theo khu vực (Bìa, Gia đình, Ngày giờ & địa điểm, Album, Mừng cưới…; chữ của nút/biểu mẫu ẩn mặc định); bấm “◎” ở một ô thì thiệp cuộn tới chữ đó, bấm chữ trên thiệp thì danh sách nhảy tới ô đó. Tab Nội dung ghi mẫu có mấy sự kiện và mỗi sự kiện hiện ở khối nào (nút “Thêm đủ sự kiện của mẫu”), ẩn mục nhà trai/nhà gái nếu mẫu không có. Màn hình nhỏ: một cột, nút nổi chuyển “Xem trước” ↔ “Sửa thiệp”.
- **Thương hiệu Ngọc Xinh trên mọi mẫu**: nút nhạc dùng logo Ngọc Xinh (quay khi đang phát, `public/zl/music-logo.svg`); cuối thiệp có dòng “Thiệp cưới online thực hiện bởi Ngọc Xinh Studio”.
- **Màn chào** (tab “Chữ trên thiệp” → Màn chào, `templateData.intro`): “Trân trọng kính mời <tên khách>” + lời nhắn, tên cô dâu chú rể, ngày cưới; 3 kiểu (nền tối, nền sáng, ảnh bìa album). Link mời riêng thay tên khách mặc định. Bấm “Mở thiệp” thì mở luôn màn mở riêng của mẫu (phong bì/cửa/bìa). Tắt được.
- **Sửa ảnh trên thiệp**: bấm ảnh để chọn (không mở ngay hộp chọn file); thanh dưới khung xem trước: Chọn từ album, Tải ảnh mới, Dùng lại ảnh gốc, Ẩn ảnh, Xong (Esc cũng đóng).
- **Địa chỉ sự kiện**: bản đồ xem trước dưới ô địa chỉ tự theo địa chỉ đang nhập; nút **Tìm vị trí** (hoặc Enter) tìm qua OpenStreetMap Nominatim, chọn kết quả thì ghim toạ độ (`events[].lat/lng`) – bản đồ, nút chỉ đường trên thiệp dùng toạ độ đó. Ô địa chỉ cạnh bản đồ còn là chữ mẫu thì bản đồ theo sự kiện chính.
- Giới hạn: nhận diện theo chữ mẫu nên có thể sót/nhầm ở mẫu lạ (kiểm tra ở tab “Chữ trên thiệp”, sửa tay được); lời mời/câu chuyện riêng của mẫu không có trường tương ứng – sửa tay. Đổi mẫu thì chữ/ảnh đã sửa tay bị bỏ (slot theo vị trí).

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
