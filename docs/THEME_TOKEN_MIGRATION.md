# Theme Token Migration

Nguyên tắc: **không đổi tên hàng loạt `--inv-*`.** Schema ánh xạ vào biến có sẵn (`toLegacyCssVars`), biến mới chỉ thêm khi có chỗ dùng (`toProposedCssVars`).

## 1. Biến hiện có (đặt trên phần tử gốc thiệp trong `InvitationView`)

| Biến | Nguồn hiện tại | Token schema | Dùng ở | Giữ nguyên? |
| --- | --- | --- | --- | --- |
| `--inv-bg` | `theme.bg` | `colors.background` | Tailwind `bg-inv-bg`, `color-mix` | ✅ |
| `--inv-surface` | `theme.surface` | `colors.surface` | thẻ, form, nút trên nền đậm | ✅ |
| `--inv-ink` | `theme.ink` | `colors.text` | chữ | ✅ |
| `--inv-muted` | `theme.muted` | `colors.muted` | chữ phụ | ✅ |
| `--inv-accent` | `data.accent ?? theme.accent` | `colors.primary` | màu chủ đạo, viền 15% | ✅ |
| `--inv-deep` | `theme.deep` | `colors.secondary` | nền Hero đậm, màn mở | ✅ |
| `--inv-on-deep` | `theme.onDeep` | `colors.onSecondary` | chữ trên nền đậm | ✅ |
| `--inv-gold` | `theme.gold` | `colors.accent` | hoạ tiết, khung, con dấu (dùng nhiều nhất: 68 chỗ) | ✅ |
| `--inv-wash1/2` | `theme.wash` | `colors.wash[0/1]` | Màu nước, nền màn mở | ✅ |
| `--env`, `--seal`, `--seal-ink` | suy từ deep/gold/accent trong `openings.tsx` | — (suy ra) | màn mở thiệp | ✅ giữ là biến suy ra |
| `--d`, `--i`, `--py`, `--delay`… | biến hoạt ảnh cục bộ | — | animation | ✅ không phải theme token |

## 2. Biến đề xuất (chưa có CSS nào đọc)

| Biến | Token | Mặc định |
| --- | --- | --- |
| `--inv-font-heading/body/script` | `fonts.*` | Cormorant / Be Vietnam Pro / Dancing Script |
| `--inv-space-section-x/-y`, `--inv-space-content`, `--inv-space-element` | `spacing.*` | 1.5rem / 4rem / 2rem / 0.75rem |
| `--inv-radius-sm/md/lg/full` | `radius.*` | 0.375rem / 0.75rem / 1rem / 9999px |
| `--inv-border` | `colors.border` | `color-mix(in srgb, var(--inv-accent) 15%, transparent)` |

Cách chuyển (phase sau, từng bước, mỗi bước so ảnh chụp): thêm biến với mặc định **bằng đúng** giá trị đang viết cứng → đổi class sang biến (`px-(--inv-space-section-x)`) → lúc đó đổi token mới có hiệu lực.

## 3. Kiểm kê giá trị viết cứng (`src/components/invitation/*.tsx`)

Đếm bằng grep class Tailwind. Phân loại: **A** = ứng viên token toàn cục · **B** = riêng component · **C** = hoạ tiết một lần.

### Khoảng cách

| Giá trị | Số lần | Ở đâu | Loại |
| --- | --- | --- | --- |
| `px-6` | 20 | lề ngang section, hero | **A** → `spacing.sectionX` |
| `pb-16` / `pt-14` / `py-14` / `py-16` | 7 / 7 / 1 / 1 | lề dọc section, hero | **A** → `spacing.sectionY` (*hero và footer đang khác nhau → giữ override theo section*) |
| `space-y-6`, `space-y-8`, `mt-8` | 2, 2, 18 | khoảng giữa các khối | **A** → `spacing.content` |
| `mt-2`, `mt-3` | 7, 7 | tiêu đề ↔ chữ | **A** → `spacing.element` |
| `p-6`, `py-3`, `px-4`, `gap-2`, `gap-3` | 4, 4, 3, 5, 3 | thẻ sự kiện, form, lịch | **B** |
| `max-w-68`, `max-w-72`, `max-w-64`, `max-w-sm` | 7, 2, 2, 2 | khung ảnh hero | **B** (theo bố cục từng family) |
| `pb-36`, `pb-20`, `pt-24`, `px-8`, `px-10` | 2, 2, …, 6, … | chừa chỗ hoạ tiết (Màu nước, Song hỷ, Điện ảnh) | **C** |
| `mt-4/5/6/7/10`, `mb-3/4/5` | nhiều | nhịp chữ trong Hero | **B** |

### Bo góc

| Giá trị | Số lần | Ở đâu | Loại |
| --- | --- | --- | --- |
| `rounded-full` | 20 | nút, viên, ảnh tròn, chấm | **A** → `radius.full` |
| `rounded-2xl` | 7 | thẻ sự kiện, lịch, form | **A** → `radius.lg` |
| `rounded-xl` | 3 | iframe bản đồ, ô | **A** → `radius.md` |
| `rounded-md`, `rounded-sm` | 1, 1 | vé xem phim, khung phim | **A** → `radius.sm` (rủi ro thấp) |
| `rounded-t-full`, `rounded-t-[999px]` | 4, 2 | cổng vòm (Truyền thống, Hoàng gia, Hoa cỏ xanh, Địa Trung Hải) | **C** |
| `rounded-[50%]` | 1 | khung oval (Hoa lá) | **C** |
| `rounded-[2.5rem]` | 1 | khung ảnh Dễ thương | **C** |
| `rounded-[2px]` | 1 | chi tiết nhỏ | **C** |

### Màu viết cứng

- Trong component thiệp: không có mã màu viết cứng ngoài hoạ tiết riêng (`LemonSprig` lá `#5f7d3a`/`#6f8f3a`, ánh sáng `#fff`, đèn lồng trộn `#ff5a3c`, màn đếm ngược `#1a1816`) → **C**, giữ trong code.
- Bóng đổ (`shadow-[0_20px_40px_-20px_rgb(0_0_0/0.35)]`…) → **B/C**, chưa đưa vào token.

## 4. Token cần bổ sung sau (không chặn @1)

- `colors.border` khi có mẫu cần viền khác 15% primary.
- `shadow.card` nếu ≥ 3 mẫu cần bóng thẻ khác nhau.
- `fonts.*` mới chỉ khi đã nạp qua next/font (`FONT_REGISTRY`).
