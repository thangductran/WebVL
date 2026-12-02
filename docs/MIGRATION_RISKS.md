# Migration Risks

Mục tiêu bất biến: **thiệp cũ → adapter → schema → UI phải giống hệt UI hôm nay.** Bảng dưới liệt kê chỗ có thể làm lệch kết quả hình ảnh và cách chặn.

| # | Rủi ro | Khả năng | Ảnh hưởng | Phòng tránh |
| --- | --- | --- | --- | --- |
| 1 | **Nhầm tên màu**: schema `primary` = `--inv-accent`, schema `accent` = `--inv-gold`. Ánh xạ sai → đổi màu toàn bộ thiệp | Trung bình | Cao | Ánh xạ chỉ nằm ở `toLegacyCssVars`; `check:templates` so với mã nguồn `InvitationView` cho 42 mẫu × có/không màu riêng (đã thử làm sai → 70 lỗi) |
| 2 | **Màu nhấn không hợp lệ**: renderer dùng thẳng `Invitation.accent`, adapter bỏ qua nếu không phải hex | Thấp | Thấp | CSDL chỉ nhận hex qua `parseContent` khi lưu; kiểm tra thiệp thật trong `check:templates`. Khi renderer dùng schema, giữ hành vi: không hex → màu mẫu |
| 3 | **Xoá/đổi id mẫu** → thiệp rơi về `minimal` | Thấp | Cao | Không xoá/đổi id mẫu có thiệp dùng; dùng `archived`. `data/templates.json` ghi số thiệp dùng mỗi mẫu |
| 4 | **Chữ trang trí trong Hero** ("Save the date", "Just married", "A love story", "Lễ thành hôn"…) nằm trong code theo family, không trong schema | — | Thấp | Cố ý: thuộc phong cách trình bày. Nếu sau này cho sửa → thêm `hero.config.labels` *tuỳ chọn*, mặc định = chữ hiện tại |
| 5 | **Token khoảng cách áp cứng**: `sectionY` = 4rem nhưng Hero/footer dùng `pt-14`, `py-14`, `pb-36`… | Cao nếu áp đồng loạt | Trung bình | Chỉ thay class loại **A** đã kiểm kê; giữ override theo section; so ảnh chụp trước/sau từng bước |
| 6 | **Đổi thứ tự section** phá hiệu ứng | Thấp | Trung bình | Hero luôn đầu (validator). `[data-reveal]` theo từng phần tử nên không phụ thuộc thứ tự. `.inv-seq` chỉ trong Hero |
| 7 | **Font theo mẫu**: thêm font làm nặng mọi trang | Trung bình | Trung bình (hiệu năng) | Chỉ khoá trong `FONT_REGISTRY`; font riêng thiệp nạp ở layout `/thiep`; giữ `display: swap` + subset vietnamese |
| 8 | **Hạt rơi `auto`** phụ thuộc family + hoa | Thấp | Thấp | Schema lưu `"auto"`, không lưu kết quả đã suy; `resolveParticle` vẫn là nguồn duy nhất |
| 9 | **Cột cũ `particles`** vẫn được `saveInvitation` ghi | — | Thấp | Giữ ghi cho tới khi bỏ hẳn; adapter dùng nó làm dự phòng như `readEffects` |
| 10 | **Danh sách phong cách nền đậm / chữ viết tay** (`DEEP_FAMILIES`, `SCRIPT_FAMILIES`) là code | — | — | Cố ý: thuộc family. Schema không trùng lặp để tránh hai nguồn sự thật |
| 11 | **Story / Bank** cần dữ liệu mới | — | — | Cột JSON mới mặc định `[]`; thiệp cũ không có section → không đổi giao diện. Bank là dữ liệu tài chính: chỉ hiện trên thiệp đã xuất bản, không ghi log |
| 12 | **Hai nguồn sự thật** (`TEMPLATES` và `templates/index.json`) | Trung bình | Trung bình | `templates/index.json` giữ rỗng cho tới khi renderer đọc nó; registry sinh bằng `toRegistry()` từ `TEMPLATES` |
| 13 | **Thiếu so sánh hình ảnh** – kiểm tra hiện tại chỉ ở mức dữ liệu/biến CSS | — | — | Phase renderer: ảnh chụp 42 mẫu × 6 kích thước trước/sau, so khác biệt pixel |

## Những gì phase này KHÔNG thay đổi

- `InvitationView`, `families.tsx`, `art.tsx`, `openings.tsx`, CSS – không sửa.
- `prisma/schema.prisma`, CSDL – không sửa, không ghi.
- `templates/index.json` – không sửa.
- Không component nào import `src/lib/template/*` → bundle trang thiệp không đổi.
