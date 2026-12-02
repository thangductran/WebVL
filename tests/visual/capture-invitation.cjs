// Chụp ảnh thiệp để so sánh trước/sau (visual regression). Không thêm thư viện vào dự án:
// cần playwright-core (dùng Edge/Chrome có sẵn trên máy) – cài tạm ngoài dự án rồi trỏ NODE_PATH tới đó.
//
//   NODE_PATH=<thư mục node_modules có playwright-core> node tests/visual/capture-invitation.cjs \
//     --base http://localhost:3136 --slug <slug> --out tests/visual/baseline/playful-red
//   (tuỳ chọn) ADMIN_EMAIL / ADMIN_PASSWORD / --admin-id <id> để chụp thêm khung xem trước trong admin
//
// Ổn định ảnh: đóng băng đồng hồ (bộ đếm ngược), bật giảm chuyển động (tắt hạt rơi, zoom ảnh),
// chặn file nhạc + bản đồ Google (che iframe) – giống nhau ở mọi lần chụp.
const { chromium } = require("playwright-core");
const fs = require("node:fs");
const path = require("node:path");

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, v, i, a) => (v.startsWith("--") ? [...acc, [v.slice(2), a[i + 1]]] : acc), []),
);
const BASE = args.base ?? "http://localhost:3000";
const SLUG = args.slug;
const OUT = path.resolve(args.out ?? "tests/visual/current");
// --path /admin/thiep/mau-moi/<id>: chụp trang bất kỳ thay cho /thiep/<slug> (trang /admin cần ADMIN_EMAIL / ADMIN_PASSWORD)
const PATH = args.path;
if (!SLUG && !PATH) throw new Error("Thiếu --slug hoặc --path");
const TARGET = PATH ?? `/thiep/${SLUG}?khach=${encodeURIComponent("Anh Minh & Chị Lan")}`;

const ALL_VIEWPORTS = [
  [1920, 1080],
  [1440, 900],
  [1280, 800],
  [390, 844],
  [375, 812],
  [360, 800],
];
// --viewports 1440x900,390x844 để chụp một phần
const VIEWPORTS = args.viewports ? ALL_VIEWPORTS.filter(([w, h]) => args.viewports.split(",").includes(`${w}x${h}`)) : ALL_VIEWPORTS;
const FIXED_TIME = new Date("2026-10-01T03:00:00Z"); // 10:00 giờ Việt Nam – bộ đếm ngược luôn ra cùng số

/** Chờ font + mọi ảnh đang có trong DOM tải xong (không dùng networkidle: nhạc phát liên tục) */
async function settle(page) {
  await page.waitForLoadState("load");
  await page.evaluate(() => document.fonts.ready);
  // Chỉ ảnh đang nằm trong khung nhìn – ảnh lazy bên dưới chưa tải cho tới khi cuộn tới (scrollThrough)
  await page.waitForFunction(
    () =>
      [...document.images].every((img) => {
        const r = img.getBoundingClientRect();
        const visible = r.bottom > 0 && r.top < innerHeight && r.width > 0 && r.height > 0;
        return !visible || img.complete;
      }),
    null,
    { timeout: 30000 },
  );
}

/** Chặn tài nguyên ngoài / phát liên tục – như nhau ở mọi lần chụp nên không ảnh hưởng so sánh */
async function blockNoise(page) {
  await page.route((url) => url.pathname.startsWith("/api/music/"), (r) => r.abort());
  await page.route((url) => url.hostname.endsWith("google.com") && url.pathname.startsWith("/maps"), (r) => r.abort());
}

/** Cuộn hết trang để ảnh lazy-load và [data-reveal] được kích hoạt, rồi về đầu trang */
async function scrollThrough(page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 500) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(80);
    await settle(page);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await settle(page);
  await page.waitForTimeout(300);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "msedge" });
  // Đăng nhập admin một lần, dùng lại phiên cho mọi kích thước
  let storageState;
  if (TARGET.startsWith("/admin") && process.env.ADMIN_EMAIL) {
    const lc = await browser.newContext();
    const lp = await lc.newPage();
    await lp.goto(`${BASE}/login?next=/admin`);
    await lp.fill("input[name=email]", process.env.ADMIN_EMAIL);
    await lp.fill("input[name=password]", process.env.ADMIN_PASSWORD);
    await lp.click("button[type=submit]");
    await lp.waitForURL((u) => u.pathname === "/admin");
    storageState = await lc.storageState();
    await lc.close();
  }
  const report = { base: BASE, slug: SLUG, shots: [], errors: [], blocked: 0, dom: {} };

  for (const [w, h] of VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce", deviceScaleFactor: 1, storageState });
    const page = await ctx.newPage();
    await page.clock.setFixedTime(FIXED_TIME);
    await blockNoise(page);
    page.on("pageerror", (e) => report.errors.push(`${w}x${h}: ${e.message.slice(0, 160)}`));
    page.on("console", (m) => {
      if (m.type() !== "error" && m.type() !== "warning") return;
      // Lỗi do chính script chặn nhạc/bản đồ – tách riêng, không tính là lỗi trang
      if (/ERR_FAILED/.test(m.text())) report.blocked++;
      else report.errors.push(`${w}x${h} ${m.type()}: ${m.text().slice(0, 160)}`);
    });
    const mask = [page.locator("iframe")];

    const res = await page.goto(`${BASE}${TARGET}`, { waitUntil: "domcontentloaded" });
    if (!res || res.status() >= 400) report.errors.push(`${w}x${h}: HTTP ${res?.status()}`);
    await settle(page);
    const name = (state) => path.join(OUT, `${w}x${h}-${state}.png`);
    await page.screenshot({ path: name("1-closed"), mask, animations: "disabled" });

    const openBtn = page.locator("button:visible").filter({ hasText: /Mở thiệp|Kéo rèm|Mở cổng|Lật trang|Mở cuộn thư/ }).last();
    if (await openBtn.count()) {
      await openBtn.click({ force: true });
      await page.waitForTimeout(3200); // màn mở dài nhất 3,5 s; giảm chuyển động rút ngắn hoạt ảnh nhưng giữ mốc thời gian
    }
    await settle(page);
    await page.screenshot({ path: name("2-open"), mask, animations: "disabled" });

    await scrollThrough(page);
    await page.screenshot({ path: name("3-full"), fullPage: true, mask, animations: "disabled" });
    report.dom[`${w}x${h}`] = await page.evaluate(() => {
      const article = document.querySelector("article.inv-stage");
      const kids = article ? [...article.children] : [];
      const rects = kids.map((el) => el.getBoundingClientRect());
      return {
        sections: kids.map((el, i) => ({
          tag: el.tagName.toLowerCase(),
          title: (el.querySelector("h2")?.textContent ?? "").trim(),
          height: Math.round(rects[i].height),
          empty: !el.textContent.trim() && !el.querySelector("img, svg, iframe"),
        })),
        // Khoảng hở giữa các section liền kề (px) – phải là 0: section tắt không được để lại khoảng trống
        gaps: rects.slice(1).map((r, i) => Math.round(r.top - rects[i].bottom)),
        articleHeight: Math.round(article?.getBoundingClientRect().height ?? 0),
        sumOfSections: Math.round(rects.reduce((s, r) => s + r.height, 0)),
        overflowX: document.documentElement.scrollWidth > window.innerWidth,
        hasLayoutProp: document.documentElement.innerHTML.includes('\\"layout\\":{\\"templateId'),
      };
    });
    report.shots.push(`${w}x${h}`);
    await ctx.close();
  }

  // Khung xem trước trong trình chỉnh sửa admin (tuỳ chọn)
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD && args["admin-id"]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.clock.setFixedTime(FIXED_TIME);
    await blockNoise(page);
    await page.goto(`${BASE}/login?next=/admin/thiep/${args["admin-id"]}`);
    await page.fill("input[name=email]", process.env.ADMIN_EMAIL);
    await page.fill("input[name=password]", process.env.ADMIN_PASSWORD);
    await page.click("button[type=submit]");
    await page.waitForURL((u) => u.pathname === `/admin/thiep/${args["admin-id"]}`);
    await settle(page);
    await page.waitForTimeout(1500);
    await page.locator("aside").screenshot({ path: path.join(OUT, "admin-preview.png"), mask: [page.locator("aside iframe")], animations: "disabled" });
    report.shots.push("admin-preview");
    await ctx.close();
  }

  await browser.close();
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ shots: report.shots.length, errors: report.errors, blockedByScript: report.blocked }));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
