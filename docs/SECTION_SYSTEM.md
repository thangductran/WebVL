# Section System

Kiểu: `SectionDefinition`, `SectionConfigMap` trong `src/lib/template/schema.ts` · mặc định: `DEFAULT_SECTIONS` trong `defaults.ts`.

```json
{ "id": "events", "type": "events", "enabled": true, "order": 30, "config": { "...": "..." }, "style": {} }
```

| Trường | Ý nghĩa |
| --- | --- |
| `type` | component sẽ vẽ section |
| `config` | hành vi + chữ của section (tiêu đề, có lịch không, bố cục album…) |
| `style` | override hình ảnh cấp section bằng **lựa chọn có tên** (`background`, `paddingY`, `align`) – không chứa CSS thô |
| `enabled`, `order` | bật/tắt, thứ tự |

## Kiểm kê từ mã nguồn (`components/invitation/invitation-view.tsx`)

Thứ tự hiện tại cố định. "Configurable" = hôm nay admin đổi được gì.

| Section | Có sẵn | Configurable (hôm nay) | Reorderable | Enable/Disable | Ghi chú mã nguồn |
| --- | --- | --- | --- | --- | --- |
| `hero` | ✅ | kiểu ảnh (`effects.hero`), kiểu chữ tên (`effects.names`), mẫu | ❌ luôn đầu | ❌ | `<Hero>` – switch 13 family trong `families.tsx`; chữ trang trí riêng từng family |
| `invitation` (lời mời + nhà trai/nhà gái) | ✅ | nội dung (message, gia đình) | ❌ | ❌ (đoạn rỗng tự ẩn) | tiêu đề cố định "Trân trọng báo tin / Lễ thành hôn" |
| `events` | ✅ | nội dung sự kiện | ❌ | tự ẩn khi không có sự kiện | gồm `EventCalendar` (lịch + **đếm ngược** cho sự kiện đầu) và `EventCard` (giờ, âm lịch, địa điểm, **bản đồ nhúng**, nút chỉ đường) |
| `album` | ✅ | ảnh, ảnh cover | ❌ | tự ẩn khi không có ảnh | `AlbumViewer layout="grid"` + lightbox |
| `rsvp` | ✅ | ✅ `rsvpEnabled` | ❌ | ✅ | `RsvpForm`, xem trước không gửi |
| `wishes` | ✅ | ✅ `wishesEnabled` | ❌ | ✅ | `WishBook` |
| `footer` | ✅ | — | ❌ luôn cuối | ❌ | "Cảm ơn bạn!", tên, dòng studio |

Không phải section trong dòng nội dung (là **lớp phủ / hiệu ứng** → `effects`):

| Thành phần | Có sẵn | Cấu hình | Ghi chú |
| --- | --- | --- | --- |
| Màn mở thiệp | ✅ | 6 kiểu (`none` = tắt) | `openings.tsx`, chỉ khi xem thật hoặc "Phát lại hiệu ứng" |
| Hạt rơi | ✅ | 10 kiểu (`auto`, `none`) | `effects.tsx` |
| Nút nhạc | ✅ | tự hiện khi có nhạc | `invitation-view.tsx`, góc dưới phải |

Kết luận kiểm kê: "Wedding date", "Countdown", "Location/Map" **không** là section riêng – chúng nằm trong `events`. Schema giữ nguyên gộp này (`events.config.calendar/countdown/map`) để không đổi giao diện; tách riêng là việc của phase sau nếu cần.

## Config mặc định (= chữ và hành vi hiện tại)

| type | config |
| --- | --- |
| `hero` | `{}` |
| `invitation` | `eyebrow: "Trân trọng báo tin"`, `title: "Lễ thành hôn"`, `showFamilies: true` |
| `events` | `eyebrow: "Thời gian · Địa điểm"`, `title: "Sự kiện cưới"`, `calendar: "first-event"`, `countdown: true`, `map: "embed"`, `hideWhenEmpty: true` |
| `album` | `eyebrow: "Album"`, `title: "Khoảnh khắc của chúng mình"`, `layout: "grid"`, `hideWhenEmpty: true` |
| `rsvp` | `eyebrow: "RSVP"`, `title: "Xác nhận tham dự"` |
| `wishes` | `eyebrow: "Guestbook"`, `title: "Sổ lời chúc"` |
| `footer` | `thanks: "Cảm ơn bạn!"`, `showNames: true`, `showCredit: true` |

## Quy tắc sắp xếp

- `hero` đúng 1, luôn bật, `order` nhỏ nhất (màn mở thiệp và hiệu ứng `.inv-seq` giả định hero ở đầu).
- `footer` tối đa 1, `order` lớn nhất.
- Các section khác đổi chỗ tự do. Hiện dần khi cuộn (`[data-reveal]` + IntersectionObserver) hoạt động theo từng phần tử nên không phụ thuộc thứ tự.
- `order` là số nguyên duy nhất. Mặc định đánh cách 10 (hero 10 … footer 70) để chèn section mới vào giữa (story 35, bank 65) không phải đánh số lại.
- Một nơi duy nhất quyết định thứ tự: `getRenderableSections()` (`src/lib/template/sections.ts`) – lọc section bật, sắp theo `order`, bỏ loại chưa hỗ trợ (ghi log, không làm sập trang). Section tắt không xuất hiện → renderer không tạo khung rỗng.
- Nhạc, hạt rơi, màn mở **không phải section** – bật/tắt qua `effects` (vd. `opening: none`, `particles: none`); nhạc chỉ hiện khi thiệp có file nhạc.

## Section dự kiến – chỉ hợp đồng, chưa có giao diện

Nội dung thuộc **dữ liệu thiệp**, section chỉ cấu hình cách hiển thị (khác ví dụ "items trong section" của yêu cầu – lý do: một thiệp đổi mẫu không được mất câu chuyện / tài khoản).

### Story (gồm cả "Timeline")

```json
{ "id": "story", "type": "story", "enabled": true, "order": 35,
  "config": { "eyebrow": "Our story", "title": "Chuyện chúng mình", "layout": "timeline", "hideWhenEmpty": true }, "style": {} }
```

Nội dung: `StoryItem[]` = `{ id, title, date?, description?, location?, photoId? }` (ảnh lấy trong album thiệp, đi qua `/api/photos` – không nhận đường dẫn ảnh tự do). `layout: "timeline" | "cards"` – "Timeline" là một bố cục của Story, không phải section riêng.

### Bank / QR mừng cưới

```json
{ "id": "bank", "type": "bank", "enabled": true, "order": 65,
  "config": { "eyebrow": "Gửi quà mừng", "title": "Hộp mừng cưới", "showQr": true, "allowCopy": true, "hideWhenEmpty": true }, "style": {} }
```

Nội dung: `BankAccount[]` = `{ id, owner: groom|bride|couple, bankName, bankBin?, accountNumber, accountName, qrPhotoId? }` (`qrPhotoId` = "qrImage" trong lộ trình). Chỉ thông tin hiển thị cho khách – không lưu mật khẩu, khoá API, token. `showQr` dùng VietQR khi có `bankBin`, nếu không dùng ảnh QR tải lên. Đây là dữ liệu tài chính cá nhân → phase triển khai cần: chỉ hiện trên thiệp đã xuất bản, không lập chỉ mục (`noindex` đã có), không ghi log.

Lưu trữ Story/Bank (phase sau): cột JSON mới trên `Invitation`, mặc định `[]` → thiệp cũ không có section đó, giao diện không đổi.
