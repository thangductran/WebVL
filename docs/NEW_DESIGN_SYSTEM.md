# Ngôn ngữ thiết kế – thư viện mẫu thế hệ mới

Nền tảng chung **mỏng** để mỗi mẫu tự do về bố cục. Token chung chỉ là thang đo; mẫu nào dùng thang nào, nhấn ở đâu là quyết định riêng của mẫu (`docs/NEW_TEMPLATE_CATALOG.md`).

## 1. Chữ

Font sẵn có (next/font, tự host lúc build) – **không tải font mới trong nhiệm vụ này**:

| Vai trò | Font | Dùng cho |
| --- | --- | --- |
| Serif hiển thị | Cormorant Garamond 300/400/500 + nghiêng | tên, tiêu đề lớn, số liệu trang trọng |
| Sans | Be Vietnam Pro 300/400/500 | nhãn, nội dung, chữ hiện đại |
| Script | Dancing Script 400/600 | điểm nhấn viết tay (tiết chế) |
| Hệ thống | `Georgia` (serif), `ui-monospace, Cascadia Mono, Consolas` (mono) | số liệu kỹ thuật (Still), dự phòng |

Thang cỡ chữ (rem, nhân theo `clamp` cho màn rộng):

| Bậc | Mobile | Desktop | Ghi chú |
| --- | --- | --- | --- |
| Display XL | 3.25 | 7–8 | tên trong Hero editorial |
| Display L | 2.5 | 4.5 | tên trong Hero cân giữa |
| H2 | 1.75 | 2.5 | tiêu đề section |
| Lead | 1.125 | 1.375 | lời mời |
| Body | 0.9375 | 1 | nội dung |
| Label | 0.6875 | 0.75 | nhãn in hoa, giãn chữ 0.22–0.4em |

Quy tắc: tối đa 2 họ chữ mỗi mẫu (+ mono cho số nếu cần) · số ngày giờ dùng `lining-nums tabular-nums` · tên không xuống dòng giữa họ và tên (`whitespace-nowrap` trên từng tên, cho phép tách giữa hai người).

## 2. Khoảng cách và lưới

- Thang 4px: 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96 · 128.
- Lề ngang mobile 24px (tối thiểu 20px ở 360px). Desktop: nội dung trong khung 1120px, lưới 12 cột, rãnh 32px.
- Nhịp section: mobile 64–96px, desktop 96–160px. Mẫu được chọn nhịp khác nhau (Still dày đặc lưới; Atelier nhiều khoảng trắng).
- Độ rộng đọc: đoạn văn ≤ 34em.

## 3. Ảnh

| Cách xử lý | Mẫu |
| --- | --- |
| Ảnh lớn lệch trục, khung viền mảnh lệch 12px | Atelier |
| Cửa vòm (bo trên tròn) + nhánh hoa một góc | Maison Fleur |
| Khung chữ nhật đứng, viền kim loại trong, đè lên dải màu | Crimson |
| Tràn mép, không khung, tỷ lệ gốc | Still |
| Mặt nạ hữu cơ (bo góc không đều) | Verdant |

Mọi ảnh qua `HeroPhoto` / `PhotoImg` (WebP nhiều cỡ, lazy, nền blur) → hiệu ứng ảnh Hero (zoom/trình chiếu/thị sai/tĩnh) dùng chung.

## 4. Viền, bo góc, ngăn cách

- Đường kẻ: 1px, màu chữ ở 15–25% hoặc màu kim loại.
- Bo góc: Still 0 · Atelier 0–2px · Crimson 2px · Maison Fleur 24px + vòm · Verdant bo hữu cơ.
- Ngăn cách riêng mẫu: chỉ số "N° 01" (Atelier), sóng hoa (Maison Fleur), dải hồi văn (Crimson), đường kẻ toàn bề rộng (Still), cành lá (Verdant).

## 5. Hoạ tiết SVG (tự vẽ cho dự án)

`src/components/invitation/library/ornaments.tsx` – chỉ dùng `currentColor`/biến `--inv-*`, không ảnh bitmap:

- `Monogram` – chữ cái đầu hai tên trong khung mảnh (Atelier).
- `RoseSprig` – nhánh hoa hồng + lá (Maison Fleur).
- `KeyBand` – dải hồi văn hình chữ nhật lặp (Crimson).
- `FernFrond` – lá dương xỉ (Verdant).
- `Scallop` – đường lượn ngăn section (Maison Fleur).

## 6. Chuyển động

- Chỉ `transform` / `opacity`. Dùng lại cơ chế sẵn có: `.inv-seq` (Hero hiện lần lượt khi mở thiệp), `[data-reveal]` (hiện khi cuộn tới), hiệu ứng ảnh/chữ tên, màn mở, hạt rơi.
- Chuyển động riêng mẫu (lá đung đưa, đường kẻ chạy, số ngày trượt lên) định nghĩa trong `library.css` dưới lớp `.tl-<id>`.
- `prefers-reduced-motion`: tắt mọi chuyển động riêng mẫu, nội dung hiện ngay.

## 7. Màu và tương phản

Mỗi mẫu đặt đủ 10 biến `--inv-*` (cùng tên với mẫu cũ). Đã kiểm WCAG:

| Mẫu | chữ/nền | phụ/nền | nhấn/nền | chữ trên nền đậm |
| --- | --- | --- | --- | --- |
| Atelier | 15.1 | 5.6 | 5.5 | 15.1 |
| Maison Fleur | 12.6 | 5.6 | 8.0 | 8.2 |
| Crimson Ceremony | 15.3 | 6.8 | 7.7 | 10.0 |
| Still | 17.5 | 6.2 | 17.5 | 17.5 |
| Verdant | 13.0 | 5.8 | 7.3 | 9.2 |

`gold` (màu kim loại) chỉ dùng cho hoạ tiết hoặc chữ ≥ 24px (Maison Fleur 3.4, Verdant 3.8 trên nền đậm).

## 8. Mobile

- Thiết kế mobile trước: 360px không tràn ngang; tên không bị che; ảnh Hero ≥ 55% chiều cao màn hình đầu.
- Bố cục 2 cột desktop gập thành 1 cột; thứ tự đọc giữ nguyên (tên trước, ngày sau).
- Vùng chạm ≥ 44px (nút mở thiệp, chỉ đường, gửi RSVP).
