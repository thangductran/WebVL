// Checkpoint C – kiểm tra animation ĐANG CHẠY (không bật giảm chuyển động) cho engine OFF và ON.
// Mỗi kiểu mở thiệp: khung hình lúc tải, giữa màn mở, lúc kết thúc; hiện dần khi cuộn; hạt rơi; Hero + chữ tên.
// Không đòi giống từng điểm ảnh khi đang chạy – kiểm: lỗi console/hydration, độ nhảy bố cục (CLS), phần tử mất,
// tràn ngang, trạng thái cuối giống nhau giữa OFF và ON.
//
//   NODE_PATH=... node tests/visual/animation-check.cjs --db <CSDL bản sao> --prisma <@prisma/client> \
//     --off http://localhost:3136 --on http://localhost:3137 --slug <slug> --out tests/visual/checkpoint-c/animation
const { chromium } = require("playwright-core");
const sharp = require("sharp");
const fs = require("node:fs");
const path = require("node:path");

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, a) => (v.startsWith("--") ? [...acc, [v.slice(2), a[i + 1]]] : acc), []));
const { db: DB_FILE, prisma: PRISMA, off: OFF, on: ON, slug: SLUG } = args;
const OUT = path.resolve(args.out ?? "tests/visual/checkpoint-c/animation");
if (path.resolve(DB_FILE).toLowerCase() === path.resolve(__dirname, "../../prisma/dev.db").toLowerCase()) throw new Error("Từ chối: CSDL dự án");
const { PrismaClient } = require(PRISMA);
const db = new PrismaClient({ datasources: { db: { url: `file:${DB_FILE}` } } });

// Lấy đúng mốc thời gian từ mã nguồn (openings.tsx: OPENING_TIMING)
const src = fs.readFileSync(path.join(__dirname, "../../src/components/invitation/openings.tsx"), "utf8");
const TIMING = Object.fromEntries([...src.matchAll(/(\w+): \{ leave: (\d+), done: (\d+) \}/g)].map(([, k, l, d]) => [k, { leave: +l, done: +d }]));
const OVERLAY = ".fixed.inset-0.z-50, [class*='is-leaving']";

async function measure(browser, base, opening, vp) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  page.on("console", (m) => {
    if ((m.type() === "error" || m.type() === "warning") && !/ERR_FAILED/.test(m.text())) errors.push(`${m.type()}: ${m.text().slice(0, 160)}`);
  });
  await page.route((u) => u.pathname.startsWith("/api/music/") || (u.hostname.endsWith("google.com") && u.pathname.startsWith("/maps")), (r) => r.abort());
  // Độ nhảy bố cục (Cumulative Layout Shift) – không tính dịch chuyển do người dùng thao tác
  await page.addInitScript(() => {
    window.__cls = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && (window.__cls += e.value))).observe({ type: "layout-shift", buffered: true });
  });
  const t = TIMING[opening];
  const frames = [];
  const snap = async (label) => frames.push({ label, png: await page.screenshot({ mask: [page.locator("iframe")] }) });

  await page.goto(`${base}/thiep/${SLUG}?khach=${encodeURIComponent("Anh Minh & Chị Lan")}`, { waitUntil: "load" });
  await page.waitForTimeout(400);
  await snap("t0-load");
  const overlayAtLoad = await page.locator(OVERLAY).count();
  const btn = page.locator("button:visible").filter({ hasText: /Mở thiệp|Kéo rèm|Mở cổng|Lật trang|Mở cuộn thư/ }).last();
  const t0 = Date.now();
  await btn.click({ force: true });
  const at = async (ms) => page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
  await at(Math.round(t.leave / 2));
  await snap("mid-opening");
  // Hero (.inv-seq) và chữ tên chỉ chạy khi .inv-stage có is-open – tức từ mốc leave (màn mở bắt đầu mờ đi)
  await at(t.leave + 250);
  await snap("hero-animating");
  const heroAnimating = await page.evaluate(() => [...document.querySelectorAll(".inv-seq > *")].some((el) => el.getAnimations().some((a) => a.playState === "running")));
  const namesAnimation = await page.evaluate(() => {
    const n = document.querySelector("header [data-names], .inv-seq [data-names]");
    return n ? getComputedStyle(n).animationName : "none";
  });
  await at(t.done + 300);
  await snap("opening-done");
  const overlayAfter = await page.locator(OVERLAY).count();
  const particles = await page.locator(".inv-particles > *").count();
  const particlesMoving = await (async () => {
    const pos = () => page.evaluate(() => [...document.querySelectorAll(".inv-particles > *")].slice(0, 6).map((e) => Math.round(e.getBoundingClientRect().top)));
    const a = await pos();
    await page.waitForTimeout(500);
    const b = await pos();
    return a.some((v, i) => v !== b[i]);
  })();
  // Hiện dần khi cuộn: cuộn tới RSVP, chụp khi đang hiện, rồi sau khi xong
  const target = page.locator("section:has(h2:text('Xác nhận tham dự'))");
  let revealMid = null;
  let revealDone = null;
  if (await target.count()) {
    await target.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    revealMid = await target.locator("[data-reveal]").first().evaluate((el) => +getComputedStyle(el).opacity);
    await snap("reveal-mid");
    await page.waitForTimeout(1400);
    revealDone = await target.locator("[data-reveal]").first().evaluate((el) => ({ visible: el.hasAttribute("data-visible"), opacity: +getComputedStyle(el).opacity }));
  }
  // Trạng thái cuối ổn định: về đầu trang, chờ, chụp với animation tắt
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1200);
  const final = await page.screenshot({ mask: [page.locator("iframe")], animations: "disabled" });
  const dom = await page.evaluate(() => ({
    sections: [...document.querySelectorAll("article.inv-stage > *")].map((el) => el.tagName.toLowerCase() + ":" + (el.querySelector("h2")?.textContent ?? "").trim()),
    overflowX: document.documentElement.scrollWidth > innerWidth,
    cls: Math.round(window.__cls * 10000) / 10000,
  }));
  await ctx.close();
  return { frames, final, errors, overlayAtLoad, overlayAfter, heroAnimating, namesAnimation, particles, particlesMoving, revealMid, revealDone, ...dom };
}

async function pixelDiff(a, b) {
  const x = await sharp(a).raw().toBuffer({ resolveWithObject: true });
  const y = await sharp(b).raw().toBuffer({ resolveWithObject: true });
  if (x.info.width !== y.info.width || x.info.height !== y.info.height) return { sizeMismatch: true };
  let n = 0;
  let over8 = 0;
  for (let i = 0; i < x.data.length; i += x.info.channels) {
    const d = Math.max(Math.abs(x.data[i] - y.data[i]), Math.abs(x.data[i + 1] - y.data[i + 1]), Math.abs(x.data[i + 2] - y.data[i + 2]));
    if (d) n++;
    if (d > 8) over8++;
  }
  return { diffPixels: n, over8 };
}

(async () => {
  const inv = await db.invitation.findUnique({ where: { slug: SLUG } });
  const original = { effects: inv.effects, particles: inv.particles, template: inv.template };
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "msedge" });
  const rows = [];
  try {
    const cases = [
      ...Object.keys(TIMING).map((o) => ({ opening: o, particle: "auto" })),
      { opening: "envelope", particle: "none" },
    ];
    for (const c of cases) {
      await db.invitation.update({
        where: { slug: SLUG },
        data: { template: "playful-red", particles: c.particle !== "none", effects: JSON.stringify({ opening: c.opening, particle: c.particle, hero: "kenburns", names: "auto" }) },
      });
      for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
        const [off, on] = [await measure(browser, OFF, c.opening, vp), await measure(browser, ON, c.opening, vp)];
        const dir = path.join(OUT, `${c.opening}-${c.particle}-${vp.width}`);
        fs.mkdirSync(dir, { recursive: true });
        for (const [mode, r] of [["off", off], ["on", on]]) {
          r.frames.forEach((f) => fs.writeFileSync(path.join(dir, `${mode}-${f.label}.png`), f.png));
          fs.writeFileSync(path.join(dir, `${mode}-final.png`), r.final);
        }
        const finalDiff = await pixelDiff(off.final, on.final);
        const strip = ({ frames, final, ...rest }) => rest;
        const okMode = (r) =>
          r.errors.length === 0 && r.overlayAtLoad > 0 && r.overlayAfter === 0 && r.heroAnimating && r.namesAnimation !== "none" && !r.overflowX &&
          (c.particle === "none" ? r.particles === 0 : r.particles > 0 && r.particlesMoving) && (r.revealDone ? r.revealDone.visible && r.revealDone.opacity === 1 : true);
        const same = JSON.stringify(off.sections) === JSON.stringify(on.sections) && off.particles === on.particles && off.namesAnimation === on.namesAnimation;
        rows.push({
          case: `${c.opening}/${c.particle}/${vp.width}`,
          verdict: okMode(off) && okMode(on) && same && finalDiff.diffPixels === 0 ? "PASS" : "CHECK",
          off: strip(off),
          on: strip(on),
          finalDiff,
        });
        console.log(rows.at(-1).verdict, rows.at(-1).case, JSON.stringify({ finalDiff, clsOff: off.cls, clsOn: on.cls, particles: [off.particles, on.particles], errors: [off.errors.length, on.errors.length] }));
      }
    }
  } finally {
    await db.invitation.update({ where: { slug: SLUG }, data: original });
    await db.$disconnect();
    await browser.close();
  }
  fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify(rows, null, 2));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
