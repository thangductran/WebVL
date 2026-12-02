# Schema Review – webvl-template@1 (Phase 4)

Ngày: 2026-10-08 · Đối chiếu: 8 tài liệu của phase trước + `src/lib/template/*` + mã nguồn hiện tại (`lib/invitation.ts`, `lib/invitations.ts`, `components/invitation/*`).

**Kết luận: PASS sau khi sửa** – 1 mâu thuẫn thật, 4 điểm lệch giữa schema và lộ trình, 3 trường "chưa có tác dụng" cần đánh dấu. Không có thay đổi nào chạm tới giao diện, CSDL hay dữ liệu thiệp (schema chưa được dùng ở runtime).

## 1. Mâu thuẫn giữa tài liệu và code

| # | Vấn đề | Bằng chứng | Sửa |
| --- | --- | --- | --- |
| R1 | **Thứ tự section mâu thuẫn với validator.** Ví dụ Story `order: 35`, Bank `order: 65` (SECTION_SYSTEM.md) trong khi `DEFAULT_SECTIONS` đánh 1…7 → footer (7) không còn cuối → validator báo lỗi. Tài liệu cũng khuyên đánh cách 10 nhưng mặc định không theo | `defaults.ts`, `SECTION_SYSTEM.md` dòng 57/66/75 | Mặc định đổi thành **10, 20 … 70**; fixture `playful-red` cập nhật theo |
| R2 | ADMIN_TEMPLATE_CONTRACT đề xuất **bảng `Template` mới**, trái quy tắc "không thêm bảng nếu JSON/config đủ" | `ADMIN_TEMPLATE_CONTRACT.md` dòng 9 | Đổi đề xuất: lưu mẫu tự tạo trong bảng `Setting` có sẵn (khoá `template.<id>`, giá trị JSON) hoặc file `templates/<id>.json`; chỉ cân nhắc bảng riêng khi cần truy vấn/lọc phức tạp |

## 2. Schema lệch so với lộ trình đã thống nhất

| # | Vấn đề | Sửa (chỉ types/tài liệu) |
| --- | --- | --- |
| R3 | Tên kiểu khác lộ trình (`ThemeColors`, `ThemeFonts`, `ThemeSpacing`, `SectionConfigMap`…) | Đổi tên thành `ThemeColorTokens`, `ThemeFontTokens`, `ThemeSpacingTokens`, `ThemeRadiusTokens`, `ThemeDecorationTokens`, `SectionConfig<T>`. Chưa có code ngoài `src/lib/template` dùng → không phá gì |
| R4 | `StoryItem` thiếu địa điểm, tên trường `text` khác lộ trình (`description`) | `StoryItem = { id, title, date?, description?, location?, photoId? }` |
| R5 | `BankAccount` dùng `qrPhotoId` – lộ trình gọi `qrImage` | Giữ `qrPhotoId` (ảnh nằm trong album thiệp, đi qua `/api/photos` có kiểm tra id – an toàn hơn đường dẫn ảnh tự do); ghi ánh xạ `qrImage ↔ qrPhotoId` trong SECTION_SYSTEM.md |
| R6 | Registry thiếu `version`, `preview`, danh sách section, hiệu ứng (lộ trình Phase 21) | `TemplateRegistryEntry` thêm `version`, `preview`, `sections`, `effects` – **sinh tự động** từ định nghĩa nên không lệch dữ liệu |

## 3. Trường có trong schema nhưng renderer hiện tại chưa làm được

Nếu để tự do, admin có thể đặt giá trị mà giao diện âm thầm bỏ qua.

| # | Trường | Hiện trạng | Quyết định @1 |
| --- | --- | --- | --- |
| R7 | `effects.reveal.heroSequence / onScroll = false` | CSS `.inv-seq` và `[data-reveal]` luôn chạy | **Dành sẵn**: validator chỉ chấp nhận `true` cho tới khi renderer hỗ trợ tắt (nới điều kiện sau không phá dữ liệu) |
| R8 | `sections[].style` (`background`, `paddingY`, `align`) | Renderer chưa đọc | Dành sẵn, tuỳ chọn; mặc định `{}` – không ảnh hưởng |
| R9 | `theme.ornament.enabled = false`, `theme.fonts`, `theme.spacing`, `theme.radius` | Chưa nối CSS (biến đề xuất trong `toProposedCssVars`) | Ghi rõ "chưa có tác dụng" trong THEME_SYSTEM.md; giá trị mặc định = giao diện hiện tại nên không có khác biệt khi nối |

## 4. Kiểm tra TypeScript ↔ tài liệu ↔ code hiện tại

| Hạng mục | Kết quả |
| --- | --- |
| Mọi trường trong TEMPLATE_SCHEMA.md có trong `schema.ts` và ngược lại | ✅ (sau R3–R6) |
| Danh sách section = mã nguồn `InvitationView` | ✅ 7 section, đúng thứ tự, đúng chữ tiêu đề |
| Giá trị hiệu ứng = `OPENINGS`, `PARTICLE_STYLES`, `HERO_STYLES`, `NAME_STYLES` | ✅ tái sử dụng kiểu từ `lib/invitation.ts`, không khai báo lại |
| Adapter đủ thông tin cho 42 mẫu | ✅ mọi trường của `TemplateTheme` (kể cả `flower`, `mono`) đều có chỗ trong schema |
| Adapter đủ thông tin cho thiệp cũ | ✅ `template`, `accent`, `effects`, `particles`, `rsvpEnabled`, `wishesEnabled` – đúng các cột renderer đang đọc |
| Kiểu trùng lặp | ✅ Không: `Family`, `OpeningStyle`… import từ `lib/invitation.ts` |
| Trường dư thừa | `TemplateMetadata.source` chỉ có `"ORIGINAL"` – giữ (dùng cho truy vết nguồn gốc khi có mẫu nhập từ nơi khác, theo quy tắc provenance) |
| Trường có thể gây breaking change | Ánh xạ `primary → --inv-accent`, `accent → --inv-gold` – cố định trong `toLegacyCssVars`, có kiểm tra tự động; đổi nghĩa = lên `@2` |

## 5. Quyết định đã chốt

- **Một nguồn sự thật:** `TEMPLATES` trong `lib/invitation.ts`. Registry mới (`lib/template/registry.ts`) **sinh từ** `TEMPLATES` qua adapter – không phải danh sách thứ hai. `getTemplate()` cũ giữ nguyên làm API của giao diện hiện tại (trả `TemplateTheme`), registry trả `TemplateDefinition`.
- **Mẫu dự phòng:** `minimal` (= `TEMPLATES[0]`, đúng như `getTemplate()` đang làm) – hằng `FALLBACK_TEMPLATE_ID`, có kiểm tra tự động hai nơi trùng nhau.
- Tên section giữ `events` (số nhiều, đúng dữ liệu `data.events`), không đổi thành `event` như ví dụ lộ trình.
