// Checkpoint C – chạy ma trận kiểm tra playful-red: mỗi ca đổi dữ liệu thiệp thử (CSDL bản sao kiểm tra),
// chụp song song server engine OFF và ON (cùng bản build), so pixel + so DOM. Có khác biệt → chụp lại lần 2 để tách nhiễu.
// Cuối cùng khôi phục dữ liệu thiệp như trước khi chạy.
//
//   NODE_PATH=<node_modules có playwright-core> node tests/visual/checkpoint-c.cjs \
//     --db D:/WebVL-verify/prisma/dev.db --prisma D:/WebVL-verify/node_modules/@prisma/client \
//     --off http://localhost:3136 --on http://localhost:3137 --slug <slug> --out tests/visual/checkpoint-c
//   Thêm --order-servers "A1=http://localhost:3138,A2=http://localhost:3139,C9=http://localhost:3140" cho ca đổi thứ tự (server ON
//   khởi động với WEBVL_TEMPLATE_TEST_SECTIONS tương ứng – xem docs/CHECKPOINT_C_ANALYSIS.md).
const { execFile } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, a) => (v.startsWith("--") ? [...acc, [v.slice(2), a[i + 1]]] : acc), []));
const { db: DB_FILE, prisma: PRISMA, off: OFF, on: ON, slug: SLUG } = args;
const OUT = path.resolve(args.out ?? "tests/visual/checkpoint-c");
const ONLY = args.only ? args.only.split(",") : null;
if (!DB_FILE || !PRISMA || !OFF || !ON || !SLUG) throw new Error("Thiếu --db / --prisma / --off / --on / --slug");
// Không bao giờ chạy trên CSDL thật của dự án
if (path.resolve(DB_FILE).toLowerCase() === path.resolve(__dirname, "../../prisma/dev.db").toLowerCase()) throw new Error("Từ chối: --db là CSDL của dự án");

const { PrismaClient } = require(PRISMA);
const db = new PrismaClient({ datasources: { db: { url: `file:${DB_FILE}` } } });
const CAPTURE = path.join(__dirname, "capture-invitation.cjs");
const DIFF = path.join(__dirname, "diff.cjs");
const SMALL = "1440x900,390x844";

const run = (file, argv, env = {}) =>
  new Promise((resolve) => execFile(process.execPath, [file, ...argv], { env: { ...process.env, ...env }, maxBuffer: 1 << 24 }, (err, stdout, stderr) => resolve({ code: err ? err.code ?? 1 : 0, stdout, stderr })));
const readJson = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null);

const ev = (title, date, time, venue) => ({ title, date, time, lunar: "", venue, address: venue ? "194 Hoàng Văn Thụ, Phú Nhuận, TP. Hồ Chí Minh" : "", mapUrl: "" });

async function main() {
  const inv = await db.invitation.findUnique({ where: { slug: SLUG } });
  if (!inv) throw new Error(`Không có thiệp ${SLUG}`);
  const original = { ...inv };
  const many = await db.album.findFirst({ where: { category: { not: "invitation" } }, orderBy: { photos: { _count: "desc" } }, include: { _count: { select: { photos: true } } } });
  const empty = await db.album.create({ data: { category: "invitation", slug: `checkpoint-c-empty-${Date.now()}`, title: "Checkpoint C – album rỗng" } });
  const fx = (o) => JSON.stringify({ opening: "envelope", particle: "auto", hero: "kenburns", names: "auto", ...o });
  const base = { template: "playful-red", accent: null, effects: fx({}), particles: true, rsvpEnabled: true, wishesEnabled: true, events: original.events, albumId: original.albumId };

  const cases = [
    ...["envelope", "curtain", "gate", "book", "scroll"].map((o) => ({ id: `opening-${o}`, group: "Opening", data: { effects: fx({ opening: o }) }, vp: "all" })),
    { id: "accent-null", group: "Accent", data: {}, vp: "all" },
    ...["#8b0000", "#d97706", "#2563eb"].map((c) => ({ id: `accent-${c.slice(1)}`, group: "Accent", data: { accent: c }, vp: "all" })),
    ...[
      [true, true],
      [true, false],
      [false, true],
      [false, false],
    ].map(([r, w]) => ({ id: `rsvp-${r ? "on" : "off"}-wishes-${w ? "on" : "off"}`, group: "RSVP/Wishes", data: { rsvpEnabled: r, wishesEnabled: w }, vp: "all" })),
    { id: "events-many", group: "Events", data: { events: JSON.stringify([ev("Lễ vu quy", "2026-12-19", "09:00", "Tư gia nhà gái"), ev("Lễ thành hôn", "2026-12-20", "11:00", "White Palace"), ev("Tiệc cưới", "2026-12-20", "18:00", "")]) }, vp: SMALL },
    { id: "events-one", group: "Events", data: {}, vp: SMALL },
    { id: "events-none", group: "Events", data: { events: "[]" }, vp: SMALL },
    { id: `album-many-${many?._count.photos ?? 0}`, group: "Album", data: { albumId: many?.id ?? original.albumId }, vp: SMALL },
    { id: "album-few", group: "Album", data: {}, vp: SMALL },
    { id: "album-none", group: "Album", data: { albumId: empty.id }, vp: SMALL },
    { id: "particles-auto", group: "Particles", data: { effects: fx({ particle: "auto" }) }, vp: SMALL },
    { id: "particles-none", group: "Particles", data: { effects: fx({ particle: "none" }), particles: false }, vp: SMALL },
    ...["kenburns", "slideshow", "parallax", "still"].map((h) => ({ id: `hero-${h}`, group: "Hero", data: { effects: fx({ hero: h }) }, vp: SMALL })),
    ...["write", "typewriter", "letters", "fade"].map((n) => ({ id: `names-${n}`, group: "Hero", data: { effects: fx({ hero: "still", names: n }) }, vp: SMALL })),
  ].filter((c) => !ONLY || ONLY.includes(c.id) || ONLY.includes(c.group));

  const results = [];
  try {
    for (const c of cases) {
      await db.invitation.update({ where: { slug: SLUG }, data: { ...base, ...c.data } });
      const attempt = async (n) => {
        const dir = (mode) => path.join(OUT, c.id, `${mode}-${n}`);
        const vpArgs = c.vp === "all" ? [] : ["--viewports", c.vp];
        const capOff = () => run(CAPTURE, ["--base", OFF, "--slug", SLUG, "--out", dir("off"), ...vpArgs]);
        const capOn = () => run(CAPTURE, ["--base", ON, "--slug", SLUG, "--out", dir("on"), ...vpArgs]);
        // --sequential: chụp lần lượt (máy không bị chia tải) – dùng để tái lập ca nghi nhiễu
        const [off, on] = args.sequential ? [await capOff(), await capOn()] : await Promise.all([capOff(), capOn()]);
        if (off.code || on.code) return { error: (off.stderr || on.stderr).slice(0, 400) };
        await run(DIFF, [dir("off"), dir("on"), path.join(OUT, c.id, `diff-${n}`)], { DIFF_QUIET: "1" });
        const diff = readJson(path.join(OUT, c.id, `diff-${n}`, "results.json"));
        const ro = readJson(path.join(dir("off"), "report.json"));
        const rn = readJson(path.join(dir("on"), "report.json"));
        return { diff, off: ro, on: rn };
      };
      let a = await attempt(1);
      let retried = null;
      if (!a.error && a.diff.changed) {
        retried = await attempt(2);
      }
      results.push(summarize(c, a, retried));
      console.log(`${results.at(-1).verdict.padEnd(6)} ${c.id}  ${results.at(-1).note}`);
    }
  } finally {
    await db.invitation.update({
      where: { slug: SLUG },
      data: { template: original.template, accent: original.accent, effects: original.effects, particles: original.particles, rsvpEnabled: original.rsvpEnabled, wishesEnabled: original.wishesEnabled, events: original.events, albumId: original.albumId },
    });
    await db.album.delete({ where: { id: empty.id } }).catch(() => {});
    await db.$disconnect();
  }
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "matrix.json"), JSON.stringify(results, null, 2));
}

/** Đánh giá một ca: DOM ON = OFF, không section rỗng, không khoảng hở, không tràn ngang, không lỗi; pixel: 0 hoặc nhiễu tái lập được */
function summarize(c, a, b) {
  if (a.error) return { id: c.id, group: c.group, verdict: "ERROR", note: a.error };
  const domOf = (r) => JSON.stringify(Object.fromEntries(Object.entries(r.dom).map(([k, v]) => [k, { ...v, hasLayoutProp: undefined }])));
  const domSame = domOf(a.off) === domOf(a.on);
  const layoutOk = Object.values(a.on.dom).every((d) => d.hasLayoutProp) && Object.values(a.off.dom).every((d) => !d.hasLayoutProp);
  const structural = Object.values(a.on.dom).every((d) => d.sections.every((s) => !s.empty && s.height > 0) && d.gaps.every((g) => g === 0) && !d.overflowX && d.articleHeight === d.sumOfSections);
  const errors = [...a.off.errors, ...a.on.errors];
  const pixel = !a.diff.changed ? "0 điểm khác" : null;
  let noise = null;
  if (a.diff.changed && b && !b.error) {
    // Lần 2: nếu khác biệt biến mất hoặc rơi vào ảnh/khung khác → nhiễu chụp; nếu lặp lại y hệt → khác biệt thật
    const changed1 = a.diff.rows.filter((r) => r.diffPixels).map((r) => `${r.file}:${r.diffPixels}`);
    const changed2 = b.diff.rows.filter((r) => r.diffPixels).map((r) => `${r.file}:${r.diffPixels}`);
    const over8 = [...a.diff.rows, ...b.diff.rows].some((r) => r.diffPixelsOver8 > 0);
    const repeated = changed1.filter((x) => changed2.includes(x));
    noise = { attempt1: changed1, attempt2: changed2, repeatedIdentically: repeated, anyOver8: over8 };
  }
  const pixelOk = !a.diff.changed || (noise && noise.repeatedIdentically.length === 0);
  const ok = domSame && layoutOk && structural && errors.length === 0 && pixelOk;
  const sections = Object.values(a.on.dom)[0]?.sections.map((s) => s.tag === "section" ? s.title : s.tag).join(" › ");
  return {
    id: c.id,
    group: c.group,
    verdict: ok ? "PASS" : "FAIL",
    note: [pixel ?? `lệch lần 1 ${noise ? `→ lần 2 ${noise.attempt2.length ? noise.attempt2.join(" ") : "0"}` : ""}`, domSame ? "DOM ON=OFF" : "DOM KHÁC", layoutOk ? "" : "layout prop sai", structural ? "" : "cấu trúc lỗi", errors.length ? `${errors.length} lỗi console` : ""].filter(Boolean).join(" · "),
    sections,
    diff1: a.diff.rows.filter((r) => r.diffPixels),
    noise,
    errors,
  };
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
