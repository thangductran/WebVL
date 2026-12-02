# Thư viện mẫu mới – Visual QA

Ngày: 2026-10-09 · Môi trường: bản sao kiểm tra `D:\WebVL-verify` (production build `next build` + `next start`, CSDL riêng), Edge headless (playwright-core 1.63).
Trang kiểm tra: `/admin/thiep/mau-moi/<id>` – dữ liệu mẫu cố định (`src/lib/template/library/fixture.ts`), ảnh đọc (chỉ đọc) từ album ảnh cưới có nhiều ảnh nhất.

> Đánh giá thẩm mỹ bên dưới là nhận xét của người kiểm tra dựa trên ảnh chụp, không phải số đo. Các mục "Đạt / Lỗi" về bố cục, tràn ngang, tên bị che, lỗi console là kết quả tự động.

## 1. Cách chụp / chạy lại

```bash
# server cờ ON (3137) và OFF (3136) trên cùng một bản build
cd D:/WebVL-verify && WEBVL_TEMPLATE_ENGINE=on npx next start -p 3137
cd D:/WebVL-verify && npx next start -p 3136

# Git Bash: MSYS_NO_PATHCONV=1 để không đổi /admin/... thành đường dẫn Windows
export MSYS_NO_PATHCONV=1 NODE_PATH=<thư mục node_modules có playwright-core> ADMIN_EMAIL=… ADMIN_PASSWORD=…

# Ảnh chụp 5 viewport (đóng / mở / toàn trang + báo cáo DOM)
node tests/visual/capture-invitation.cjs --base http://localhost:3137 --path /admin/thiep/mau-moi/atelier \
  --viewports 1920x1080,1440x900,390x844,375x812,360x800 --out tests/visual/library/atelier

# Kiểm tra chức năng (30 ca mỗi mẫu + 4 ca cổng truy cập)
node tests/visual/library-check.cjs --on http://localhost:3137 --off http://localhost:3136 [--motion full]
```

Ảnh nằm ở `tests/visual/library/<id>/<viewport>-{1-closed,2-open,3-full}.png` (không commit – sinh lại được). Ô bản đồ Google bị chặn khi chụp và được **che màu hồng** (mask) – đó là quy ước của công cụ chụp, không phải giao diện.

## 2. Kết quả tự động

### 2.1 Bố cục – 25 ảnh (5 mẫu × 5 viewport)

Chiều cao trang (px), cột cuối = số lỗi console / HTTP:

| Mẫu | 1920×1080 | 1440×900 | 390×844 | 375×812 | 360×800 | Lỗi |
| --- | --- | --- | --- | --- | --- | --- |
| atelier | 6033 | 6033 | 7018 | 6968 | 6905 | 0 |
| maison-fleur | 7429 | 7429 | 7732 | 7635 | 7569 | 0 |
| crimson-ceremony | 7753 | 7753 | 6689 | 6592 | 6546 | 0 |
| still | 6452 | 6452 | 6493 | 6376 | 6279 | 0 |
| verdant | 7250 | 7084 | 7120 | 7042 | 6992 | 0 |

- Tràn ngang: **0/25**. Section rỗng: **0**. Khe hở giữa section: **0**.
- 1920 và 1440 có cùng chiều cao ở 4 mẫu vì khung trang có độ rộng tối đa (1180–1440px).

### 2.2 Chức năng – `tests/visual/library-check.cjs`

| Nhóm ca | Mỗi mẫu | Kết quả |
| --- | --- | --- |
| HTTP 200, tên hiện rõ + không bị che, không tràn ngang, không lỗi console – 1440 và 360 | 8 | 5/5 mẫu đạt |
| Form RSVP / lời chúc xem trước: bấm gửi → **0 request POST** | 1 | đạt |
| Lightbox album: mở, Esc đóng | 1 | đạt ở lần 1, 2; chập chờn ở lần 3 (lỗi có sẵn – mục 2.4) |
| `?rsvp=0&wishes=0` → không còn form, không lỗi | 2 | đạt |
| `?events=0` → không sự kiện / bản đồ / chỉ đường; tên vẫn hiện; không lỗi | 3 | đạt |
| `?photos=0` → không album; tên vẫn hiện; không lỗi | 2 | đạt |
| `?events=1&photos=1` | 1 | đạt |
| `?sections=album:20,events:30,invitation:40` → album đứng trước sự kiện | 1 | đạt |
| 6 kiểu màn mở (envelope, curtain, gate, book, scroll, none) → trạng thái cuối tên hiện | 6 | đạt |
| 5 kiểu tên (auto, write, typewriter, letters, fade) → tên hiện | 5 | đạt |
| **Cổng**: chưa đăng nhập → `/login`; id lạ → 404; cờ OFF: `/admin/thiep/mau-moi` và `/…/atelier` → 404 | 4 (chung) | đạt |

Ba lần chạy toàn bộ trên bản build cuối:

| Lần | Chế độ | Kết quả | Ca lỗi |
| --- | --- | --- | --- |
| 1 | giảm chuyển động | 154/154 (`check-final.json`) | – |
| 2 | chuyển động đầy đủ (`--motion full`) | 154/154 (`check-motion-full.json`) | – |
| 3 | giảm chuyển động | 152/154 (`check-reduced.json`) | lightbox: mở được, **Esc không đóng** – maison-fleur, verdant |

Ca lỗi ở lần 3 là lỗi có sẵn của `AlbumViewer` (mục 2.4), không ổn định giữa các lần chạy.


### 2.3 Hồi quy mẫu cũ (42 mẫu không đổi)

So với baseline Checkpoint B (`tests/visual/baseline/`), 6 viewport, server cờ OFF và ON:

| Thiệp | OFF ↔ baseline | ON ↔ baseline | OFF ↔ ON |
| --- | --- | --- | --- |
| floral (`minh-quan-thu-ha`) | 18/18 giống hệt | 18/18 giống hệt | – |
| playful-red (`minh-quan-thu-ha-2`) | 17/18 giống hệt; 1280 toàn trang 96 điểm trên 1 hàng y = 1397 | giống OFF | 18/18 giống hệt |

96 điểm ở 1280 toàn trang trùng vị trí với **nhiễu đã biết** trong `docs/CHECKPOINT_B_ANALYSIS.md` (đường kẻ 1px, khử răng cưa ở toạ độ lẻ). Không có thay đổi giao diện mẫu cũ do việc tách `EventCard` / thêm props vào `InvitationView`.
`admin-preview.png` của baseline không được chụp lại lần này (không truyền `--admin-id`) – đây là thiếu ảnh do lệnh chạy, không phải khác biệt.

### 2.4 Chuyển động đầy đủ

- Lần chạy đầu với chuyển động đầy đủ báo 40 lỗi. Nguyên nhân là **thời điểm kiểm tra** (kiểm tên lúc 3,8 s khi màn mở / chữ tên còn chạy), không phải lỗi giao diện: kiểm tra tay lúc 6 s cho thấy tên không bị che. Script đã đổi sang chờ mọi hoạt ảnh hữu hạn chạy xong.
- **Lỗi có sẵn – lightbox**: phím Esc bấm **trong lúc lightbox đang hiện vào** bị bỏ qua; bấm lại sau khi hoạt ảnh xong thì đóng (~270 ms). Tái hiện được trên thiệp cũ `playful-red` (`/thiep/minh-quan-thu-ha-2`) ở cả server cờ OFF và ON → lỗi nằm ở module dùng chung `src/components/gallery/album-viewer.tsx`, không do thư viện mới. **Chưa sửa** trong nhiệm vụ này vì sửa sẽ đổi hành vi của 42 mẫu cũ. Script chờ hoạt ảnh vào trước khi bấm Esc, nhưng vẫn chập chờn (lần 3 ở bảng trên).

### 2.5 Bundle

| Kiểm tra | Kết quả |
| --- | --- |
| `.next/static/**/*.js` chứa `webvl-template@1`, `tl-atelier`, `maison-fleur`, `Minh Khang`, `__xem-truoc-thu-vien`, `LIBRARY_DESIGNS`, `chungdoi` | 0 file |
| CSS thư viện (`library.css`, ~2 KB) | 1 file CSS, chỉ được tham chiếu bởi `/admin/thiep/mau-moi/[id]` |
| `/thiep/[slug]` First Load JS | 138 kB – không đổi |
| `public/` chứa tài nguyên chungdoi | 0 |

## 3. Lỗi tìm thấy trong QA và đã sửa

| # | Lỗi | Mẫu | Nguyên nhân | Sửa |
| --- | --- | --- | --- | --- |
| 1 | **Tên cô dâu chú rể không hiện** sau khi mở thiệp | cả 5 | `h1[data-names]` là con trực tiếp của `.inv-seq`: quy tắc `[data-names]` thay `animation` của `.inv-seq > *` nhưng `opacity: 0` vẫn giữ | Bọc `h1` trong một `div` (div nhận `inv-rise`, h1 nhận hiệu ứng tên); Crimson: bọc khối ngày `tl-rise` tương tự |
| 2 | Album desktop cao 5.302px | atelier (và 3 mẫu lưới khác) | `AlbumViewer` lưới cố định 2 cột cho khung 480px | Lớp `.tl-album`: 3 cột từ 768px, Atelier 4 cột, `grid-auto-flow: dense` → 1.735px |
| 3 | RSVP và lời chúc không đứng cạnh nhau ở desktop | atelier | `md:col-span-2` và `md:col-span-1` cùng có trên một phần tử | `Chapter` chỉ thêm `md:col-span-2` khi không truyền `className` |
| 4 | Đuôi số "9" chạm tên ở desktop | crimson | `leading-[0.78]` ở cỡ 13rem | Thêm khoảng đệm dưới khối ngày, tên `mt-12` |
| 5 | Dấu thoi dòng thời gian đè lên giờ "08:30" | crimson | Đường kẻ đặt ở mép cột giờ | Dời đường kẻ + dấu thoi vào giữa khe cột |
| 6 | Tên chữ trắng khó đọc trên ảnh sáng (mobile) | still | Dải tối 55% / ½ chiều cao quá nhẹ | Dải tối 80%→50%→0 trên ⅔ chiều cao + bóng chữ nhẹ |
| 7 | Album xếp dọc dài ~6.000px ở desktop | still | Bố cục `stack` 9 ảnh cao 92svh | Lưới phẳng khe 1px, 3 cột desktop |
| 8 | Section album không có tiêu đề, bỏ qua tiêu đề cấu hình | still | `Row` chỉ có nhãn | Thêm `h2` theo `heading()` như các section khác |
| 9 | Lá dương xỉ chạy sau tên (mobile) | verdant | Đặt `top-24 -left-6` trùng khối chữ | Mobile: góc dưới phải, lật ngang; desktop giữ nguyên |

## 4. Đánh giá từng mẫu

Thang: ✅ đạt · ⚠ đạt nhưng còn điểm nên cải thiện. Cột "Chức năng" và "Responsive" dựa trên kết quả tự động; các cột còn lại là nhận xét thị giác.

| Tiêu chí | Atelier | Maison Fleur | Crimson | Still | Verdant |
| --- | --- | --- | --- | --- | --- |
| Phân cấp thị giác | ✅ tên nghiêng cỡ lớn → ảnh → chỉ số N° | ✅ vòm ảnh + tên viết tay cân giữa | ✅ số ngày khổng lồ là điểm nhấn | ✅ ảnh tràn → tên sans rất lớn | ✅ tên → ảnh hữu cơ → dải trích dẫn |
| Typography | ✅ | ✅ | ✅ | ⚠ tên khách trong sổ lời chúc vẫn dùng serif của module chung | ✅ |
| Bố cục | ✅ lưới 12 cột lệch | ⚠ desktop 1920: nửa dưới hero trống | ✅ | ✅ | ✅ xen kẽ trái/phải |
| Ảnh | ⚠ ô ảnh 2 cột trong lưới 4 cột có thể hơi mềm (xem 5) | ✅ | ✅ | ✅ | ✅ |
| Khoảng cách | ✅ | ✅ | ✅ | ✅ | ✅ |
| Màu | ✅ | ✅ | ✅ | ✅ | ✅ |
| Responsive (5 viewport) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Chức năng (30 ca) | ✅ 30/30 | ✅ 30/30 | ✅ 30/30 | ✅ 30/30 | ✅ 30/30 |

## 5. Hạn chế còn lại

1. **Bản đồ Google** không được kiểm tra bằng hình (bị chặn khi chạy offline, ô bị che). Chỉ kiểm tra có/không có `iframe`.
2. **Ảnh album trên lưới rộng**: `AlbumViewer` khai báo `sizes="(min-width: 640px) 480px"`. [Inference] Ô ảnh rộng hơn 480px (ô 2 cột của Atelier ~600px) có thể nhận ảnh độ phân giải thấp hơn mức cần. Chưa đo.
3. **Lưới album 9 ảnh** để trống 1 ô cuối ở lưới 3/4 cột.
4. **Form RSVP / sổ lời chúc** là module dùng chung; mỗi mẫu chỉ đổi màu qua biến `--inv-*`, chưa đổi hình khối riêng.
5. **Độ tương phản** chữ trắng trên ảnh (Still mobile) phụ thuộc ảnh bìa; đã tăng dải tối, chưa đo tỉ lệ tương phản bằng số.
6. Chỉ kiểm tra bằng **dữ liệu mẫu**; chưa có thiệp thật dùng mẫu mới (thư viện chưa chọn được cho thiệp – xem `docs/NEW_TEMPLATE_LIBRARY_STATUS.md`).
7. Chỉ dùng 3 font có sẵn (không tải font mới) → khác biệt chữ giữa các mẫu dựa vào cỡ, độ đậm, nghiêng, khoảng chữ và chữ hoa/thường.
8. Chỉ chạy trên Edge (Chromium). Chưa kiểm tra Safari iOS / Firefox.
9. Lightbox: Esc trong lúc hoạt ảnh mở bị bỏ qua (lỗi có sẵn, mục 2.4).
