// Thư viện mẫu mới – kiểm tra chức năng trên trang xem trước /admin/thiep/mau-moi/<id> (dữ liệu mẫu, không ghi CSDL).
// Mỗi mẫu: tên hiện rõ sau màn mở, không bị che · biến thể tắt RSVP / lời chúc / sự kiện / ảnh · đổi thứ tự section ·
// mọi kiểu màn mở + kiểu tên · lightbox mở/đóng · form xem trước không gửi request · không lỗi console · không tràn ngang.
// Kèm kiểm tra cổng: chưa đăng nhập → chuyển /login; server cờ OFF → 404.
//
//   NODE_PATH=<node_modules có playwright-core> ADMIN_EMAIL=… ADMIN_PASSWORD=… node tests/visual/library-check.cjs \
//     --on http://localhost:3137 --off http://localhost:3136 [--only atelier,still] [--motion full] [--out tests/visual/library/check.json]
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright-core");

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, a) => (v.startsWith("--") ? [...acc, [v.slice(2), a[i + 1]]] : acc), []));
const ON = args.on;
const OFF = args.off;
if (!ON || !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) throw new Error("Thiếu --on / ADMIN_EMAIL / ADMIN_PASSWORD");
const IDS = args.only ? args.only.split(",") : ["atelier", "maison-fleur", "crimson-ceremony", "still", "verdant"];
const OUT = path.resolve(args.out ?? "tests/visual/library/check.json");
const OPENINGS = ["envelope", "curtain", "gate", "book", "scroll", "none"];
const NAMES = ["auto", "write", "typewriter", "letters", "fade"];
const OPEN_BTN = /Mở thiệp|Kéo rèm|Mở cổng|Lật trang|Mở cuộn thư/;

async function login(browser, base) {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto(`${base}/login?next=/admin`);
  await p.fill("input[name=email]", process.env.ADMIN_EMAIL);
  await p.fill("input[name=password]", process.env.ADMIN_PASSWORD);
  await Promise.all([p.waitForURL((u) => !u.pathname.startsWith("/login")), p.click("button[type=submit]")]);
  const state = await ctx.storageState();
  await ctx.close();
  return state;
}

/** Chờ mọi hoạt ảnh hữu hạn (màn mở, chữ tên, hiện dần) chạy xong – bỏ qua vòng lặp vô hạn (hạt rơi, lá đung đưa, Ken Burns) */
const settleAnimations = (page) =>
  page
    .waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().endTime === Infinity), null, {
      timeout: 15000,
      polling: 200,
    })
    .catch(() => {});

/** Mở trang, bấm mở thiệp (nếu có), trả về page + lỗi console */
async function openPage(browser, state, url, viewport = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport, storageState: state, reducedMotion: args.motion === "full" ? "no-preference" : "reduce" });
  // Bản đồ Google / nhạc: chặn để chạy offline và ổn định
  await ctx.route(/google\.com|googleapis|gstatic|\.mp3$/, (r) => r.abort());
  const page = await ctx.newPage();
  const errors = [];
  const posts = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 160)}`));
  page.on("console", (m) => m.type() === "error" && !/ERR_FAILED|ERR_BLOCKED/.test(m.text()) && errors.push(`console: ${m.text().slice(0, 160)}`));
  page.on("request", (r) => r.method() === "POST" && posts.push(r.url()));
  const res = await page.goto(url, { waitUntil: "networkidle" });
  const btn = page.locator("button:visible").filter({ hasText: OPEN_BTN }).last();
  if (await btn.count()) {
    await btn.click({ force: true });
    await page.waitForTimeout(3800);
  }
  await settleAnimations(page);
  return { ctx, page, errors, posts, status: res?.status() };
}

/** Tên cô dâu chú rể: hiện (opacity 1 cả chuỗi tổ tiên), có kích thước, điểm giữa không bị phần tử khác che */
const namesState = (page) =>
  page.evaluate(() => {
    const h = document.querySelector("article.inv-stage h1[data-names]");
    if (!h) return { ok: false, why: "không có h1[data-names]" };
    h.scrollIntoView({ block: "center" });
    let op = 1;
    for (let el = h; el && el.tagName !== "ARTICLE"; el = el.parentElement) op *= Number(getComputedStyle(el).opacity);
    const r = h.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const covered = !(top && (h === top || h.contains(top)));
    const text = h.textContent.replace(/\s+/g, " ").trim();
    return { ok: op > 0.99 && r.width > 40 && r.height > 20 && !covered, opacity: op, w: Math.round(r.width), h: Math.round(r.height), covered, text };
  });

async function main() {
  const browser = await chromium.launch({ channel: "msedge" });
  const state = await login(browser, ON);
  const results = [];
  const check = (id, name, ok, detail = "") => {
    results.push({ id, name, ok, detail });
    console.log(`${ok ? "PASS" : "FAIL"} ${id} · ${name}${detail ? ` – ${detail}` : ""}`);
  };

  for (const id of IDS) {
    const base = `${ON}/admin/thiep/mau-moi/${id}`;

    // 1. Đầy đủ – tên, form xem trước, lightbox, lỗi console, tràn ngang
    for (const vp of [{ width: 1440, height: 900 }, { width: 360, height: 800 }]) {
      const { ctx, page, errors, posts, status } = await openPage(browser, state, base, vp);
      const tag = `${vp.width}`;
      check(id, `HTTP 200 (${tag})`, status === 200, String(status));
      const n = await namesState(page);
      check(id, `tên hiện rõ, không bị che (${tag})`, n.ok && /Minh Khang/.test(n.text) && /An Nhiên/.test(n.text), JSON.stringify(n));
      const ovX = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      check(id, `không tràn ngang (${tag})`, !ovX);
      if (vp.width === 1440) {
        // Form xem trước: bấm gửi → không có POST nào
        const before = posts.length;
        for (const f of await page.locator("article form").all()) {
          await f.locator("input[type=text], input:not([type])").first().fill("Khách thử").catch(() => {});
          await f.locator("textarea").first().fill("Lời chúc thử").catch(() => {});
          await f.locator("button[type=submit]").click();
        }
        await page.waitForTimeout(800);
        check(id, "form RSVP / lời chúc xem trước không gửi request", posts.length === before, posts.slice(before).join(" "));
        // Lightbox
        const photo = page.locator("article button[aria-label^='Xem ảnh 1 ']").first();
        if (await photo.count()) {
          await photo.scrollIntoViewIfNeeded();
          await photo.click();
          const dlg = page.locator("[role=dialog]");
          const opened = await dlg.waitFor({ state: "visible", timeout: 4000 }).then(() => true, () => false);
          // Esc bấm TRONG lúc lightbox đang hiện vào bị bỏ qua (lỗi có sẵn của AlbumViewer, cả mẫu cũ) – chờ hoạt ảnh vào xong
          await settleAnimations(page);
          await page.keyboard.press("Escape");
          const closed = await dlg.waitFor({ state: "detached", timeout: 4000 }).then(() => true, () => false);
          check(id, "lightbox mở / Esc đóng", opened && closed, `opened=${opened} closed=${closed}`);
        } else check(id, "lightbox mở / Esc đóng", false, "không thấy ảnh album");
      }
      check(id, `không lỗi console / runtime (${tag})`, errors.length === 0, errors.join(" | "));
      await ctx.close();
    }

    // 2. Biến thể dữ liệu
    {
      const { ctx, page, errors } = await openPage(browser, state, `${base}?rsvp=0&wishes=0`);
      const forms = await page.locator("article form").count();
      check(id, "?rsvp=0&wishes=0 → không còn form", forms === 0, `forms=${forms}`);
      check(id, "?rsvp=0&wishes=0 không lỗi", errors.length === 0, errors.join(" | "));
      await ctx.close();
    }
    {
      const { ctx, page, errors } = await openPage(browser, state, `${base}?events=0`);
      const txt = await page.locator("article").innerText();
      const maps = await page.locator("article iframe").count();
      check(id, "?events=0 → không sự kiện / bản đồ / chỉ đường", maps === 0 && !/Chỉ đường|Riverside|Tư gia nhà gái/i.test(txt), `iframes=${maps}`);
      const n = await namesState(page);
      check(id, "?events=0 → tên vẫn hiện", n.ok, JSON.stringify(n));
      check(id, "?events=0 không lỗi", errors.length === 0, errors.join(" | "));
      await ctx.close();
    }
    {
      const { ctx, page, errors } = await openPage(browser, state, `${base}?photos=0`);
      const photos = await page.locator("article button[aria-label^='Xem ảnh']").count();
      const n = await namesState(page);
      check(id, "?photos=0 → không album, tên vẫn hiện", photos === 0 && n.ok, `photos=${photos} ${JSON.stringify(n)}`);
      check(id, "?photos=0 không lỗi", errors.length === 0, errors.join(" | "));
      await ctx.close();
    }
    {
      const { ctx, page, errors } = await openPage(browser, state, `${base}?events=1&photos=1`);
      const n = await namesState(page);
      check(id, "?events=1&photos=1 → tên hiện, không lỗi", n.ok && errors.length === 0, errors.join(" | "));
      await ctx.close();
    }
    {
      const { ctx, page } = await openPage(browser, state, `${base}?sections=album:20,events:30,invitation:40`);
      const order = await page.evaluate(() => [...document.querySelectorAll("article.inv-stage > section h2")].map((h) => h.textContent.trim()));
      const album = order.findIndex((t) => /khoảnh khắc|^album$/i.test(t));
      const events = order.findIndex((t) => /sự kiện|lịch trình|nghi lễ/i.test(t));
      check(id, "?sections= đổi thứ tự (album trước sự kiện)", album >= 0 && events >= 0 && album < events, order.join(" › "));
      await ctx.close();
    }

    // 3. Mọi kiểu màn mở + kiểu tên: trạng thái cuối tên hiện rõ
    for (const opening of OPENINGS) {
      const { ctx, page, errors } = await openPage(browser, state, `${base}?opening=${opening}`);
      const n = await namesState(page);
      check(id, `màn mở "${opening}" → tên hiện`, n.ok && errors.length === 0, n.ok ? errors.join(" | ") : JSON.stringify(n));
      await ctx.close();
    }
    for (const names of NAMES) {
      const { ctx, page, errors } = await openPage(browser, state, `${base}?opening=none&names=${names}`);
      await settleAnimations(page); // gõ chữ / từng chữ cái chạy lâu hơn
      const n = await namesState(page);
      check(id, `kiểu tên "${names}" → tên hiện`, n.ok && errors.length === 0, n.ok ? errors.join(" | ") : JSON.stringify(n));
      await ctx.close();
    }
  }

  // 4. Cổng truy cập
  {
    const ctx = await browser.newContext();
    const p = await ctx.newPage();
    await p.goto(`${ON}/admin/thiep/mau-moi/atelier`);
    check("gate", "chưa đăng nhập → chuyển /login", new URL(p.url()).pathname === "/login", p.url());
    const bad = await (await browser.newContext({ storageState: state })).newPage();
    const r = await bad.goto(`${ON}/admin/thiep/mau-moi/khong-ton-tai`);
    check("gate", "id không tồn tại → 404", r?.status() === 404, String(r?.status()));
    await ctx.close();
  }
  if (OFF) {
    const offState = await login(browser, OFF);
    const ctx = await browser.newContext({ storageState: offState });
    const p = await ctx.newPage();
    for (const u of ["/admin/thiep/mau-moi", "/admin/thiep/mau-moi/atelier"]) {
      const r = await p.goto(`${OFF}${u}`);
      check("gate", `cờ OFF: ${u} → 404`, r?.status() === 404, String(r?.status()));
    }
    await ctx.close();
  }

  await browser.close();
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} đạt`);
  process.exitCode = failed.length ? 1 : 0;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 2;
});
