# Theme System

Kiểu: `ThemeDefinition` (`ThemeColorTokens`, `ThemeFontTokens`, `ThemeSpacingTokens`, `ThemeRadiusTokens`, `ThemeDecorationTokens`), `EffectsDefinition` trong `src/lib/template/schema.ts`.

> **Trạng thái:** chỉ màu đã có đường đi tới giao diện (qua biến `--inv-*` có sẵn). Font, khoảng cách, bo góc, `ornament.enabled`, `effects.reveal = false` **chưa có tác dụng** cho tới phase renderer – giá trị mặc định đúng bằng giao diện hiện tại nên khi nối vào sẽ không có khác biệt.

## Màu

| Token | Ý nghĩa | Biến CSS hiện có |
| --- | --- | --- |
| `primary` | màu chủ đạo – admin gọi "Màu nhấn", thiệp ghi đè được | `--inv-accent` |
| `secondary` | nền đậm phần đầu thiệp (Truyền thống, Châu Âu, Hoàng gia, Điện ảnh, Song hỷ) | `--inv-deep` |
| `onSecondary` | chữ trên nền đậm | `--inv-on-deep` |
| `accent` | màu kim loại của hoạ tiết, khung, con dấu | `--inv-gold` |
| `background` | nền thiệp | `--inv-bg` |
| `surface` | thẻ, ô nhập | `--inv-surface` |
| `text` | chữ chính | `--inv-ink` |
| `muted` | chữ phụ | `--inv-muted` |
| `border` *(tuỳ chọn)* | viền – mặc định suy từ `primary` 15% như hiện tại | (đề xuất `--inv-border`) |
| `wash[0..1]` | hai màu loang | `--inv-wash1`, `--inv-wash2` |
| `extra.*` | màu riêng phong cách trong tương lai | — |

**Lưu ý đặt tên:** `accent` của schema ≠ `accent` của mẫu cũ. Mẫu cũ gọi màu chủ đạo là `accent`; schema gọi là `primary` và dành `accent` cho màu hoạ tiết (`gold`). Ánh xạ cố định trong `toLegacyCssVars`, không đổi tên biến CSS.

## Font

```json
"fonts": { "heading": "cormorant", "body": "be-vietnam", "script": "dancing" }
```

Hiện trạng (kiểm tra mã nguồn):

| Điểm | Hiện tại |
| --- | --- |
| Nơi nạp | `src/app/layout.tsx` – `next/font/google`: Cormorant Garamond (300/400/500), Be Vietnam Pro (300/400/500), Dancing Script (400/600) |
| Nguồn | next/font tải font **lúc build** và tự phục vụ từ `/_next/static/media` – không gọi Google lúc chạy |
| Subset / hiển thị | `latin` + `vietnamese`, `display: swap` |
| CSS | biến `--font-cormorant`, `--font-be-vietnam`, `--font-dancing` gắn lên `<html>`; Tailwind `--font-display`, `--font-sans`, `--font-script` |
| Fallback | Times New Roman/serif · Helvetica Neue/Arial/sans-serif · cursive |
| Cách chọn kiểu chữ | theo **family** (code): script cho Hoa lá, Màu nước, Dễ thương, Hoa cỏ xanh, Địa Trung Hải; vintage cho Giấy xưa; còn lại chữ in hoa |

Kiến trúc (chưa làm): theme chỉ lưu **khoá** trong `FONT_REGISTRY`; renderer đặt `--inv-font-heading/body/script` (xem `toProposedCssVars`). Font mới phải được nạp bằng next/font trước khi có khoá – không cho admin gõ tên font tuỳ ý (tránh font không tải được, tránh gọi bên ngoài). Thêm font chỉ cho thiệp nên nạp ở layout riêng của `/thiep` để trang portfolio không tải thêm.

## Khoảng cách và bo góc

| Token | Mặc định | Lấy từ |
| --- | --- | --- |
| `spacing.sectionX` | `1.5rem` | `px-6` – lề ngang section |
| `spacing.sectionY` | `4rem` | `pb-16` – lề dưới section |
| `spacing.content` | `2rem` | `space-y-8`, `mt-8` – giữa các khối |
| `spacing.element` | `0.75rem` | `mt-3` – tiêu đề ↔ chữ |
| `radius.sm` | `0.375rem` | `rounded-md` |
| `radius.md` | `0.75rem` | `rounded-xl` |
| `radius.lg` | `1rem` | `rounded-2xl` – thẻ sự kiện |
| `radius.full` | `9999px` | `rounded-full` – nút, viên |

Chỉ giá trị **toàn cục** thành token (kiểm kê A/B/C trong THEME_TOKEN_MIGRATION.md). Giá trị riêng component và hoạ tiết giữ trong code.

## Hoạ tiết

```json
"ornament": { "style": "watercolor", "enabled": true, "config": { "flower": "sakura" } }
```

`style` mặc định = phong cách. Hoạ tiết là SVG inline (`art.tsx`, `ornaments.tsx`), không phải file ảnh – không cần quản lý asset/giấy phép riêng. `enabled: false` (phase sau) = ẩn hoạ tiết nền nhưng giữ bố cục Hero.

## Hiệu ứng (kiểm kê từ mã nguồn)

| Hiệu ứng | Schema | Hành vi hiện tại |
| --- | --- | --- |
| Mở thiệp | `effects.opening.style`: envelope · curtain · gate · book · scroll · none | Thời gian trong `OPENING_TIMING` (`openings.tsx`): closed → opening → leaving → open. Chỉ chạy ở trang thật, hoặc xem trước khi bấm "Phát lại hiệu ứng" |
| Hạt rơi | `effects.particles.style`: auto + 8 kiểu + none | `auto` → `resolveParticle(family, flower)`: floral/watercolor lá hoặc cánh hoa, playful tim, traditional/lantern giấy màu, botanical/riviera cánh hoa, còn lại kim tuyến |
| Ảnh đầu thiệp | `effects.hero.photo`: kenburns · slideshow · parallax · still | `hero-photo.tsx` – trình chiếu tối đa 5 ảnh, 4,5 giây; thị sai giới hạn trong phần dư của ảnh |
| Chữ tên | `effects.hero.names`: auto · write · typewriter · letters · fade | `auto` theo family (script/vintage → viết tay, caps → giãn chữ) |
| Hiện dần | `effects.reveal`: `heroSequence`, `onScroll` (đều `true`) | Hero: con của `.inv-seq` hiện lần lượt cách 0,15 s khi `.inv-stage.is-open`. Còn lại: `[data-reveal]` (mặc định/`zoom`/`left`/`right`, trễ `--d`) + IntersectionObserver (`rootMargin -8%`, `threshold 0.12`) đặt `data-visible` |
| Nhạc | `effects.music`: `trigger: "auto"`, `showToggle: true` | Có màn mở: phát khi bấm mở. Không màn mở: phát ở lần chạm đầu (`pointerdown`). Nút bật/tắt cố định góc dưới phải sau khi mở. Xem trước không phát |
| Giảm chuyển động | không cấu hình (luôn tôn trọng) | `@media (prefers-reduced-motion)` tắt hạt rơi, zoom, đếm ngược 3-2-1, đung đưa |

Mọi giá trị mặc định khớp `DEFAULT_EFFECTS` – thiệp cũ đi qua adapter giữ nguyên hiệu ứng.
