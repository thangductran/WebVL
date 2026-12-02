# Admin Template Contract

Chỉ là hợp đồng – **chưa có giao diện**. Admin hiện tại: `/admin/thiep` (danh sách + tạo thiệp), `/admin/thiep/[id]` (trình chỉnh sửa 5 tab, xem trước khung điện thoại). Mẫu hiện là code, admin chỉ *chọn* mẫu cho thiệp.

## Hai tầng cấu hình

| Tầng | Lưu ở (đề xuất) | Ai sửa | Ví dụ |
| --- | --- | --- | --- |
| **Mẫu** (`TemplateDefinition`) | 42 mẫu cũ: sinh từ `TEMPLATES` (chỉ đọc). Mẫu mới/nhân bản: bảng `Setting` có sẵn (khoá `template.<id>`, giá trị JSON) hoặc `templates/<id>.json` – không thêm bảng mới trừ khi cần lọc/truy vấn phức tạp | admin, trang "Quản lý mẫu" | bản màu, font, thứ tự section mặc định |
| **Thiệp** (override) | cột JSON mới trên `Invitation`, mặc định `{}` | admin, trình chỉnh sửa thiệp | màu nhấn (đã có cột `accent`), hiệu ứng (đã có `effects`), bật/tắt RSVP/lời chúc (đã có), thứ tự section riêng |

Cấu hình hiệu lực của thiệp = mẫu ⊕ override thiệp (override thắng). Thiệp cũ: override rỗng + các cột hiện có → `LegacyTemplateAdapter.fromInvitation()`.

## Thao tác quản lý mẫu

| Thao tác | Đầu vào | Kết quả | Ràng buộc |
| --- | --- | --- | --- |
| List | lọc theo `status`, `family` | `TemplateRegistryEntry[]` | thiệp mới chỉ chọn `published` |
| Get | `id` | `TemplateDefinition` | id lạ → lỗi (không âm thầm về `minimal` trong admin) |
| Create | `family`, tên | mẫu `draft` với mặc định của family | `validateTemplate` phải đạt |
| Duplicate | `id` nguồn, tên mới | bản sao `draft`, `metadata.derivedFrom = <id nguồn>`, id mới | mẫu cũ (`definition: "legacy"`) nhân bản được, bản gốc không sửa |
| Edit | `id`, patch (theme / sections / effects / settings) | mẫu đã lưu | chỉ `draft` hoặc mẫu tự tạo; mẫu legacy chỉ đọc |
| Preview | `TemplateDefinition` chưa lưu + dữ liệu mẫu hoặc 1 thiệp | khung điện thoại (dùng lại `InvitationView mode="preview"`) | không ghi CSDL |
| Publish / Unpublish | `id` | `published` ↔ `draft` | publish yêu cầu validate đạt |
| Archive | `id` | `archived` – ẩn khỏi trình chọn | thiệp đang dùng vẫn hiển thị |
| Sort | danh sách `id` | thứ tự trong trình chọn mẫu | — |
| Delete | `id` | xoá | chỉ khi **không thiệp nào dùng** và không phải mẫu legacy; nếu có thiệp dùng → gợi ý Archive |

## Trình chỉnh sửa mẫu / thiệp cần làm được

| Khả năng | Trường schema | Ghi chú |
| --- | --- | --- |
| Bật/tắt section | `sections[].enabled` | hero luôn bật |
| Đổi thứ tự | `sections[].order` | kéo thả (dnd-kit đã có); hero đầu, footer cuối |
| Đổi chữ tiêu đề section | `sections[].config.eyebrow/title` | mặc định = chữ hiện tại |
| Đổi màu | `theme.colors.*` | dùng lại ô chọn màu "Màu nhấn" đang có cho `primary` |
| Đổi font | `theme.fonts.*` | chọn trong `FONT_REGISTRY`, không gõ tự do |
| Đổi nền / hoạ tiết | `sections[].style.background`, `theme.ornament.enabled` | lựa chọn có tên |
| Hiệu ứng | `effects.*` | dùng lại nhóm "Hiệu ứng chuyển động" đang có |
| Quản lý ảnh | album thiệp (đã có) | ảnh thuộc thiệp, không thuộc mẫu |
| Xem trước | `InvitationView mode="preview"` | đã có, kèm "Phát lại hiệu ứng" |

## Quyền và an toàn

- Mọi thao tác: Server Action có `requireAdmin()` (như hiện tại).
- Validate phía server bằng `validateTemplate` trước khi lưu; client chỉ để báo lỗi sớm.
- Không cho nhập CSS/HTML tự do (schema không có trường đó).
