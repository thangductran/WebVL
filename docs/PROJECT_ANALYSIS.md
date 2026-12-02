# WebVL – Phân tích dự án (Phase 0)

Ngày phân tích: 2026-10-08 · Phạm vi: mã nguồn WebVL và 42 mẫu thiệp tự viết.
`chungdoi_templates/` là dữ liệu tham khảo bên ngoài – **không** phải nguồn thiết kế và không vào production (xem mục 11).

Danh sách mẫu chi tiết: [`data/templates.json`](../data/templates.json) (sinh tự động từ `src/lib/invitation.ts`).

---

## 1. Frontend framework

| Thành phần | Phiên bản / ghi chú |
| --- | --- |
| Next.js | 15.5.27, App Router, Server Components + Server Actions |
| React | 19 (bản đi kèm Next; dùng `unstable_ViewTransition` qua `src/lib/view-transition.ts`) |
| Styling | Tailwind CSS 4 (`@theme`, `@utility`, `@custom-variant`) + CSS thuần trong `src/app/globals.css` |
| Font | `next/font/google`: Cormorant Garamond (display), Be Vietnam Pro (body), Dancing Script (script) – nạp toàn cục ở `src/app/layout.tsx` |
| Thư viện UI | dnd-kit (kéo thả ảnh), qrcode (QR link thiệp). Không dùng GSAP/Swiper/AOS – animation là CSS + IntersectionObserver |

## 2. Backend

- Cùng ứng dụng Next.js: **Server Actions** (`src/app/actions/*.ts`) cho thao tác form, **Route Handlers** (`src/app/api/**/route.ts`) cho upload và phục vụ file.
- CSDL: **Prisma 6 + SQLite** (`prisma/schema.prisma`, file `dev.db`).
- Xác thực: JWT HS256 (jose) trong cookie `nx_session` (httpOnly, sameSite=lax, secure ở production); mật khẩu bcrypt; mọi thao tác admin gọi `requireAdmin()`.
- Xử lý ảnh: sharp → WebP 480/960/1600/2400 px.

## 3. Mẫu thiệp hiện tại nằm ở đâu

Mẫu **không** phải file HTML/thư mục riêng – là **dữ liệu + component** trong code:

| Lớp | File | Vai trò |
| --- | --- | --- |
| Danh mục mẫu | `src/lib/invitation.ts` → `TEMPLATES` | 42 mẫu = 13 *phong cách* (`Family`) × *bản màu*. Hàm `family(fam, group, description, basePalette, variants[])` sinh từng mẫu |
| Bố cục theo phong cách | `src/components/invitation/families.tsx` | `Hero` (switch theo family), `Names`, `SectionTitle`/`TitleMark`, `EnvelopeDecor`, `EnvelopeMark` |
| Hoạ tiết | `src/components/invitation/art.tsx`, `ornaments.tsx` | SVG inline vẽ riêng (Damask, PorcelainRing, Wildflowers, Lantern, FilmStrip, TileBand…) – không có file ảnh trang trí |
| Khung thiệp | `src/components/invitation/invitation-view.tsx` | Thứ tự section cố định, dùng chung mọi mẫu |
| Màn mở thiệp | `src/components/invitation/openings.tsx` | 5 kiểu: phong bì, rèm, cổng, sách, cuộn thư |
| Hiệu ứng | `effects.tsx`, `hero-photo.tsx`, `event-calendar.tsx` | Hạt rơi, ảnh đầu thiệp, lịch + đếm ngược |
| CSS | `src/app/globals.css` (khoảng dòng 29–755) | Biến `--inv-*`, lớp `.inv-*`, `.env-*`, `.cur-*`, `.gate-*`, `.book-*`, `.scr-*`, keyframes |
| `templates/index.json` | `{"schema":"webvl-template@1","templates":[]}` | Chỗ dành sẵn cho engine – chưa được code nào đọc |

## 4. Mẫu được hiển thị thế nào

```
/thiep/[slug] (page.tsx, server)
  └─ loadInvitationView(slug)          src/lib/invitations.ts – Prisma → InvitationView
       └─ <InvitationView data guest wishes mode="live">     client component
            ├─ theme = getTemplate(data.template)  → đặt biến CSS --inv-bg/-surface/-ink/-muted/-accent/-deep/-on-deep/-gold/-wash1/-wash2
            ├─ <Hero>              switch(theme.family) – 13 bố cục
            ├─ Lời mời + Families  (cố định)
            ├─ Sự kiện             EventCalendar (lịch + đếm ngược) + EventCard (giờ, địa điểm, bản đồ iframe)
            ├─ Album               AlbumViewer (grid, lightbox)
            ├─ RSVP                nếu rsvpEnabled
            ├─ Sổ lời chúc         nếu wishesEnabled
            ├─ Footer
            ├─ <Particles>         theo effects.particle (auto → theo family)
            ├─ <Opening>           theo effects.opening (khi live hoặc "Phát lại hiệu ứng")
            └─ Nút nhạc            nếu có musicUrl
```

Màu đi qua **biến CSS** nên mọi component dùng `bg-inv-*`/`text-inv-*` (Tailwind `@theme inline`) – đây đã là một *theme token system* sơ khai. Bố cục thì **hard-code theo family** trong các `switch`.

## 5. Data model

```
Invitation   id, slug, template (id mẫu), accent?, published,
             groomName, brideName, groomFamily, brideFamily, message,
             events (JSON: [{title, date, time, lunar, venue, address, mapUrl}]),
             albumId → Album (category "invitation") → Photo[],
             musicFile?, rsvpEnabled, wishesEnabled,
             particles (cũ, giữ để tương thích), effects (JSON: {opening, particle, hero, names}),
             rsvps → Rsvp[], wishes → Wish[]
Setting      key/value (nhắc dọn dẹp, ảnh bìa trang chủ)
```

- Nội dung đám cưới **đã tách khỏi mẫu**: component nhận `InvitationView` (tên, sự kiện, ảnh, nhạc…) – không có tên cô dâu/chú rể hard-code. Ngoại lệ: các nhãn trang trí cố định trong `Hero` ("Save the date", "A love story", "Lễ thành hôn"…).
- Chưa có: câu chuyện/timeline tình yêu, thông tin ngân hàng/QR mừng cưới, thứ tự/bật-tắt section tuỳ ý, font tuỳ chọn.

## 6. Upload / lưu trữ tài nguyên

| Loại | Đường đi | Lưu ở |
| --- | --- | --- |
| Ảnh | `POST /api/admin/albums/[id]/photos` (XHR có % + tốc độ) → sharp kiểm tra định dạng, tạo 4 bản WebP + blur | `STORAGE_DIR/photos/<uuid>/{480,960,1600,2400}.webp`; phục vụ qua `/api/photos/[id]/[size]` (cache 1 năm, immutable) |
| Nhạc | `POST /api/admin/invitations/[id]/music` (≤ 15 MB, mp3/m4a/aac/ogg) | `STORAGE_DIR/music/<uuid>.<ext>`; phục vụ qua `/api/music/[file]` (hỗ trợ Range) |
| Hoạ tiết mẫu | Không có file – SVG trong code | — |
| Ảnh bìa trang chủ | Chọn từ album (Setting `cover.<slug>`) hoặc `public/images/categories/*.jpg` | — |

## 7. Admin tạo / sửa mẫu

- **Mẫu là code** – admin **không** tạo/sửa/nhân bản mẫu được; thêm mẫu = thêm bản màu vào `TEMPLATES` hoặc thêm `Family` + nhánh `Hero`/`EnvelopeDecor`/`EnvelopeMark`/`TitleMark` + hoạ tiết.
- Admin tạo/sửa **thiệp**: `/admin/thiep` (danh sách + tạo), `/admin/thiep/[id]` (trình chỉnh sửa 5 tab: Nội dung, Ảnh & nhạc, Chia sẻ · QR, Khách xác nhận, Lời chúc). Lưu bằng Server Action `saveInvitation` (kiểm tra bằng `parseContent`).
- Dọn dẹp thiệp cũ: `/admin/don-dep`.

## 8. Người dùng chọn mẫu thế nào

- Chỉ admin chọn: lúc tạo (`<select>` nhóm theo phong cách) và trong tab Nội dung (thẻ phong cách + ô màu từng bản màu; màu nhấn tuỳ chỉnh; nhóm *Hiệu ứng chuyển động*).
- Khách chỉ xem thiệp đã xuất bản qua link `/thiep/<slug>?khach=<tên>`.

## 9. Xem trước

- Trong trình chỉnh sửa: cùng component `<InvitationView mode="preview">` trong khung điện thoại 390×760, cập nhật theo state chưa lưu; nút **Phát lại hiệu ứng** (remount + `playIntro`); đổi kiểu mở → tự phát lại; đổi mẫu → hiệu ứng lật.
- Thiệp nháp: admin mở `/thiep/<slug>` vẫn xem được kèm dòng "Bản nháp"; khách nhận 404.

## 10. Build / deploy

- Build: `npm run build` (`next build`), `postinstall` chạy `prisma generate`.
- Production: Docker (`Dockerfile`, Node 20 bookworm) trên VPS NAT; dữ liệu ở volume `/data` (`dev.db`, `storage/`); Cloudflare Tunnel (`cloudflared`, `--network host`) cho domain `ngocxinh.com`.
- Cập nhật: `scripts/deploy.ps1` (Windows) → đóng gói **danh sách cho phép** → `scp` → `scripts/redeploy.sh` trên máy chủ (build song song, sao lưu `dev.db`, thay container, kiểm tra, tự quay lại bản cũ nếu lỗi). Chi tiết: `docs/deployment.md` mục 10.

## 11. Loại trừ `chungdoi_templates/` khỏi production

| Đường đi | Biện pháp | Kiểm chứng |
| --- | --- | --- |
| `scripts/deploy.ps1` | Đổi từ "đóng gói `.` trừ X" sang **danh sách cho phép** (Dockerfile, package*, config, `prisma/schema.prisma`, `prisma/seed.mjs`, `public`, `scripts`, `src`, `templates`) | Chạy thử: 154 file / 625 KB, 0 file `chungdoi_templates` |
| Docker image (`COPY . .`) | Thêm vào `.dockerignore` | Trên máy chủ, ngữ cảnh build chỉ là gói ở trên |
| Tailwind 4 tự dò class | Thêm vào `.gitignore` (Tailwind bỏ qua đường dẫn bị gitignore) | `git check-ignore` khớp |
| TypeScript | Thêm vào `exclude` của `tsconfig.json` (thư mục không có file .ts) | — |
| Git | `.gitignore` | `git status` không còn liệt kê |

Thư mục local **giữ nguyên**, không bị xoá.

---

## 12. Nhận định cho Template Engine

**Đã có – tái sử dụng được**
- Tách *dữ liệu* (InvitationView) khỏi *giao diện* – component không hard-code tên/ngày.
- Theme token qua biến CSS `--inv-*` + `getTemplate()`; ghi đè `accent` theo thiệp.
- Section dùng chung (sự kiện, album, RSVP, lời chúc, nhạc) giống nhau ở mọi mẫu – chỉ Hero và hoạ tiết khác.
- Hiệu ứng đã là cấu hình JSON (`effects`) có `parseEffects` fallback an toàn – mẫu cho cách thêm cấu hình mà không phá thiệp cũ.

**Khoảng trống so với yêu cầu engine**

| Yêu cầu | Hiện trạng |
| --- | --- |
| Bật/tắt, sắp xếp section | Thứ tự cố định; chỉ bật/tắt RSVP, lời chúc |
| Story / Timeline, Bank/QR mừng cưới | Chưa có |
| Font theo mẫu (heading/body/script) | Font toàn cục, chọn kiểu chữ theo family |
| Spacing / radius / shadow là token | Viết thẳng class Tailwind trong component |
| Mẫu là dữ liệu (tạo/nhân bản trong admin) | Mẫu là code (`TEMPLATES` + `switch`) |
| `templates/index.json` | Có schema id nhưng rỗng, chưa dùng |

**Rủi ro khi migrate**

1. Thiệp đang chạy: database thật có 1 thiệp (`playful-red`) – mọi thay đổi phải đọc được `template`/`effects` hiện có; dùng *adapter* (cột JSON mới, mặc định suy ra từ dữ liệu cũ) như đã làm với `particles → effects`.
2. Hero 13 bố cục là JSX riêng – không nên ép thành JSON thuần; hợp lý hơn: giữ Hero là *component theo family*, đưa phần còn lại (thứ tự section, token, nhãn) vào schema.
3. CSS animation phụ thuộc `.inv-stage.is-open` + `.inv-seq` – section mới phải tuân theo cùng cơ chế reveal.
4. SQLite + JSON trong cột `String` – kiểm tra dữ liệu bằng hàm parse (như `parseEffects`), không tin JSON thô.
