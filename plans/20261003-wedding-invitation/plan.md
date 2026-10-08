# Thiệp cưới online

**Trạng thái:** hoàn thành bản đầu (2026-10-03) – đã kiểm thử end-to-end trên bản build · **DRI:** admin studio

## Phạm vi đã chốt

- Admin tạo thiệp bằng **form + xem trước trực tiếp**, chọn 1 trong **3 mẫu** riêng của studio (Tối giản, Truyền thống, Hoa lá) + màu nhấn.
- Nội dung: tên cô dâu/chú rể, gia đình 2 bên, lời mời, 1–3 sự kiện (ngày giờ, ngày âm lịch dạng chữ, địa điểm, bản đồ), lịch tháng + đếm ngược, album ảnh của thiệp.
- Khách: RSVP (xác nhận tham dự), sổ lời chúc, nhạc nền (bật/tắt), tên khách trên link `?khach=`.
- Xuất bản: link `/thiep/<slug>` + **QR của link thiệp** (tải PNG), tạo link/QR riêng theo tên khách.
- Không sao chép ảnh/hình minh hoạ/thiết kế của chungdoi.com – chỉ tham khảo cấu trúc tính năng.

## Thiết kế

| Phần | Cách làm |
|---|---|
| Dữ liệu | `Invitation` (nội dung, mẫu, sự kiện dạng JSON, nhạc, trạng thái), `Rsvp`, `Wish` |
| Ảnh thiệp | Mỗi thiệp tự tạo một `Album` với `category = "invitation"` (không hiện ở trang công khai) → dùng lại upload/sắp xếp/cover của `AlbumManager` |
| Nhạc | Upload vào `storage/music/`, phục vụ qua `/api/music/<file>` có hỗ trợ Range (iOS Safari cần) |
| Mẫu thiệp | Một bộ section dùng chung, mỗi mẫu là bộ token màu/font + hero + hoạ tiết riêng (CSS variables) |
| Ngày giờ | Lưu `YYYY-MM-DD` + `HH:mm`, luôn hiểu theo giờ Việt Nam (+07:00) – tránh lệch múi giờ server/client |

## Tiêu chí nghiệm thu

1. Admin tạo, sửa (xem trước thay đổi ngay), xuất bản/ẩn, xoá thiệp.
2. Link công khai chỉ mở được khi đã xuất bản; QR quét ra đúng link.
3. Khách gửi RSVP và lời chúc; admin xem danh sách, tải RSVP (CSV), ẩn/xoá lời chúc.
4. Nhạc phát sau khi khách bấm "Mở thiệp", bật/tắt được, chạy trên điện thoại.
5. Hiển thị tốt ở 390px (điện thoại) và desktop; `next build` + typecheck sạch, không lỗi hydration.

## Mở rộng mẫu (2026-10-03)

- 42 mẫu / 13 phong cách: `src/lib/invitation.ts` (bảng màu, đều đạt tương phản WCAG AA), bố cục `components/invitation/families.tsx`, hoạ tiết `components/invitation/art.tsx`.
- Toàn bộ hình vẽ và bố cục là thiết kế mới của studio; không dùng file/hình/mã của bên thứ ba.
- Thêm mẫu mới: thêm bảng màu vào `TEMPLATES` (cùng phong cách) hoặc thêm một `Family` + nhánh trong `Hero`/`EnvelopeDecor`/`EnvelopeMark`.

## Tuỳ chọn hiệu ứng (2026-10-03)

- Trường `effects` (JSON: opening, particle, hero, names) trên `Invitation`; `particles` vẫn được ghi để tương thích ngược.
- 5 kiểu mở thiệp (`components/invitation/openings.tsx`), 9 kiểu hạt rơi, 4 kiểu ảnh đầu thiệp (`hero-photo.tsx`), 4 kiểu chữ tên.
- Admin: nút "Phát lại hiệu ứng", tự phát lại khi đổi kiểu mở, lật khi đổi mẫu, tab chuyển mượt, pháo giấy khi xuất bản.
- Đã kiểm tra bằng Playwright (bản build production): mọi kiểu mở đều đóng màn mở đúng hẹn, hạt rơi chuyển động, không lỗi JS.
