# Legacy Template Adapter

Mã: `src/lib/template/legacy-adapter.ts` · kiểm thử: `npm run check:templates` (`scripts/check-templates.ts`).

Mục tiêu: biểu diễn **42 mẫu hiện có** và **mọi thiệp đã lưu** bằng `webvl-template@1` mà không đổi CSDL, không đổi giao diện.

```
Invitation (cột cũ)                 TEMPLATES (lib/invitation.ts)
        │                                     │
        └──────── LegacyTemplateAdapter ──────┘
                          │
                          ▼
                 TemplateDefinition  ──validateTemplate()──▶ hợp lệ
                          │
                          ▼  (phase sau)
                 renderer → UI hiện tại (giống hệt)
```

## Interface

```ts
type LegacyInvitationTemplateFields = {
  template: string; accent: string | null; effects: string /* JSON thô */;
  particles: boolean; rsvpEnabled: boolean; wishesEnabled: boolean;
};

interface LegacyTemplateAdapter {
  fromTemplateId(id: string): TemplateDefinition;             // cấp mẫu
  fromInvitation(inv: LegacyInvitationTemplateFields): TemplateDefinition; // cấu hình hiệu lực của 1 thiệp
  listTemplates(): TemplateDefinition[];                       // 42 mẫu
  toRegistry(): TemplateRegistry;                              // đề xuất templates/index.json
}
```

## Quy tắc chuyển đổi (khớp đúng cách renderer đang đọc)

| Đầu vào cũ | Kết quả | Khớp với |
| --- | --- | --- |
| `template` | `getTemplate(id)` → id, name, family, metadata; **id lạ → `minimal`** | `getTemplate()` |
| `TemplateTheme.accent/deep/onDeep/gold/bg/surface/ink/muted/wash` | `colors.primary/secondary/onSecondary/accent/background/surface/text/muted/wash` | object `style` trong `InvitationView` |
| `Invitation.accent` (#rrggbb) | chỉ ghi đè `colors.primary` | `"--inv-accent": data.accent ?? theme.accent` |
| `TemplateTheme.flower` | `theme.ornament.config.flower` | `FlowerCluster` (Màu nước) |
| `TemplateTheme.mono` | `settings.familyOptions.mono` | Hero Điện ảnh (`grayscale`) |
| `Invitation.effects` (JSON) + `particles` | `effects.opening/particles/hero` | `readEffects()` → `parseEffects(json, { ...DEFAULT_EFFECTS, particle: particles ? "auto" : "none" })` |
| — | `effects.reveal`, `effects.music` = hành vi cố định hiện tại | `invitation-view.tsx` |
| `rsvpEnabled`, `wishesEnabled` | `sections.rsvp/wishes.enabled` | điều kiện `data.rsvpEnabled && …` |
| — | các section khác: `DEFAULT_SECTIONS` (thứ tự + chữ hiện tại) | `invitation-view.tsx` |
| — | font/khoảng cách/bo góc: `DEFAULT_*` | `layout.tsx`, class Tailwind hiện tại |

Dữ liệu hỏng được xử lý **giống renderer**: JSON hỏng → mặc định; giá trị hiệu ứng lạ → dự phòng; màu nhấn không phải hex → bỏ qua (CSDL chỉ chứa hex đã kiểm tra khi lưu – xem MIGRATION_RISKS.md #2).

## Tương thích ngược

Bảo đảm cần giữ: **Thiệp cũ → adapter → schema → UI hiện tại = y hệt UI hôm nay.**

Đã kiểm chứng tự động (không cần UI):
- 42 mẫu × {không màu riêng, có màu riêng}: `toLegacyCssVars(adapter)` **bằng đúng** bộ biến mà `InvitationView` đặt – kiểm tra đọc **trực tiếp mã nguồn** `invitation-view.tsx` (nếu ai đổi ánh xạ ở component, kiểm tra báo lỗi; đã thử cố ý làm sai → 70 lỗi).
- Mọi thiệp thật trong `prisma/dev.db` qua adapter đều hợp lệ và giữ đúng id mẫu.

Chưa kiểm chứng (phase renderer): so ảnh chụp trước/sau ở 6 kích thước màn hình.

Không có gì ghi vào CSDL; `templates/index.json` không bị đổi.

## Kế hoạch kiểm thử (đã hiện thực trong `scripts/check-templates.ts`, 181 kiểm tra cùng registry/resolver)

| Nhóm | Ca |
| --- | --- |
| Toàn bộ mẫu | 42 mẫu hợp lệ, id không trùng, đủ số lượng |
| Mẫu tham chiếu | `playful-red` khớp fixture viết tay `data/template-fixtures/playful-red.json` |
| Cùng phong cách | `watercolor-sakura` vs `watercolor-sage`: cùng family + section, khác màu và hoa (phong cách `playful` chỉ có 1 bản màu nên dùng Màu nước) |
| Khác phong cách | `cinema-noir` có `mono`; `playful-red` không |
| Thiệp có hiệu ứng | đọc đủ 4 hiệu ứng; màu riêng chỉ đổi `primary`; tắt RSVP → section tắt; vẫn hợp lệ |
| Dữ liệu cũ | `particles=false` + `effects="{}"` → hạt rơi tắt; JSON hỏng → mặc định; giá trị lạ → dự phòng; id mẫu lạ → `minimal`; màu sai định dạng bị bỏ qua |
| Validator | bắt: trùng thứ tự, hero không đầu, tắt hero, màu sai, family lạ, font chưa nạp, loại section lạ, `enabled` không phải boolean, sai version |
| CSDL thật | mỗi thiệp hợp lệ, giữ id mẫu (chỉ đọc) |
