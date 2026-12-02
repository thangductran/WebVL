# Checkpoint B – Phân tích tích hợp

Phạm vi: chỉ `playful-red`, chỉ trang thiệp thật (`/thiep/[slug]`). Không đổi CSDL, admin, Hero, CSS, hiệu ứng.

## 1. Integration points (đọc từ mã nguồn trước khi sửa)

| # | Điểm | Vị trí |
| --- | --- | --- |
| 1 | Lấy `template` từ thiệp | `lib/invitations.ts` → `toContent(inv)`: `template: getTemplate(inv.template).id` (id lạ → `minimal`) |
| 2 | `getTemplate()` được gọi | `toContent` (server) và `InvitationView`: `const theme = getTemplate(data.template)` (client) |
| 3 | Tạo `style` / theme | `InvitationView`: object `style` từ `theme.*` |
| 4 | Đặt `--inv-*` | cùng object `style`, gắn lên `<div>` gốc; `--inv-accent = data.accent ?? theme.accent` |
| 5 | Vẽ section | JSX cố định trong `<article class="inv-stage">`: Hero → lời mời → sự kiện → album → RSVP → lời chúc → footer |
| 6 | `rsvpEnabled` | `{data.rsvpEnabled && <section>…}` |
| 7 | `wishesEnabled` | `{data.wishesEnabled && <section>…}` |
| 8 | Đọc hiệu ứng | server: `readEffects()` → `data.effects`; client: `data.effects.opening/particle`, `resolveParticle(…, theme)`; Hero: `data.effects.hero/names` |
| 9 | Chọn Hero | `<Hero data theme guest>` → `switch (theme.family)` trong `families.tsx` |
| 10 | `mode="preview"` | `live = mode === "live"`: không khoá cuộn, không nhạc, hạt rơi/màn mở trong khung, form không gửi. Gọi từ `invitation-editor.tsx` với `data` dựng **ở client** từ state trình chỉnh sửa |

Ràng buộc kiến trúc:

- `InvitationView` là **Client Component** (`"use client"`). Import resolver/registry vào đây sẽ đưa engine xuống trình duyệt → trái yêu cầu bundle.
- `/thiep/[slug]/page.tsx` là **Server Component** và đã có bản ghi `Invitation` → nơi đúng để resolve.

## 2. Before flow

```
/thiep/[slug] (server)
  Invitation ─► loadInvitationView() ─► InvitationView data
                                            │ (client)
                                            ▼
                           theme = getTemplate(data.template)
                           style = { --inv-*: theme.* , --inv-accent: data.accent ?? theme.accent }
                           JSX cố định: Hero, invitation, events, album, rsvp?, wishes?, footer
```

## 3. After flow

```
/thiep/[slug] (server)
  Invitation ─► loadInvitationView() ─► data (không đổi)
      │
      └─► loadTemplateLayout(inv)                     lib/template/layout.ts (server)
             shouldUseTemplateEngine(inv.template)?   lib/template/engine-flag.ts
               ├─ không ─► undefined  ──────────────┐
               └─ có ─► resolveInvitationTemplate()  │
                          usedFallback? ─ có ─► undefined (log server)
                          │ không                    │
                          ▼                          │
                   TemplateLayout {                  │
                     templateId, family,             │
                     cssVars = toLegacyCssVars(theme),
                     sections = getRenderableSections(def) → [{ id, type, heading? }]
                   }                                 │
                          ▼                          ▼
                 <InvitationView data layout?>  (client)
                   style    = layout?.cssVars  ?? style cũ
                   sections = layout?.sections ?? thứ tự cũ (LEGACY_ORDER)
                   mỗi section vẫn là JSX cũ, giữ điều kiện dữ liệu (có sự kiện, có ảnh, rsvpEnabled, wishesEnabled)
```

`TemplateLayout` là object nhỏ, tuần tự hoá được, `InvitationView` chỉ `import type` → **engine không vào bundle client**.

## 4. Thiết kế

### Feature flag (`src/lib/template/engine-flag.ts`)

- Một nơi duy nhất: `shouldUseTemplateEngine(templateId)`.
- Chỉ `playful-red` (`TEMPLATE_ENGINE_TEMPLATES`).
- Mặc định: **bật ở development/test, tắt ở production**; ghi đè bằng biến môi trường `WEBVL_TEMPLATE_ENGINE=on|off` (đọc ở server lúc chạy – đổi không cần build lại).

### Theme mapping

`toLegacyCssVars(def.theme)` (đã kiểm chứng ở Checkpoint A với 42 mẫu × có/không màu riêng). Không thêm biến mới, không đổi CSS.

### Section mapping

`getRenderableSections(def, LEGACY_SECTION_TYPES)` quyết định thứ tự và bật/tắt. `InvitationView` tách JSX hiện có thành một hàm `renderSection(type)` – **cùng JSX**, không thêm phần tử bao. Đường cũ dùng `LEGACY_ORDER` qua cùng hàm → không có hai bản JSX.

Quy tắc hiển thị:

| Section | Engine | Điều kiện dữ liệu (giữ nguyên) |
| --- | --- | --- |
| hero | luôn có (validator) | — |
| invitation | theo `enabled` | đoạn lời mời / gia đình rỗng tự ẩn |
| events | theo `enabled` | `data.events.length > 0` |
| album | theo `enabled` | `data.photos.length > 0` |
| rsvp | theo `enabled` | **và** `data.rsvpEnabled` |
| wishes | theo `enabled` | **và** `data.wishesEnabled` |
| footer | theo `enabled` (nếu định nghĩa có) | — |

Section tắt → không gọi `renderSection` → không có DOM.

### Section config

`SectionTitle` đã nhận `eyebrow`/`title` qua props → đọc từ `config` không cần sửa component. Giá trị mặc định = chữ hiện tại. Footer: `config.thanks`. Các trường config khác (`calendar`, `countdown`, `map`, `layout`, `showFamilies`, `showNames`, `showCredit`) **chưa đọc** – component tương ứng chưa có tham số (ghi ở Known limitations).

### Effects

**Không nối.** Hiệu ứng vẫn đọc từ `data.effects` (`readEffects` ở server). Lý do: nối thẳng đổi nguồn dữ liệu của màn mở / hạt rơi / nhạc mà không thêm giá trị ở checkpoint này; adapter đã chứng minh `TemplateDefinition.effects` = `readEffects` (Checkpoint A).

### Preview

Xung đột yêu cầu: "preview dùng cùng logic TemplateDefinition" ↔ "không sửa admin / trình chỉnh sửa" ↔ "không đưa registry xuống client". `data` của preview được dựng ở client trong `invitation-editor.tsx` → muốn có `layout` thì phải sửa trình chỉnh sửa (cấm) hoặc resolve ở client (đưa engine vào bundle). **Quyết định Checkpoint B:** preview không truyền `layout` → đi đường cũ, **không bị phá**. Đưa preview lên engine thuộc checkpoint có quyền sửa admin (F), khi đó trình chỉnh sửa (bundle admin, không phải trang khách) gọi `toTemplateLayout`.

## 5. Thay đổi đã làm

| File | Thay đổi |
| --- | --- |
| `src/lib/template/engine-flag.ts` *(mới)* | `TEMPLATE_ENGINE_TEMPLATES = {"playful-red"}`, `templateEngineEnabled()`, `shouldUseTemplateEngine()` |
| `src/lib/template/layout.ts` *(mới, server-only)* | `TemplateLayout`, `LayoutSection`, `toTemplateLayout(def)`, `loadTemplateLayout(inv)` |
| `src/app/thiep/[slug]/page.tsx` | gọi `loadTemplateLayout(inv)`, truyền `layout` cho `InvitationView` |
| `src/components/invitation/invitation-view.tsx` | prop `layout?`; `style = layout?.cssVars ?? style cũ`; JSX section chuyển vào `renderSection()` (nội dung giữ nguyên), lặp theo `layout?.sections ?? LEGACY_SECTION_ORDER`; tiêu đề/lời cảm ơn đọc từ layout, mặc định = chữ cũ. `import type` duy nhất từ `lib/template` |
| `scripts/check-templates.ts`, `package.json` | 13 kiểm tra mới; chạy với `--conditions=react-server` |
| `tests/visual/capture-invitation.cjs`, `tests/visual/diff.cjs` *(mới)* | chụp 6 kích thước × 3 trạng thái + khung xem trước admin; so pixel bằng `sharp` có sẵn |
| `.gitignore` | bỏ qua `tests/visual/{baseline,current,diff}/` |

Không đổi: `families.tsx`, `art.tsx`, `openings.tsx`, `effects.tsx`, CSS, admin, Prisma, CSDL, `templates/index.json`, font.

## 6. Tests

| Lệnh | Kết quả |
| --- | --- |
| `npm run check:templates` | **194/194** (Checkpoint A 181 + 13 mới) |
| `npx tsc --noEmit` | đạt |
| `next build` (bản sao kiểm tra) | đạt |
| `npm test` | dự án không có lệnh test |

Ca hồi quy (trong `check:templates`, nhóm 8):

| Ca | Kiểm tra |
| --- | --- |
| B1 | `playful-red` + engine ON → có layout, `family = playful`; màu = biến renderer cũ; tiêu đề giữ nguyên |
| B2 | engine OFF → không layout; production mặc định tắt; development mặc định bật |
| B3 | 41 mẫu còn lại → không layout (renderer cũ) dù engine ON |
| B4 | `rsvpEnabled=false` → không có `rsvp` |
| B5 | `wishesEnabled=false` → không có `wishes` |
| B6 | fixture đổi order (events 20, invitation 30) → hero, events, invitation, album, rsvp, wishes, footer |
| + | `LEGACY_SECTION_ORDER` trong InvitationView = `DEFAULT_SECTIONS` (đọc mã nguồn, chống lệch) |
| + | InvitationView chỉ `import type` từ `lib/template` |
| + | layout chỉ chứa màu hex + chữ, không có `<` |

## 7. Visual regression

Môi trường: bản sao kiểm tra `D:\WebVL-verify`, `next start` (production build), Edge headless. Dữ liệu thử **trong CSDL bản sao** (không phải CSDL dự án): thiệp `minh-quan-thu-ha-2` đổi mẫu sang `playful-red` (có 3 ảnh, nhạc, sự kiện có địa điểm, 1 RSVP, 1 lời chúc); thiệp `minh-quan-thu-ha` (`floral`) bật xuất bản để làm mẫu đối chứng. Trạng thái gốc lưu ở scratchpad `verify-db-before-checkpoint-b.json`.

Ổn định ảnh: đồng hồ cố định (bộ đếm ngược), `reducedMotion: reduce`, `animations: "disabled"`, chặn file nhạc + bản đồ Google (che iframe). Mỗi kích thước chụp: màn mở thiệp (`1-closed`), sau khi mở (`2-open`), toàn trang (`3-full`); thêm khung xem trước admin.

**Kiểm tra độ nhiễu trước** (2 lần chụp cùng code cũ): 18/19 ảnh 0 điểm khác; 1 ảnh (1280 toàn trang) 96 điểm trên **một hàng pixel (y = 1397)** – đường kẻ mảnh 1px của dấu ngăn dưới tiêu đề "Sự kiện cưới" (khử răng cưa ở vị trí lẻ pixel).

| So sánh | Kết quả |
| --- | --- |
| baseline (code cũ) ↔ **engine ON** – `playful-red` | 18/19 = 0 điểm; 1280 toàn trang 96 điểm **đúng cùng 96 vị trí** của nhiễu đã biết |
| code cũ lần 2 ↔ **engine ON** | **19/19 giống hệt, 0 điểm khác** |
| baseline ↔ engine ON – `floral` (mẫu không chuyển) | **18/18 giống hệt**; HTML không có `layout` |
| engine ON ↔ **engine OFF** (rollback) | 18/19 = 0 điểm; 1920 toàn trang 11.153 điểm **đều ≤ 8/255** trong 1 ảnh album (x 728–955, y 3089–3392) – nhiễu giải mã ảnh của **lần chụp code cũ**; HTML không có `layout` |

| Kích thước | playful-red (engine ON so với code cũ) |
| --- | --- |
| 1920×1080 | ✅ 0 điểm (3 trạng thái) |
| 1440×900 | ✅ 0 điểm |
| 1280×800 | ✅ 0 điểm ở trạng thái mở; toàn trang = nhiễu đường kẻ đã biết, 0 khi so với lần chụp code cũ thứ hai |
| 390×844 | ✅ 0 điểm |
| 375×812 | ✅ 0 điểm |
| 360×800 | ✅ 0 điểm |
| Xem trước admin (1440) | ✅ 0 điểm (đi đường cũ) |

Không có khác biệt chưa giải thích.

## 8. Bundle impact

| Hạng mục | Trước (build Checkpoint A) | Sau |
| --- | --- | --- |
| `/thiep/[slug]` | 348 B / First Load 138 kB | 348 B / 138 kB |
| `"webvl-template@1"`, `invalid-template`, `legacy-invitation:`, `familyOptions`, `WEBVL_TEMPLATE_ENGINE` trong `.next/static` | 0 | **0** (chỉ có trong `.next/server`) |
| Thêm vào chunk client của InvitationView | — | mảng `LEGACY_SECTION_ORDER` (~150 byte); chunk hiện 76.251 byte |

Không lưu kích thước chính xác của chunk trước thay đổi; số Next.js báo (làm tròn 0,5 kB) không đổi.

## 9. Security

- Không `dangerouslySetInnerHTML` trong `src`.
- Layout chỉ gồm id, loại section (giới hạn trong 7 loại), màu hex (đã qua validator), chữ tiêu đề (React escape khi hiển thị).
- Thử với dữ liệu độc hại: `accent = "javascript:alert(1)"` → adapter bỏ qua, dùng màu mẫu; `effects.opening = "<script>"` → mặc định; `template = "../../etc/passwd"` → không có layout (renderer cũ, `getTemplate` → `minimal`).
- Không đổi quyền truy cập: `/thiep/[slug]` vẫn kiểm tra xuất bản / admin như trước.

## 10. Known limitations

- **Preview admin chưa dùng engine** (xem mục Preview) – không bị phá, ảnh giống hệt; chuyển ở checkpoint được sửa admin.
- **Hiệu ứng chưa đọc từ TemplateDefinition** – vẫn `data.effects` (`readEffects`); adapter đã chứng minh tương đương.
- **Config section chỉ đọc tiêu đề + lời cảm ơn**; `calendar`, `countdown`, `map`, `layout`, `showFamilies`, `showNames`, `showCredit` chưa có tham số trong component.
- Hero, `SectionTitle`, hạt rơi `auto` vẫn lấy phong cách từ `getTemplate(data.template)` (cùng id với `layout.templateId`).
- Màu nhấn không hợp lệ: đường cũ đặt nguyên chuỗi vào biến CSS, engine bỏ qua → khác nhau chỉ khi CSDL chứa màu sai (không xảy ra: `parseContent` chỉ lưu hex).
- Script chụp ảnh cần `playwright-core` ngoài dự án (`NODE_PATH`) – không thêm phụ thuộc.

## 11. Rollback

1. **Không cần build lại:** đặt `WEBVL_TEMPLATE_ENGINE=off` cho tiến trình server (Docker: `-e WEBVL_TEMPLATE_ENGINE=off` hoặc thêm vào `/opt/webvl/.env`) rồi khởi động lại container.
2. **Production hiện mặc định TẮT** – deploy code này lên server không đổi gì cho tới khi đặt `WEBVL_TEMPLATE_ENGINE=on`.
3. Gỡ hẳn mẫu khỏi engine: xoá id trong `TEMPLATE_ENGINE_TEMPLATES` (`engine-flag.ts`).

Đã kiểm chứng: server không đặt biến (production) → HTML `playful-red` không có `layout`, ảnh giống code cũ.

## 12. Cách chạy lại kiểm tra hình ảnh

```bash
# playwright-core cài ngoài dự án (vd. npm i playwright-core trong một thư mục tạm)
export NODE_PATH=<thư mục>/node_modules
node tests/visual/capture-invitation.cjs --base http://localhost:3136 --slug <slug> --out tests/visual/baseline/<tên>   # trước thay đổi
node tests/visual/capture-invitation.cjs --base http://localhost:3136 --slug <slug> --out tests/visual/current/<tên>    # sau thay đổi
node tests/visual/diff.cjs tests/visual/baseline/<tên> tests/visual/current/<tên>
```

Luôn chạy 2 lần trên cùng code để đo nhiễu trước khi kết luận.
