# Template Engine – Implementation Status

Cập nhật: 2026-10-09 · Kiểm tra: `npm run check:templates` (201 đạt) · `npx tsc --noEmit` (đạt) · `next build` (đạt) · so ảnh `playful-red` 6 kích thước (đạt).

## Checkpoint

| Checkpoint | Nội dung | Trạng thái |
| --- | --- | --- |
| **A** | Schema review + types + registry + adapter + resolver | ✅ DONE |
| **B** | Renderer đọc `TemplateDefinition` – chỉ `playful-red` | ✅ DONE – xem `CHECKPOINT_B_ANALYSIS.md` |
| **C** | Kiểm chứng playful-red: 5 kiểu mở, màu riêng, RSVP/lời chúc, sự kiện, album, thứ tự, animation, dữ liệu hỏng | ⛔ **BLOCKED** – mọi mục PASS, chỉ còn Docker ON/OFF chờ chạy `scripts/docker-engine-check.sh` trên máy chủ – xem `CHECKPOINT_C_ANALYSIS.md` |
| D | Kiểm chứng 3 mẫu (playful-red + cùng phong cách + khác phong cách) | ⏳ pending |
| E | Chuyển 42 mẫu theo lô | ⏳ pending |
| F | Admin quản lý mẫu | ⏳ pending |
| G | Story / Timeline / Bank / QR | ⏳ pending |
| H | Hiệu năng / bảo mật / triển khai | ⏳ pending |

## Phase

| Phase | Trạng thái | Ghi chú |
| --- | --- | --- |
| 4 – Review schema | ✅ completed | `SCHEMA_REVIEW.md`: 1 mâu thuẫn (thứ tự section), 4 lệch lộ trình, 3 trường dành sẵn – đã sửa types/tài liệu |
| 5 – Template contract | ✅ completed | `schema.ts`: TemplateDefinition, TemplateMetadata, ThemeDefinition, ThemeColor/Font/Spacing/Radius/DecorationTokens, SectionDefinition, SectionConfig, SectionStyle, EffectsDefinition, TemplateRegistry, StoryItem, BankAccount |
| 6 – Registry | ✅ completed | `registry.ts`, sinh từ `TEMPLATES` (một nguồn sự thật); `getTemplate()` cũ giữ nguyên cho giao diện |
| 7 – Legacy adapter | ✅ completed | 42 mẫu; `playful-red` khớp fixture viết tay; biến CSS khớp mã nguồn `InvitationView` |
| 8 – Resolution | ✅ completed | `resolve.ts`: mẫu lạ / hỏng → `minimal`, log server, không làm sập |
| 9 – Renderer integration | ✅ completed (playful-red) | Màu (`toLegacyCssVars`) + thứ tự/bật-tắt section (`getRenderableSections`) + tiêu đề; Hero/hiệu ứng giữ nguyên; cờ `WEBVL_TEMPLATE_ENGINE` (production mặc định tắt) |
| 10–11 – playful-red + so ảnh | 🟡 in progress | B + C: 29 ca ma trận OFF/ON, DOM thật, animation đang chạy, 10 ca dữ liệu hỏng – PASS; còn Docker |
| 12–14 – Section registry / thứ tự / bật-tắt | 🟡 in progress | Nối vào InvitationView cho playful-red (`renderSection` theo loại); registry component đầy đủ chưa làm |
| 15–18 – Theme / font / token / hiệu ứng runtime | ⏳ pending | Biến đề xuất có trong `toProposedCssVars`, chưa CSS nào đọc |
| 19–21 – Chuyển mẫu, registry cuối | ⏳ pending | `toRegistry()` đã sinh được nội dung cho `templates/index.json` (chưa ghi file) |
| 22–24 – Nhân bản, admin, data model | ⏳ pending | Hợp đồng trong `ADMIN_TEMPLATE_CONTRACT.md` |
| 25–27 – Story, Bank, tài nguyên | ⏳ pending | Kiểu dữ liệu đã có (`StoryItem`, `BankAccount`) |
| 28–36 | ⏳ pending | — |

## Blocked

- **C14 Docker ON/OFF**: máy phát triển không có Docker, SSH chưa có khoá. Cần chạy `bash /opt/webvl/src/scripts/docker-engine-check.sh <slug>` trên máy chủ sau khi deploy.

## Bảo đảm hiện tại

- Chỉ `/thiep/[slug]` (server) import `lib/template/layout`; `InvitationView` chỉ `import type` → engine không có trong `.next/static` (đã kiểm).
- Không sửa `families.tsx`, `art.tsx`, CSS, admin, `prisma/schema.prisma`, CSDL, `templates/index.json`. `InvitationView`: chỉ tách section vào `renderSection` + prop `layout` (ảnh giống hệt).
- Preview admin vẫn đi đường cũ (không được sửa admin ở B).
