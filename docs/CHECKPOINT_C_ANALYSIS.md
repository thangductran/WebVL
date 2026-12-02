# Checkpoint C

Ngày: 2026-10-09 · Kết luận: **BLOCKED – chỉ còn C14 (Docker) chờ chạy trên máy chủ.** Mọi mục khác PASS. Không có regression.

## Scope

Kiểm chứng `playful-red` qua Template Engine trong nhiều trạng thái giao diện / hiệu ứng / dữ liệu. Không thêm tính năng: không migrate mẫu khác, không admin, không Prisma, không Story/Bank, không đổi kiến trúc hiệu ứng.

Thay đổi mã duy nhất (phục vụ kiểm thử, không đổi hành vi khi không cấu hình):

- `src/lib/template/layout.ts`: tách `layoutFromResolution()` (để chứng minh "resolver lỗi → renderer cũ") và thêm `applyTestSectionOverride()` – đọc `WEBVL_TEMPLATE_TEST_SECTIONS` của tiến trình server để đổi thứ tự / tắt section **trên DOM thật mà không ghi CSDL**. Không đặt biến → không làm gì; giá trị không hợp lệ → qua `validateTemplate`, bị bỏ qua và ghi log.

## Test environment

- Bản sao kiểm tra `D:\WebVL-verify`, `next build` + `next start` (NODE_ENV=production).
- **5 server cùng một bản build**, chỉ khác biến môi trường:

| Cổng | Biến | Vai trò |
| --- | --- | --- |
| 3136 | (không) | engine OFF – mặc định production |
| 3137 | `WEBVL_TEMPLATE_ENGINE=on` | engine ON |
| 3138 | ON + `WEBVL_TEMPLATE_TEST_SECTIONS="events:20,invitation:30"` | thứ tự A1 |
| 3139 | ON + `"album:20,events:30,invitation:40,wishes:50,rsvp:60"` | thứ tự A2 |
| 3140 | ON + `"events:20,invitation:30,!album,!wishes"` | tắt + đổi thứ tự (C9) |

- Dữ liệu: thiệp thử `minh-quan-thu-ha-2` trong **CSDL bản sao** (script từ chối chạy trên `prisma/dev.db` của dự án). Mỗi ca ghi đè dữ liệu thiệp, cuối cùng khôi phục (đã kiểm: trở về `playful-red`, accent null, effects `{}`, album gốc).

## Browser

Microsoft Edge (Chromium) headless qua `playwright-core` 1.63 (cài ngoài dự án). Ổn định ảnh cho trạng thái cuối: đồng hồ cố định, `reducedMotion: reduce`, `animations: "disabled"`, chặn file nhạc + bản đồ Google (che iframe). Kiểm tra animation chạy **không** bật giảm chuyển động.

Công cụ (trong `tests/visual/`): `capture-invitation.cjs` (thêm `--viewports`, ghi cấu trúc DOM), `diff.cjs` (xuất `results.json`), `checkpoint-c.cjs` (ma trận OFF/ON, tự chụp lại lần 2 khi lệch, `--sequential`), `animation-check.cjs`, `invalid-data.cjs`.

## Docker

**Chưa chạy** – máy phát triển không có Docker, SSH tới máy chủ chưa có khoá. Đã chuẩn bị `scripts/docker-engine-check.sh` (chạy trên máy chủ, không đụng website đang chạy):

- dùng image `webvl:latest` hiện có (không build lại);
- 2 container tạm `127.0.0.1:3101` (`WEBVL_TEMPLATE_ENGINE=on`) và `:3102` (`off`) trên **bản sao** `/opt/webvl/data`;
- kiểm HTTP 200, ON có layout engine trong HTML, OFF không có, cùng image ID; tự dọn.

Điều kiện: máy chủ đã deploy bản có `src/lib/template/engine-flag.ts` (`.\scripts\deploy.ps1` – production mặc định OFF nên deploy không đổi giao diện).

Bằng chứng gián tiếp (không thay thế C14): cùng một bản `next start` production, đổi biến môi trường lúc khởi động → ON/OFF đổi ngay, không build lại (server 3136 ↔ 3137).

## Opening tests

Danh sách chính thức trong `OPENINGS` (`src/lib/invitation.ts`): `envelope`, `curtain`, `gate`, `book`, `scroll` (+ `none` = không màn mở).

| Opening | OFF | ON | Pixel (6 kích thước × 3 trạng thái) | DOM |
| --- | --- | --- | --- | --- |
| envelope | PASS | PASS | lần 1 lệch nhiễu → lần 2: 0 | ON = OFF |
| curtain | PASS | PASS | nhiễu ảnh Hero (≤ 8), không lặp lại; tuần tự: nhiễu ở kích thước khác | ON = OFF |
| gate | PASS | PASS | nhiễu, chụp tuần tự: 0 | ON = OFF |
| book | PASS | PASS | nhiễu ảnh Hero (≤ 8), không lặp lại | ON = OFF |
| scroll | PASS | PASS | 0 ngay lần 1 | ON = OFF |

## Accent tests

| Ca | Pixel | Ghi chú |
| --- | --- | --- |
| accent null | lần 2: 0 | |
| `#8b0000` | chụp tuần tự: 0 | |
| `#d97706` | lần 2: 0 | |
| `#2563eb` | nhiễu gradient phong bì + ảnh Hero, không lặp lại | |

Chỉ `primary` (`--inv-accent`) đổi – đã kiểm ở mức dữ liệu (Checkpoint A/B: `secondary`, `accent`, `background`… giữ nguyên) và ở mức hình ảnh: ON = OFF với cùng màu (OFF dùng `data.accent ?? theme.accent`).

## RSVP tests / Wishes tests

4 tổ hợp, 6 kích thước, ON = OFF (DOM + pixel):

| RSVP / Wishes | Thứ tự section trên DOM |
| --- | --- |
| on / on | hero › Lễ thành hôn › Sự kiện › Album › Xác nhận tham dự › Sổ lời chúc › footer |
| on / off | … › Album › Xác nhận tham dự › footer |
| off / on | … › Album › Sổ lời chúc › footer |
| off / off | … › Album › footer |

Mọi tổ hợp: khoảng hở giữa section = 0, chiều cao `article` = tổng chiều cao section, không section rỗng, không tràn ngang.

## Events tests

| Ca | Kết quả |
| --- | --- |
| Nhiều sự kiện (3, có/không địa điểm) | PASS, ON = OFF |
| Một sự kiện | PASS, 0 điểm khác ngay lần 1 |
| Không sự kiện | PASS – section "Sự kiện cưới" không có trong DOM (giữ điều kiện `data.events.length > 0`) |

Không đổi `EventCalendar`, đếm ngược, `EventCard`, âm lịch, bản đồ, nút chỉ đường.

## Album tests

| Ca | Kết quả |
| --- | --- |
| Nhiều ảnh (12) | PASS – lần 1 có điểm lệch > 8 ở ảnh Hero (ảnh bìa đổi, chụp lúc chưa giải mã xong); lần 2 và chụp tuần tự: 0 |
| Ít ảnh (3) | PASS, 0 ngay lần 1 |
| Không ảnh | PASS – không có section album trong DOM, không khoảng trống |

`AlbumViewer` không đổi.

## Section order tests

DOM thật (Playwright), 6 kích thước mỗi ca:

| Ca | Thứ tự mong đợi | Kết quả |
| --- | --- | --- |
| A1 `events:20,invitation:30` | hero, events, invitation, album, rsvp, wishes, footer | ✅ 6/6 |
| A2 `album:20,events:30,invitation:40,wishes:50,rsvp:60` | hero, album, events, invitation, wishes, rsvp, footer | ✅ 6/6 |

Khoảng hở = 0, chiều cao trang bằng mặc định (chỉ đổi chỗ), không lỗi console.

## Disabled section tests

C9 `events:20,invitation:30,!album,!wishes` → hero, events, invitation, rsvp, footer ✅ 6/6. Không còn phần tử album/lời chúc, khoảng hở = 0, chiều cao `article` = tổng section (3.561 px ở desktop so với 5.051 px đủ section).

## Animation tests

`animation-check.cjs`, không giảm chuyển động, 1440 × 900 và 390 × 844, OFF và ON:

| Kiểm tra | Kết quả (OFF = ON) |
| --- | --- |
| Màn mở có lúc tải, biến mất sau `done` (mốc lấy từ `OPENING_TIMING`) | ✅ 5 kiểu |
| Giữa màn mở, lúc kết thúc | khung hình lưu ở `tests/visual/checkpoint-c/animation/` |
| Hero `.inv-seq` đang chạy (đo sau mốc `leave`) | ✅ |
| Chữ tên đang chạy | ✅ `inv-write` |
| Hiện dần khi cuộn: đang chạy → xong | ✅ độ mờ ~0,6 → 1, có `data-visible` |
| Độ nhảy bố cục (CLS) | 0 – 0,0015, OFF và ON gần như bằng nhau |
| Tràn ngang | không |
| Trạng thái cuối OFF vs ON | 9/12: 0 điểm; 3/12: 12.705 điểm, lệch tối đa 6/255, đúng ô ảnh Hero `[67,127,322,382]` |
| Lỗi console / hydration | 0 |

Lần chạy đầu báo "CHECK" do **lỗi của script**: đo animation Hero giữa màn mở, trong khi Hero chỉ chạy khi `.inv-stage.is-open` (từ mốc `leave`). Đã sửa thời điểm đo; sản phẩm không đổi.

## Particle tests

| Ca | OFF | ON |
| --- | --- | --- |
| `auto` (playful → tim) | 16 hạt, đang rơi | 16 hạt, đang rơi |
| `none` | 0 | 0 |

Ảnh trạng thái cuối (`particles-auto`, `particles-none`): 0 điểm khác ngay lần 1. `effects.tsx` không đổi.

## Hero tests

`effects.hero` ∈ {kenburns, slideshow, parallax, still} và `effects.names` ∈ {write, typewriter, letters, fade}: 8/8 PASS, ON = OFF (7/8 0 điểm ngay lần 1; `names-write` lần 2: 0). Hero vẫn chọn bố cục bằng `families.tsx`.

## Invalid input tests

`invalid-data.cjs`, 390 × 844, OFF và ON, 10/10 PASS (HTTP 200, không hộp thoại, không phần tử chèn, không lỗi console):

| Đầu vào | OFF | ON |
| --- | --- | --- |
| template `""`, `unknown-template`, `../../etc/passwd`, `javascript:alert(1)` | `minimal` | `minimal`, **không** có layout (cờ chỉ nhận `playful-red`) |
| accent `javascript:alert(1)` | biến CSS = chuỗi thô (không thực thi) | `#c63a3a` (adapter bỏ qua) |
| accent `red;background:url(https://evil.example/x)` | **chèn được khai báo CSS** (xem Known limitations) | `#c63a3a` |
| effects `{invalid`, `[1,2,3]`, chứa HTML | mặc định | mặc định |
| tên khách `<script>…</script><img onerror>` | hiện dạng chữ | hiện dạng chữ |
| Log server ON | — | không chứa tên cô dâu/chú rể/khách |

"Resolver lỗi → giữ renderer cũ của chính mẫu, không đổi sang `minimal`": chứng minh trong `check:templates` (`layoutFromResolution` với kết quả `usedFallback` → `undefined`). Không tạo được ca này qua CSDL vì adapter đã làm sạch mọi cột.

## Client/server boundary

| Chuỗi | `.next/static` | `.next/server` |
| --- | --- | --- |
| `webvl-template@1` | **0** | 1 |
| `WEBVL_TEMPLATE_TEST_SECTIONS`, `WEBVL_TEMPLATE_ENGINE`, `invalid-template`, `legacy-invitation:` | **0** | 1 |

Chunk client của InvitationView: 76.251 byte (bằng Checkpoint B).

## Console errors

0 lỗi trang, 0 cảnh báo hydration (`Hydration failed`, `Text content does not match`) trong mọi lần chụp, cả OFF và ON. Lỗi `ERR_FAILED` duy nhất là do script chặn nhạc / bản đồ – đếm riêng.

## Visual regression

Trạng thái cuối ổn định:

- **Ma trận: 29/29 ca PASS** – DOM ON = OFF ở mọi ca, không khác biệt pixel nào lặp lại giữa hai lần chụp.
- 16/29 ca: 0 điểm khác ngay lần 1. 13 ca có lệch ở lần 1, đều được tái lập (lần 2 song song; 6 ca nghi vấn chụp thêm tuần tự) và **không có khác biệt nào xuất hiện lại ở cùng ảnh / cùng số điểm**.

Nhiễu đã biết (tất cả đều xuất hiện cả khi so **OFF với OFF**):

| Loại | Dấu hiệu | Mức | Nguyên nhân |
| --- | --- | --- | --- |
| Ảnh Hero | `2-open` 12.705 điểm + `3-full` 29–43 nghìn | ≤ 8/255 (đo 6/255), đúng ô ảnh Hero | giải mã / co ảnh của trình duyệt |
| Gradient phong bì | `1-closed` 125–3.592 điểm, các hàng ngang dưới con dấu | ≤ 8/255 | dithering gradient |
| Đường kẻ 1px | 96 điểm, 1 hàng | — | khử răng cưa vị trí lẻ pixel (Checkpoint B) |
| Ảnh chưa giải mã xong | 1 lần, > 8/255 (`album-many-12`, đổi ảnh bìa) | — | chụp trước khi ảnh mới giải mã; không tái lập ở 2 lần sau |

Bằng chứng nhiễu độc lập với engine: chụp 3 lần **chỉ trên server OFF** → lần 1 ↔ 2 lệch 7.091 điểm (≤ 8) dù cùng mã, cùng dữ liệu.

Không cập nhật baseline nào.

## Bundle

Không đổi so với Checkpoint B: `/thiep/[slug]` 348 B / 138 kB; không có mã engine ở client.

## Test matrix

| Test | OFF | ON | Result |
| --- | --- | --- | --- |
| opening envelope | PASS | PASS | PASS |
| opening curtain | PASS | PASS | PASS (nhiễu ảnh Hero) |
| opening gate | PASS | PASS | PASS |
| opening book | PASS | PASS | PASS (nhiễu ảnh Hero) |
| opening scroll | PASS | PASS | PASS |
| accent null | PASS | PASS | PASS |
| accent `#8b0000` | PASS | PASS | PASS |
| accent `#d97706` | PASS | PASS | PASS |
| accent `#2563eb` | PASS | PASS | PASS |
| RSVP on / Wishes on | PASS | PASS | PASS |
| RSVP on / Wishes off | PASS | PASS | PASS |
| RSVP off / Wishes on | PASS | PASS | PASS |
| RSVP off / Wishes off | PASS | PASS | PASS |
| Events nhiều / một / không | PASS | PASS | PASS |
| Album nhiều / ít / không | PASS | PASS | PASS |
| Custom section order A1, A2 (DOM thật) | — (renderer cũ không có thứ tự tuỳ chỉnh) | PASS | PASS |
| Disabled + reorder C9 | — | PASS | PASS |
| Animation đang chạy (5 kiểu mở, có/không hạt rơi) | PASS | PASS | PASS |
| Particles auto / none | PASS | PASS | PASS |
| Hero 4 kiểu ảnh + 4 kiểu chữ | PASS | PASS | PASS |
| Invalid data (10 ca) + log server | PASS | PASS | PASS |
| Client bundle | — | PASS | PASS |
| Rollback (server mặc định → không layout) | PASS | — | PASS |
| **Docker ON** | — | **chưa chạy** | **BLOCKED** |
| **Docker OFF** | **chưa chạy** | — | **BLOCKED** |

## Known limitations

1. **Docker chưa kiểm** – cần chạy `scripts/docker-engine-check.sh` trên máy chủ (xem Docker).
2. **CSS injection ở renderer cũ (có từ trước, không do engine):** khi engine OFF, `Invitation.accent` được đặt nguyên văn vào `style` → giá trị `red;background:url(…)` tạo thêm khai báo CSS. Chỉ xảy ra nếu CSDL chứa giá trị như vậy; ứng dụng chỉ lưu hex qua `parseContent`. Engine ON đã an toàn. Sửa đường cũ (lọc hex trong `InvitationView`) là thay đổi hành vi → để bạn quyết định, không làm trong C.
3. Hook `WEBVL_TEMPLATE_TEST_SECTIONS` tồn tại trong mã production (chỉ server, không tác dụng khi không đặt biến). Có thể gỡ sau khi admin hỗ trợ sắp xếp section thật.
4. Ca "resolver lỗi lúc chạy" chỉ chứng minh được ở mức đơn vị (adapter làm sạch mọi dữ liệu CSDL nên không tạo được qua giao diện).
5. Preview admin vẫn đi đường cũ (như B).
6. Script chụp ảnh cần `playwright-core` ngoài dự án (`NODE_PATH`).

## Conclusion

Mọi kiểm tra chức năng, DOM, animation, dữ liệu hỏng, bundle và hình ảnh trạng thái cuối đều **PASS**, không có regression và không có khác biệt chưa giải thích. Checkpoint C **chưa thể đánh dấu DONE** chỉ vì C14 (Docker ON/OFF) chưa chạy được từ máy phát triển. Sau khi chạy `scripts/docker-engine-check.sh` trên máy chủ và nhận PASS → C = DONE.
