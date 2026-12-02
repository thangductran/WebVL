# webvl-template@1 – Template Schema

Kiểu TypeScript: `src/lib/template/schema.ts` · kiểm tra: `src/lib/template/validate.ts` · ví dụ đầy đủ: `data/template-fixtures/playful-red.json`.

## Cấu trúc

```
TemplateDefinition
├── id          string   định danh ổn định (= Invitation.template), [a-z0-9-]
├── version     "webvl-template@1"
├── name        string   "Dễ thương – Đỏ"
├── family      Family   phong cách trình bày trong code (13 giá trị)
├── status      "draft" | "published" | "archived"
├── theme       ThemeDefinition      → THEME_SYSTEM.md
│   ├── colors   ThemeColorTokens      primary, secondary, onSecondary, accent, background, surface, text, muted, border?, wash[2], extra?
│   ├── fonts    ThemeFontTokens       heading, body, script   (khoá trong FONT_REGISTRY)
│   ├── spacing  ThemeSpacingTokens    sectionX, sectionY, content, element
│   ├── radius   ThemeRadiusTokens     sm, md, lg, full
│   └── ornament ThemeDecorationTokens style, enabled, config
├── sections    SectionDefinition[]   → SECTION_SYSTEM.md
│   └── { id, type, enabled, order, config: SectionConfig[type], style: SectionStyle }
├── settings    { familyOptions }     tuỳ chọn riêng phong cách (vd. mono)
├── effects     EffectsDefinition     opening, particles, hero, reveal, music
└── metadata    group, variant, description, source, derivedFrom?, tags?
```

Ví dụ rút gọn:

```json
{
  "id": "playful-red",
  "version": "webvl-template@1",
  "name": "Dễ thương – Đỏ",
  "family": "playful",
  "status": "published",
  "theme": { "colors": { "primary": "#c63a3a", "...": "..." }, "fonts": { "heading": "cormorant", "body": "be-vietnam", "script": "dancing" } },
  "sections": [{ "id": "hero", "type": "hero", "enabled": true, "order": 1, "config": {}, "style": {} }],
  "effects": { "opening": { "style": "envelope" }, "particles": { "style": "auto" } }
}
```

## Mở rộng không đổi version

Được thêm mà **vẫn là `@1`** (không phá dữ liệu cũ):

- khoá màu trong `theme.colors.extra`;
- khoá trong `ornament.config`, `settings.familyOptions`;
- trường **tuỳ chọn** mới ở `config` của một section (renderer phải có giá trị mặc định);
- section `type` mới (validator thêm vào `SECTION_TYPES`; mẫu cũ không có section đó vẫn hợp lệ);
- font mới trong `FONT_REGISTRY`.

Phải lên **`@2`**: đổi tên/xoá trường bắt buộc, đổi nghĩa một token (vd. `primary` không còn ánh xạ `--inv-accent`), đổi kiểu dữ liệu.

## Quy tắc kiểm tra (`validateTemplate`)

| Trường | Quy tắc |
| --- | --- |
| `id` | bắt buộc, `^[a-z0-9]+(-[a-z0-9]+)*$` |
| `version` | đúng `webvl-template@1` |
| `name` | chuỗi không rỗng |
| `family` | phải là phong cách có trong code (`TEMPLATES`) |
| `status` | `draft` / `published` / `archived` |
| `theme.colors.*` | 8 màu bắt buộc là hex `#rgb/#rrggbb/#rrggbbaa`; `border` tuỳ chọn; `wash` đúng 2 màu; `extra.*` là hex |
| `theme.fonts.*` | khoá phải có trong `FONT_REGISTRY` (font đã nạp) |
| `theme.spacing.*`, `theme.radius.*` | độ dài `0` hoặc số + `rem`/`px`/`em` |
| `theme.ornament` | `style` không rỗng, `enabled` boolean |
| `sections[].type` | thuộc `SECTION_TYPES` |
| `sections[].id` | hợp lệ, không trùng |
| `sections[].enabled` | boolean |
| `sections[].order` | số nguyên ≥ 1, không trùng |
| `sections[].config/style` | object |
| hero | đúng 1, luôn bật, đứng đầu |
| footer | tối đa 1, nếu có thì đứng cuối |
| `effects.*` | giá trị thuộc danh sách trong `lib/invitation.ts` (OPENINGS, PARTICLE_STYLES, HERO_STYLES, NAME_STYLES); `reveal.heroSequence/onScroll` = `true` (dành sẵn, @1 chưa hỗ trợ tắt); `music.showToggle` boolean; `music.trigger` = `auto` |
| `metadata` | `group`, `variant` bắt buộc |
| Dự phòng | mọi giá trị đọc từ CSDL đi qua adapter có mặc định (`parseEffects`, `getTemplate`) – xem LEGACY_TEMPLATE_ADAPTER.md |

## Trạng thái mẫu

| Trạng thái | Ý nghĩa | Hiện tại |
| --- | --- | --- |
| `draft` | đang soạn, chỉ admin thấy, không chọn được cho thiệp mới | chưa dùng |
| `published` | chọn được trong trình chỉnh sửa | cả 42 mẫu |
| `archived` | ẩn khỏi trình chọn; thiệp đang dùng **vẫn hiển thị bình thường** | chưa dùng |

Không bao giờ xoá/đổi `id` của mẫu đã có thiệp dùng (thiệp sẽ rơi về `minimal`).

## Registry `templates/index.json` (đề xuất – chưa ghi file)

```json
{
  "schema": "webvl-template@1",
  "templates": [
    {
      "id": "playful-red", "name": "Dễ thương – Đỏ", "family": "playful", "status": "published", "version": "webvl-template@1",
      "definition": "legacy",
      "preview": { "background": "#fff6f4", "primary": "#c63a3a", "secondary": "#c63a3a" },
      "sections": ["hero", "invitation", "events", "album", "rsvp", "wishes", "footer"],
      "effects": { "opening": "envelope", "particles": "auto" }
    }
  ]
}
```

- `definition: "legacy"` = định nghĩa sinh từ `TEMPLATES` qua adapter (42 mẫu hiện có).
- Mẫu tạo mới / nhân bản sau này: `definition: "templates/<id>.json"` hoặc bản ghi CSDL.
- `templateRegistry.toRegistry()` (`src/lib/template/registry.ts`) sinh đúng danh sách 42 mục từ định nghĩa – mọi trường (preview, sections, effects) suy ra, không nhập tay → không lệch. File `templates/index.json` **giữ nguyên rỗng** cho tới khi có renderer đọc nó (tránh hai nguồn sự thật).

## Registry & chọn mẫu (runtime – chưa nối giao diện)

| API | Trả về | Mẫu lạ |
| --- | --- | --- |
| `templateRegistry.getTemplate(id)` | `TemplateDefinition` chỉ đọc (đóng băng) | `undefined` |
| `templateRegistry.hasTemplate(id)` | boolean | `false` |
| `templateRegistry.listTemplates({ status? })` | danh sách theo thứ tự trình chọn | — |
| `templateRegistry.getTemplateFamily(id)` / `getTemplateTheme(id)` | `Family` / `ThemeDefinition` | `undefined` |
| `resolveTemplate(id)` | `{ template, usedFallback, reason, issues }` – bản sao sửa được | mẫu dự phòng `minimal` |
| `resolveInvitationTemplate(fields)` | như trên, kèm cấu hình riêng của thiệp | mẫu dự phòng `minimal` |

Nguồn sự thật duy nhất: `TEMPLATES` (`lib/invitation.ts`). `getTemplate()` cũ ở đó vẫn là API của giao diện hiện tại; registry sinh định nghĩa từ cùng dữ liệu.

Dự phòng (`FALLBACK_TEMPLATE_ID = "minimal"`, trùng `TEMPLATES[0]` – có kiểm tra tự động):

```
id yêu cầu ─► có trong registry? ─ không ─► minimal  (reason: unknown-template)
                    │ có
                    ▼
             validateTemplate ─ lỗi ─► minimal  (reason: invalid-template, issues ghi log server)
                    │ hợp lệ
                    ▼
                 dùng mẫu
```

Log chỉ gồm id và đường dẫn trường lỗi – không kèm dữ liệu thiệp; ở production chỉ log phía server.
