# Thư viện mẫu thiệp thế hệ mới – Kế hoạch (Giai đoạn 0)

Ngày: 2026-10-09 · Phạm vi: 5 mẫu mới, chạy song song thư viện cũ, **chỉ local**. Không deploy, không đổi CSDL / Prisma / Docker / Cloudflare.

## 1. Kiến trúc hiện tại (đã đọc mã nguồn)

| Thành phần | Thực tế |
| --- | --- |
| Git | branch `main`, 1 commit gốc + 49 thay đổi chưa commit (các đợt trước). Không reset / stash / commit. |
| Route thiệp | `src/app/thiep/[slug]/page.tsx` (server) → `loadInvitationView` + `loadTemplateLayout` → `<InvitationView>` |
| `InvitationView` | Client Component: vỏ thiệp (biến `--inv-*`, `.inv-stage`, màn mở, hạt rơi, nhạc, hiện dần IntersectionObserver, noscript) + `renderSection()` theo `layout?.sections ?? LEGACY_SECTION_ORDER` |
| Mẫu cũ | 42 mẫu = 13 `Family` × bản màu (`lib/invitation.ts`), Hero theo family (`families.tsx`), hoạ tiết SVG (`art.tsx`) |
| Template engine | `lib/template/*`: schema `webvl-template@1`, adapter, validator, registry (sinh từ `TEMPLATES`), resolver, `getRenderableSections`, `layout.ts` (server-only), cờ `WEBVL_TEMPLATE_ENGINE` (dev bật, production tắt) |
| Module nghiệp vụ dùng lại được | `EventCalendar` (lịch + đếm ngược), `EventCard` (giờ, âm lịch, địa điểm, bản đồ, chỉ đường – hiện nằm trong `invitation-view.tsx`), `HeroPhoto` (kenburns/slideshow/parallax/still), `Names` (hiệu ứng chữ tên), `AlbumViewer` (lưới/xếp + lightbox), `RsvpForm`, `WishBook`, `Opening`, `Particles` |
| Font | `next/font/google` lúc build: Cormorant Garamond, Be Vietnam Pro, Dancing Script |
| Kiểm thử | `npm run check:templates` (201), `tsc`, `next build`, script chụp ảnh `tests/visual/*` (playwright-core ngoài dự án) |
| Không có | `reports/chungdoi-inventory.*`; tính năng "calendar link" (thêm vào lịch / .ics) |

Baseline trước khi sửa: `tsc` PASS · `check:templates` 201/201 · `next build` PASS. Không có lỗi tồn đọng đã biết.

## 2. Quyết định kiến trúc

**Thiết kế mới = component server theo từng mẫu, cắm vào vỏ `InvitationView` hiện có.**

```
/admin/thiep/mau-moi/[id]   (server, requireAdmin, chỉ khi templateEngineEnabled())
  fixture (dữ liệu mẫu rõ ràng) + ảnh đọc từ CSDL (chỉ đọc)
  libraryTemplate = registry thư viện mới (TemplateDefinition, qua validateTemplate)
      │
      ▼
<InvitationView data theme={openingTheme} layout={cssVars} stageClassName formsPreview>   (client – vỏ dùng chung)
   └─ children = <LibraryDesignView design def data …/>   (server component)
          getRenderableSections(def) → design.sections[type](ctx)
          dùng lại EventCalendar / EventCard / HeroPhoto / Names / AlbumViewer / RsvpForm / WishBook
```

- **Vỏ dùng chung, nội dung riêng**: màn mở, hạt rơi, nhạc, hiện dần, khoá cuộn, noscript giữ nguyên trong `InvitationView`; mỗi mẫu tự quyết định Hero, bố cục section, chữ, ảnh, trang trí.
- **Không vào bundle trình duyệt**: thiết kế là Server Component, truyền vào `InvitationView` qua `children`. Chỉ các module tương tác vốn đã là client mới xuống trình duyệt.
- **CSS theo mẫu**: `library.css` với lớp gốc `.tl-<id>` – không rò sang mẫu khác; giảm chuyển động có quy tắc riêng.
- **Không thêm font**: nhiệm vụ cấm tải tài nguyên từ Internet (next/font google tải lúc build). Phân biệt chữ bằng cặp font sẵn có + font hệ thống (serif / sans / mono), độ đậm, kích thước, nghiêng, khoảng chữ. Ghi giới hạn + đề xuất font tự host sau.
- **Schema**: dùng `webvl-template@1` như hiện tại. Thay đổi tối thiểu, tương thích ngược: `TemplateMetadata.design?: LibraryDesignId` (tuỳ chọn, một trong 5 id thư viện) trỏ tới thiết kế trong thư viện mới. `family` của mẫu mới = phong cách cũ gần nhất **chỉ để màn mở thiệp và hạt rơi `auto`** dùng lại được.

## 3. Thay đổi vào mã có sẵn (tối thiểu, tương thích ngược)

| File | Thay đổi | Mẫu cũ |
| --- | --- | --- |
| `invitation-view.tsx` | thêm prop tuỳ chọn `children`, `theme`, `stageClassName` (`formsPreview` nằm ở `LibraryDesignView`); tách `EventCard` ra file riêng | không truyền prop mới → đường cũ y hệt (kiểm bằng ảnh chụp) |
| `lib/template/schema.ts` + `validate.ts` | `metadata.design?` tuỳ chọn; validator kiểm `design` thuộc thư viện | 42 mẫu không có trường này → không đổi |
| Mới | `lib/template/library/*` (catalog, fixture), `components/invitation/library/*` (5 thiết kế + vỏ), `app/admin/thiep/mau-moi/*` (xem trước) | — |

Không đổi: `TEMPLATES`, `getTemplate`, `parseContent`, trình chỉnh sửa admin, Prisma, CSDL, route `/thiep/[slug]`.

## 4. Chức năng phải giữ nguyên

Tên cô dâu/chú rể, lời mời, gia đình · sự kiện (giờ, âm lịch, địa điểm, bản đồ, chỉ đường) · đếm ngược + lịch tháng · album + cover + lightbox · RSVP (bật/tắt) · lời chúc (bật/tắt) · màn mở 5 kiểu · hạt rơi · hiệu ứng ảnh Hero + chữ tên · nhạc · footer · bật/tắt + thứ tự section · xem trước admin · dữ liệu thiệp trong CSDL.

## 5. Rủi ro

| Rủi ro | Phòng tránh |
| --- | --- |
| Sửa `InvitationView` làm lệch mẫu cũ | chỉ thêm prop tuỳ chọn; so ảnh `playful-red` + `floral` trước/sau (baseline Checkpoint B) |
| Mẫu mới chưa chọn được cho thiệp thật | cố ý: `parseContent` / `getTemplate` chưa nhận id thư viện mới. Chỉ xem trước bằng fixture. Đề xuất cơ chế chọn ở mục 6 |
| Bundle trình duyệt phình | thiết kế là Server Component; kiểm `.next/static` |
| Font hạn chế | ghi giới hạn; đề xuất font tự host |
| Dữ liệu thật hiển thị trong xem trước | fixture tên giả rõ ràng; ảnh chỉ đọc; route sau `requireAdmin` |

## 6. Chạy song song và rollback

- Thư viện mới **chỉ** truy cập qua `/admin/thiep/mau-moi` (admin + `templateEngineEnabled()` – dùng lại cờ hiện có, không thêm cờ). Production mặc định tắt → route trả 404.
- Thiệp thật không thể dùng mẫu mới ở checkpoint này → không thể làm hỏng thiệp đang chạy.
- Rollback: tắt cờ (production đã tắt sẵn) hoặc xoá mục khỏi `LIBRARY_TEMPLATES`.
- **Đề xuất cho checkpoint sau** (chưa làm): cho `parseContent` nhận id thư viện khi cờ bật; `/thiep/[slug]` render thiết kế mới qua `loadTemplateLayout`; khi cờ tắt, thiệp dùng mẫu mới rơi về mẫu `family` gần nhất (không về `minimal`).

## 7. Checkpoint

1. Ngôn ngữ thiết kế + catalog (`NEW_DESIGN_SYSTEM.md`, `NEW_TEMPLATE_CATALOG.md`).
2. Hạ tầng: prop mới cho `InvitationView`, `EventCard` tách file, registry thư viện, `metadata.design`, kiểm thử – xác nhận mẫu cũ không đổi.
3. 5 thiết kế + `library.css`.
4. Trang xem trước admin + fixture.
5. Kiểm thử: tsc, check:templates, build, ảnh chụp 5 kích thước × 5 mẫu, tương tác (lightbox, RSVP/lời chúc ở chế độ xem trước, màn mở), console/hydration, bundle.
6. `NEW_TEMPLATE_VISUAL_QA.md`, `NEW_TEMPLATE_LIBRARY_STATUS.md`.
