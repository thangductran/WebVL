# WebVL Template Engine – tổng quan

Trạng thái: **thiết kế (contract) – chưa nối vào giao diện.** Không component nào import `src/lib/template/*`; thiệp đang chạy giữ nguyên hành vi.

## Mô hình

```
Mẫu (TemplateDefinition, webvl-template@1)
 = Phong cách trình bày (code: Family → Hero, hoạ tiết, kiểu tên, màn mở nền đậm)
 + Cấu hình (dữ liệu):
     theme     – màu, font, khoảng cách, bo góc, hoạ tiết
     sections  – loại, bật/tắt, thứ tự, config, style
     effects   – mở thiệp, hạt rơi, ảnh/tên đầu thiệp, hiện dần, nhạc
     settings  – tuỳ chọn riêng phong cách
     metadata
```

Không biến Hero thành JSON/HTML: 13 bố cục Hero vẫn là component trong `components/invitation/families.tsx`. Schema chỉ *chọn* phong cách và *cấu hình* phần còn lại.

**Mẫu quyết định CÁCH hiển thị · dữ liệu thiệp quyết định NỘI DUNG.** Tên, sự kiện, ảnh, nhạc, câu chuyện, tài khoản mừng cưới thuộc dữ liệu thiệp – không nằm trong mẫu.

## Luồng dữ liệu (đích đến)

```
Invitation (CSDL, cột cũ)
   │  LegacyTemplateAdapter.fromInvitation()        ← đã có (phase này)
   ▼
TemplateDefinition (cấu hình hiệu lực của thiệp)
   │  validateTemplate()                            ← đã có
   │  toLegacyCssVars() / toProposedCssVars()        ← đã có
   ▼
Template Renderer → sections theo order → Section components   ← phase sau
   ▼
InvitationView hiện tại (Hero theo family, section dùng chung)
```

Phase này dừng ở dòng "← đã có": adapter biểu diễn được cả 42 mẫu và mọi thiệp cũ, kiểm chứng tự động rằng biến CSS sinh ra **giống hệt** những gì `InvitationView` đang đặt.

## Thành phần

| File | Vai trò |
| --- | --- |
| `src/lib/template/schema.ts` | Kiểu dữ liệu: `TemplateDefinition`, `ThemeDefinition`, `SectionDefinition`, `EffectsDefinition`, `TemplateMetadata`, registry, `StoryItem`, `BankAccount`, `FONT_REGISTRY` |
| `src/lib/template/defaults.ts` | Giá trị mặc định = giao diện hiện tại (section, font, khoảng cách, bo góc, hiệu ứng) |
| `src/lib/template/legacy-adapter.ts` | `LegacyTemplateAdapter` – 42 mẫu + thiệp cũ → schema |
| `src/lib/template/validate.ts` | `validateTemplate()` – không thêm thư viện |
| `src/lib/template/css-vars.ts` | Theme → biến `--inv-*` hiện có + biến mới đề xuất |
| `src/lib/template/registry.ts` | `templateRegistry` – getTemplate / hasTemplate / listTemplates / getTemplateFamily / getTemplateTheme / toRegistry (sinh từ `TEMPLATES`) |
| `src/lib/template/resolve.ts` | `resolveTemplate`, `resolveInvitationTemplate` – tìm → kiểm tra → dự phòng `minimal` |
| `src/lib/template/sections.ts` | `getRenderableSections` – lọc section bật, sắp theo order, bỏ loại chưa hỗ trợ |
| `data/template-fixtures/playful-red.json` | Biểu diễn kỳ vọng của mẫu tham chiếu (viết tay) |
| `scripts/check-templates.ts` | `npm run check:templates` – 181 kiểm tra |

## Tài liệu chi tiết

- [TEMPLATE_SCHEMA.md](TEMPLATE_SCHEMA.md) – trường, quy tắc kiểm tra, registry, trạng thái
- [SECTION_SYSTEM.md](SECTION_SYSTEM.md) – section hiện có (từ mã nguồn), Story / Bank
- [THEME_SYSTEM.md](THEME_SYSTEM.md) – token màu/font/khoảng cách/bo góc/hoạ tiết, hiệu ứng
- [THEME_TOKEN_MIGRATION.md](THEME_TOKEN_MIGRATION.md) – ánh xạ `--inv-*`, kiểm kê giá trị viết cứng
- [LEGACY_TEMPLATE_ADAPTER.md](LEGACY_TEMPLATE_ADAPTER.md) – adapter, tương thích ngược, kế hoạch kiểm thử
- [ADMIN_TEMPLATE_CONTRACT.md](ADMIN_TEMPLATE_CONTRACT.md) – hợp đồng cho trang quản trị
- [MIGRATION_RISKS.md](MIGRATION_RISKS.md) – rủi ro thay đổi giao diện và cách tránh
- [SCHEMA_REVIEW.md](SCHEMA_REVIEW.md) – kết quả rà soát schema (Phase 4)
- [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) – tiến độ theo checkpoint

## Thứ tự triển khai đề xuất (phase sau, chờ xác nhận)

1. Renderer đọc `TemplateDefinition` cho **thứ tự + bật/tắt section** và biến `--inv-*` (qua `toLegacyCssVars`) – thiệp cũ đi qua adapter → ảnh chụp trước/sau phải trùng khớp.
2. Mẫu tham chiếu `playful-red` + kiểm tra hình ảnh 1920/1440/1280/390/375/360.
3. Lưu override theo thiệp (cột JSON mới, mặc định rỗng = như cũ).
4. Admin: bật/tắt, sắp xếp section, đổi font.
5. Section mới Story, Bank/QR.
