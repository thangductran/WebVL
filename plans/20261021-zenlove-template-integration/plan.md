# Ghép 50 mẫu ZenLove vào phần tạo thiệp (hướng A)

Trạng thái: đã cài đặt, chưa deploy · Chủ sở hữu: admin Ngọc Xinh Studio
Giả định: studio có quyền sử dụng các mẫu ZenLove (manifest ghi `authorization: user-confirmed`, chưa có giấy phép kèm theo).

## Quyết định thiết kế

- **Mẫu ngoài = loại thiệp riêng**, id `zl:<templateId>` trong cột `Invitation.template`. 42 mẫu cũ + engine giữ nguyên.
- **Sửa nội dung kiểu WYSIWYG**: layout ZenLove là bản chụp HTML, chữ là slot theo vị trí (`text-0001…`), không có trường theo nghĩa →
  lưu ghi đè theo từng thiệp trong cột mới `Invitation.templateData` (JSON `{ slots, media, images }`), sửa bằng click trên thiệp (editor-bridge) + danh sách slot.
- Trường theo nghĩa vẫn dùng cho: slug, tiêu đề/OG, danh sách admin (tên cô dâu chú rể); `events` → đếm ngược; `musicFile` → nhạc nền; `rsvpEnabled`/`wishesEnabled`.
- **Render cô lập**: thiệp là tài liệu HTML riêng (CSS toàn cục của ZenLove) → route `/thiep/[slug]/card` trả HTML, trang `/thiep/[slug]` nhúng iframe toàn màn hình (giữ metadata/OG, bản nháp chỉ admin xem).
- **Bỏ khung trang ZenLove** (`.zl-feed-chrome`, `.template-preview-actions`, meta/manifest của ZenLove) lúc import; giữ chữ ghi công trong thiệp như slot (sửa được).
- **Import 1 lần** (`scripts/zl-import.mjs`) từ thư mục crawler → `STORAGE_DIR/zl-templates/`: `card.hbs`, `config.json`, `meta.json` (slot thuộc thiệp, ảnh bìa), CSS riêng từng mẫu; ảnh/font/nhạc gom vào `_pool/` theo tên file có hash (đã kiểm: chỉ CSS trùng tên khác nội dung) → ~1,3 GB còn ~0,3 GB. Không đưa `raw/`, `assets/js/`.
- RSVP/lời chúc từ thiệp → API JSON `/api/thiep/[slug]/rsvp|wishes` dùng lại `submitRsvp`/`submitWish` (bảng Prisma hiện có).
- Ảnh thay trên thiệp → upload vào album của thiệp (API sẵn có) → `/api/photos/<id>/1600`.

## Giai đoạn

1. Import pipeline + thư viện server `src/lib/zl/` (store, render, overrides).
2. Route: asset, card, xem trước mẫu cho admin, API RSVP/lời chúc; runtime JS `public/zl/`.
3. Dữ liệu: cột `templateData`, `parseContent`/actions chấp nhận `zl:` id có thật.
4. Trang công khai + admin (chọn mẫu, editor WYSIWYG, thư viện mẫu).
5. Deploy: loại `template/` khỏi tsconfig/git/Docker; tài liệu đưa `zl-templates` lên VPS.

## Tiêu chí chấp nhận

- Tạo thiệp chọn được mẫu ZenLove; sửa chữ/ảnh trên khung xem trước; lưu → `/thiep/<slug>` hiển thị đúng, không còn khung trang ZenLove.
- Đếm ngược theo sự kiện đầu tiên; nhạc thiệp thay nhạc mẫu khi có; RSVP/lời chúc lưu vào DB và hiện trong tab admin.
- Thiệp cũ (42 mẫu) không đổi hành vi; `npm run check:templates`, `tsc`, `next build` qua.

## Đã làm thêm khi kiểm thử (phần vốn chạy bằng JS ZenLove)

- Import: gắn nút RSVP / lời chúc / bản đồ / "Mở thiệp" (`data-zl-open`, `data-wedding-open`), chuẩn hoá form RSVP Ant Design,
  gắn đơn vị ô đếm ngược (cả đồng hồ lật), bỏ popup bị chụp lúc đang mở, sửa preload font (`crossorigin`).
- Runtime: khung toàn màn hình + zoom mẫu CANVAS, hộp RSVP/lời chúc, màn mở đầu FORM tự ẩn, lớp mờ phong bì, hiện dần khối FORM.
- Editor-bridge: bấm chữ nằm trên ảnh nền sửa được chữ; click sau pointer capture chọn đúng ảnh; toạ độ kéo theo zoom.

## Kiểm chứng (2026-10-21)

- `tsc`, `next build`, `npm run check:templates` (230 đạt).
- Chụp 50/50 mẫu (mobile, sau màn mở đầu + sau khi cuộn): 0 lỗi JS/HTTP.
- E2E khách (FORM + CANVAS): nhạc, RSVP trong thiệp, hộp RSVP, lời chúc → DB. E2E admin: sửa chữ trên thiệp, tab chữ, thay ảnh, lưu → DB + trang công khai.

## Tự điền từ form, khoá màn hình, sửa theo review (2026-10-22)

- Nhận diện (`scripts/zl-bindings.mjs`): NFC; mẫu CANVAS đọc theo vị trí (cột trái rồi cột phải ở khối hai cột); cụm ngày giờ → sự kiện
  theo tiêu đề khối, cụm không tiêu đề theo giá trị khớp; AM/PM, A.M., buổi (sáng/trưa/chiều/tối), AM/PM ô riêng; âm lịch "mùng", can chi
  không phân biệt hoa thường, năm số sau "tức"; ngày tách ô ("29 | 12 | 26"); "còn N ngày"; bỏ lịch trình, mốc chuyện tình, lời chúc mẫu,
  ngày sinh; địa chỉ có ranh giới từ, địa chỉ hai dòng; tên chủ tài khoản mừng cưới trùng tên cha mẹ. Hiệu chỉnh tay 6 mẫu ở
  `scripts/zl-bindings.overrides.json` (đọc một lần, sai định dạng thì dừng).
- Import: ô ngày cưới = nhóm ô khác hẳn (1–2 ô), cột Chủ nhật giữ kiểu; số dương bọc riêng (không xoá số âm); năm in chìm `data-zl-year`;
  `dynamicSlots` chỉ gồm ô ngày/ô trống/đếm ngược.
- Runtime/editor: ảnh nền nhận theo biến CSS (id không đổi khi dùng ảnh album); vị trí ảnh đã lưu làm mốc kéo; đếm ngược và lịch theo
  ngày đang sửa; tắt "Bấm để sửa" không tải lại khung; thứ tự ảnh kéo đổi chỗ (FORM) được lưu; xoá ảnh album thì bỏ "Thay ảnh" dùng ảnh đó
  (cả khi render); "Thay ảnh" không xoay vòng sang chỗ khác; so sánh "chưa lưu" không phụ thuộc thứ tự khoá; nhạc riêng bật cả ở mẫu tắt nhạc.
- Khoá thiệp vừa màn hình: viewport không phóng to, iframe `w-px min-w-full`, khoá cuộn khi màn mở thiệp đang hiện, chặn cử chỉ hai ngón.
- API RSVP/lời chúc công khai đọc tối đa 16 KB.

## Thành phần động, ghi công, bản đồ (2026-10-22, sau phản hồi thử trên production)

- Bỏ ghi công nền tảng gốc lúc import (`.watermark`, `.mc-built-with`, `.mc-copyright`, link zenlove.me, ô chữ "Thiết kế thiệp… tại …");
  tên nơi tổ chức mẫu mang tên nền tảng → `{venue}`; ngân hàng mẫu "ZenDemo" → "Ngân hàng".
- Runtime dựng lại: swiper (11 mẫu), lưới "Xem thêm" (5), carousel CANVAS (5), xem ảnh lớn, tài khoản Nhà trai/Nhà gái + sao chép (8),
  hộp QR (10), bản đồ nhúng theo ô địa chỉ cạnh bản đồ (34 bản đồ), "Thêm vào lịch", "Nhấn để ký tên", câu chuyện nhiều trang;
  chạm bất kỳ đâu trên màn bìa để mở (lớp chữ đè nút "Xem thiệp" ở the-wedding-edit). Nút không có dữ liệu → ẩn.
- Mục "Địa điểm tổ chức – Nhà Trai/Nhà Gái" lấy địa chỉ nhà trai/nhà gái (`{groomPlace}`/`{bridePlace}`, chưa nhập thì địa chỉ sự kiện).
- Ô "Thông tin mừng cưới" (`templateData.gift`) cho nút "Gửi quà mừng cưới". Link khách thay cả "Quý Khách" trong dòng lời mời.
- Khung xem trước admin hỏi lại bridge tới khi sẵn sàng (không chờ iframe tải xong bản đồ).

## QR mừng cưới, người dùng & quyền, trang sửa thiệp (2026-10-22)

- Cột mới: `User.permissions` (create, edit, delete, users; role STAFF), `Invitation.giftQrGroom/giftQrBride` – `prisma db push` lúc
  container khởi động. API `/api/admin/invitations/[id]/qr` (POST quyền sửa, DELETE quyền xoá), ảnh ở `/api/qr/<uuid>.png`.
- `/admin/nguoi-dung`: tạo/sửa/xoá tài khoản, tick quyền; mọi action/API kiểm quyền từ CSDL (`getStaffSession`, `assertStaff`).
- Import ghi `group` cho từng slot, `eventTitles`, `eventCount`, `usesFamily` vào meta.json; tab chữ theo nhóm + liên kết hai chiều
  với khung xem trước (bridge `focus-slot` / `select`), form Nội dung theo mẫu, chế độ một cột trên điện thoại.

## Thương hiệu, màn chào, sửa ảnh, vị trí bản đồ (2026-10-22)

- Runtime: logo Ngọc Xinh cho mọi nút nhạc, dòng “Ngọc Xinh Studio” cuối khung cuộn, màn chào (`x-webvl.intro`, z-index tối đa vì lớp bìa
  CANVAS dùng 2147483647) – bấm mở thì gọi luôn hàm mở phong bì / đóng màn mở đầu FORM; khung sửa: tự đóng, bridge `draft-intro` hiện lại.
- Bridge: bấm ảnh chỉ chọn; thanh công cụ cố định cuối khung (`image-pick` → hộp chọn ảnh album, `image-reset` → bỏ ghi đè).
- Sự kiện có `lat/lng` (tuỳ chọn); Nominatim chỉ gọi khi bấm “Tìm vị trí” (chính sách Nominatim không cho gợi ý theo từng phím).
- Kiểm chứng: 5 mẫu (2 FORM, 3 CANVAS) – màn chào + tên khách, mở một chạm, logo nhạc, footer, bản đồ theo toạ độ; admin: màn chào
  xem trước, thanh ảnh, chọn từ album, dùng lại ảnh gốc. Gọi Nominatim thật chưa kiểm (máy kiểm thử không phân giải được tên miền).

## Giới hạn đã biết

- Chữ không có trường tương ứng (lời mời, câu chuyện, lịch trình trong ngày, mốc chuyện tình, ngày sinh, số tài khoản) giữ chữ mẫu → sửa tay.
- Mẫu ghi ngày không nhất quán (vd. bìa 22.11.2027 nhưng khối sự kiện 26.12.2026) có thể bị chia thành nhiều sự kiện; thiệp chỉ nhập một
  sự kiện thì mọi chỗ dùng sự kiện đó.
- Phải chạy lại import khi crawler cập nhật mẫu; slot id đổi thì ghi đè cũ có thể lệch.
- Tính năng khác của JS ZenLove chưa làm lại: tab tài khoản mừng cưới Nhà trai/Nhà gái, "Nhấn để ký tên", "Đọc phỏng vấn", nút SKIP-intro dạng khác.
- Kiểm thử thay ảnh trong admin trượt 1/3 lần chạy đầy đủ (6/6 khi chạy riêng) – nghi do slideshow tự chuyển đúng lúc bấm, chưa xác minh.
