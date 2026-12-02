# Thư viện mẫu mới – Trạng thái

Ngày: 2026-10-09 · **Trạng thái tổng: PARTIAL**

5 mẫu đã xong, kiểm thử được, xem trước được ở local. Thư viện **chưa chọn được cho thiệp thật** (giai đoạn 7 mới ở mức "chạy song song chỉ để xem trước"). Không có gì được triển khai lên server.

## 1. Theo giai đoạn

| Giai đoạn | Trạng thái | Bằng chứng |
| --- | --- | --- |
| 0 – Khảo sát + kế hoạch | PASS | `docs/NEW_TEMPLATE_LIBRARY_PLAN.md` |
| 1 – Hệ thống thiết kế + catalog | PASS | `docs/NEW_DESIGN_SYSTEM.md`, `docs/NEW_TEMPLATE_CATALOG.md` (bảng so sánh 8 trục) |
| 2 – 5 mẫu | PASS | `src/components/invitation/library/{atelier,maison-fleur,crimson-ceremony,still,verdant}.tsx` |
| 3 – Kiến trúc + schema | PASS | `metadata.design?` tuỳ chọn + validator; `check:templates` 228/228 |
| 4 – Giữ chức năng | PASS | 30 ca chức năng × 5 mẫu (`tests/visual/library-check.cjs`) |
| 5 – Xem trước local + 5 viewport | PASS | 25 ảnh, 0 tràn ngang, 0 lỗi console |
| 6 – Ảnh chụp + QA | PASS | `docs/NEW_TEMPLATE_VISUAL_QA.md` |
| 7 – Tích hợp song song, rollback được | **PARTIAL** | Chỉ xem trước ở `/admin/thiep/mau-moi` (admin + cờ). Chưa chọn được mẫu mới trong trình chỉnh sửa thiệp; `/thiep/[slug]` chưa render mẫu mới |

## 2. Năm mẫu

| Mẫu | Hướng | Hero | Chữ | Ảnh | Trang trí | Màu |
| --- | --- | --- | --- | --- | --- | --- |
| Atelier | luxury editorial | lưới 12 cột lệch, tên nghiêng cỡ lớn | serif nghiêng + sans nhãn | khung lệch, album 4 cột | chỉ số N°, monogram | ngà / đồng |
| Maison Fleur | modern romantic | vòm ảnh + tên viết tay | script + serif | vòm, thẻ bo mềm | nhánh hoa hồng, đường lượn sóng | hồng / vang |
| Crimson Ceremony | Việt Nam đương đại | dải đỏ, số ngày khổng lồ, Song Hỷ | sans in hoa + số serif | khung viền vàng | hồi văn, dòng thời gian nghi lễ | đỏ / kem / vàng |
| Still | minimal modern | ảnh tràn màn / chia đôi | sans 300 chữ thường + mono | tràn mép, lưới khe 1px | không – chỉ đường kẻ | trắng / đen |
| Verdant | garden editorial | ba lớp lệch, ảnh mặt nạ hữu cơ | serif đứng + sans | bo hữu cơ | lá dương xỉ tự vẽ, dải trích dẫn | xanh / rêu |

Mỗi cặp mẫu khác nhau ở ≥ 4/7 đặc điểm (bảng đầy đủ: `docs/NEW_TEMPLATE_CATALOG.md`).

## 3. File chính

Mới:

- `src/lib/template/library/catalog.ts` – 5 định nghĩa `webvl-template@1` (status `draft`), `getLibraryTemplate`, `toOpeningTheme`
- `src/lib/template/library/fixture.ts` – dữ liệu mẫu (server-only, không ghi CSDL)
- `src/components/invitation/library/` – `shared.tsx`, `ornaments.tsx` (SVG tự vẽ), 5 thiết kế, `index.tsx` (`LibraryDesignView`), `library.css`
- `src/components/invitation/event-card.tsx` – `EventCard` tách ra + `DirectionsLink`, `EventMap`, `hasPlace`
- `src/app/admin/thiep/mau-moi/page.tsx`, `src/app/admin/thiep/mau-moi/[id]/page.tsx`
- `tests/visual/library-check.cjs`

Sửa (tương thích ngược):

- `src/components/invitation/invitation-view.tsx` – prop tuỳ chọn `theme`, `children`, `stageClassName`
- `src/components/invitation/event-calendar.tsx` – export `Countdown` (+ `className`)
- `src/components/invitation/families.tsx` – export `NameText`, `namesMarker`
- `src/lib/template/schema.ts`, `validate.ts` – `metadata.design?`
- `scripts/check-templates.ts` – nhóm kiểm thử thư viện
- `tests/visual/capture-invitation.cjs` – `--path`, đăng nhập admin
- `.gitignore` – bỏ qua `tests/visual/library/`, `tests/visual/library-regression/`

Không đổi: Prisma schema, CSDL, `TEMPLATES` (42 mẫu), `getTemplate`, `parseContent`, trình chỉnh sửa admin, route `/thiep/[slug]`.

## 4. Kết quả kiểm thử

| Lệnh | Kết quả |
| --- | --- |
| `npx tsc --noEmit -p .` | PASS |
| `npm run check:templates` | PASS – 228 đạt, 0 lỗi |
| `npx next build` (bản sao `D:\WebVL-verify`, mã nguồn giống hệt) | PASS – `/admin/thiep/mau-moi/[id]` ƒ 397 B / 138 kB; `/thiep/[slug]` 348 B / 138 kB (không đổi) |
| Lint | Không chạy được – dự án không có script `lint` và không có cấu hình ESLint (có từ trước) |
| Ảnh chụp 5 mẫu × 5 viewport | PASS – 0 tràn ngang, 0 lỗi console/HTTP |
| `library-check.cjs` giảm chuyển động | lần 1: 154/154 · lần 3: 152/154 (lightbox Esc – lỗi có sẵn, mục 7) |
| `library-check.cjs --motion full` | 154/154 |
| Hồi quy mẫu cũ (floral, playful-red; cờ OFF và ON) | PASS – floral 18/18 giống hệt; playful-red 17/18 giống hệt + 1 ảnh = nhiễu đã biết (1 hàng pixel); OFF ↔ ON 18/18 giống hệt |
| Bundle trình duyệt | PASS – 0 file JS chứa chuỗi thư viện / fixture / `webvl-template@1` / `chungdoi`; CSS 2 KB chỉ ở route xem trước |

Lỗi có từ trước, không thuộc nhiệm vụ này: C14 (Docker) vẫn BLOCKED – chờ output chạy trên server từ người dùng; CSS injection ở đường `accent` của mẫu cũ đã ghi nhận, chưa sửa.

## 5. Chạy local

```bash
npm run dev                      # cờ WEBVL_TEMPLATE_ENGINE mặc định BẬT ở dev
# đăng nhập admin → http://localhost:3000/admin/thiep/mau-moi
```

Trang mục lục có liên kết tới từng mẫu và các biến thể: không màn mở, tắt RSVP + lời chúc, 1 sự kiện + 3 ảnh, đổi thứ tự section.
Tham số URL: `?opening= · ?particle= · ?hero= · ?names= · ?rsvp=0 · ?wishes=0 · ?events=0|1|2 · ?photos=0..12 · ?sections=album:20,!wishes · ?khach=`.

Chạy như production ở local:

```bash
npx next build
WEBVL_TEMPLATE_ENGINE=on npx next start -p 3137   # xem được thư viện
npx next start -p 3136                             # mặc định production: thư viện 404
```

## 6. Bật / tắt

Dùng lại cờ có sẵn `WEBVL_TEMPLATE_ENGINE` (không thêm cờ mới):

| Môi trường | Mặc định | Thư viện |
| --- | --- | --- |
| dev (`next dev`) | bật | `/admin/thiep/mau-moi` xem được (cần đăng nhập admin) |
| production (`next start`) | tắt | `/admin/thiep/mau-moi` và `/…/<id>` trả 404 (đã kiểm) |

- Tắt ở dev: `WEBVL_TEMPLATE_ENGINE=off npm run dev`.
- Gỡ hẳn một mẫu: xoá id khỏi `LIBRARY_DESIGNS` (`schema.ts`), mục tương ứng trong `ENTRIES` (`catalog.ts`) và `LIBRARY_DESIGN_COMPONENTS` (`library/index.tsx`) – TypeScript báo nếu sót.
- Cờ này **dùng chung** với đường engine của mẫu `playful-red` (Checkpoint B): bật cờ ở production cũng bật đường engine cho `playful-red` (đã kiểm bằng ảnh: giống hệt đường cũ). Không bật cờ trên production trong nhiệm vụ này.
- Gỡ cả thư viện: xoá `src/components/invitation/library/`, `src/lib/template/library/`, `src/app/admin/thiep/mau-moi/`. Phần còn lại (prop tuỳ chọn, export thêm, `metadata.design?`) không ảnh hưởng mẫu cũ.
- Thiệp thật không dùng được mẫu mới → bật/tắt cờ không đổi giao diện thiệp nào.

## 7. Kiểm tra chuyển động đầy đủ + lỗi có sẵn

- Với chuyển động đầy đủ: 154/154 sau khi script chờ hoạt ảnh chạy xong (lần đầu 40 lỗi do kiểm quá sớm, không phải lỗi giao diện).
- **Lỗi có sẵn, chưa sửa**: lightbox album bỏ qua phím Esc nếu bấm trong lúc hoạt ảnh mở đang chạy. Tái hiện được trên thiệp cũ `playful-red` ở cả cờ OFF và ON → nằm trong `src/components/gallery/album-viewer.tsx` (module dùng chung). Sửa sẽ đổi hành vi của mẫu cũ nên cần bạn quyết định có làm trong một thay đổi riêng hay không.

## 8. Hạn chế

Xem `docs/NEW_TEMPLATE_VISUAL_QA.md` mục 5. Thêm:

1. **Chưa chọn được mẫu mới cho thiệp thật** (giai đoạn 7 PARTIAL). Đề xuất: `docs/NEW_TEMPLATE_LIBRARY_PLAN.md` mục 6.
2. Chưa có trình chỉnh sửa / xem trước admin cho thiệp dùng mẫu mới.
3. Định dạng: các file mới trong `src/components/invitation/library/` được định dạng bằng Prettier (`--print-width 160`). Repo không có cấu hình Prettier, nên ngắt dòng có thể khác một chút so với file cũ.

## 9. Sự cố cần báo

- Trong lúc làm, lệnh `npx prettier` đã **tự tải gói `prettier@3.9.9` từ npm** vào bộ nhớ đệm npx (không thêm vào `package.json` / `node_modules` của dự án). Việc này trái với yêu cầu "không tải thêm tài nguyên từ Internet". Gói chỉ dùng để định dạng mã, không vào bundle. Các lần chạy sau dùng `--offline`.

## 10. Triển khai

Không triển khai lên server. Không đụng VPS, Cloudflare Tunnel, Docker production, dữ liệu production, cờ production hay mẫu mặc định. Mọi kiểm thử chạy trên `localhost` với bản sao `D:\WebVL-verify` và CSDL riêng của bản sao.
