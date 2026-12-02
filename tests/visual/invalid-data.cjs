// Checkpoint C13 – dữ liệu hỏng / độc hại: không sập, không 500, không XSS, dự phòng đúng như Checkpoint B.
//   NODE_PATH=... node tests/visual/invalid-data.cjs --db <CSDL bản sao> --prisma <@prisma/client> \
//     --off http://localhost:3136 --on http://localhost:3137 --slug <slug> [--server-log <file log của server ON>]
const { chromium } = require("playwright-core");
const fs = require("node:fs");
const path = require("node:path");

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, a) => (v.startsWith("--") ? [...acc, [v.slice(2), a[i + 1]]] : acc), []));
const { db: DB_FILE, prisma: PRISMA, off: OFF, on: ON, slug: SLUG } = args;
if (path.resolve(DB_FILE).toLowerCase() === path.resolve(__dirname, "../../prisma/dev.db").toLowerCase()) throw new Error("Từ chối: CSDL dự án");
const { PrismaClient } = require(PRISMA);
const db = new PrismaClient({ datasources: { db: { url: `file:${DB_FILE}` } } });
const XSS_GUEST = `<script>alert("guest")</script><img src=x onerror=alert(1)>`;

const CASES = [
  { id: "template-empty", data: { template: "" }, expect: "legacy-minimal" },
  { id: "template-unknown", data: { template: "unknown-template" }, expect: "legacy-minimal" },
  { id: "template-path-traversal", data: { template: "../../etc/passwd" }, expect: "legacy-minimal" },
  { id: "template-javascript", data: { template: "javascript:alert(1)" }, expect: "legacy-minimal" },
  { id: "accent-javascript", data: { template: "playful-red", accent: "javascript:alert(1)" }, expect: "playful" },
  { id: "accent-css-injection", data: { template: "playful-red", accent: "red;background:url(https://evil.example/x)" }, expect: "playful" },
  { id: "effects-broken-json", data: { template: "playful-red", effects: "{invalid" }, expect: "playful" },
  { id: "effects-not-object", data: { template: "playful-red", effects: "[1,2,3]" }, expect: "playful" },
  { id: "effects-html", data: { template: "playful-red", effects: JSON.stringify({ opening: "<img src=x onerror=alert(1)>", particle: "</script>", hero: 42, names: null }) }, expect: "playful" },
  { id: "guest-xss", data: { template: "playful-red" }, guest: XSS_GUEST, expect: "playful" },
];

(async () => {
  const inv = await db.invitation.findUnique({ where: { slug: SLUG } });
  const original = { template: inv.template, accent: inv.accent, effects: inv.effects };
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "msedge" });
  const rows = [];
  try {
    for (const c of CASES) {
      await db.invitation.update({ where: { slug: SLUG }, data: { ...original, accent: null, effects: "{}", ...c.data } });
      const per = {};
      for (const [mode, base] of [["off", OFF], ["on", ON]]) {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
        const page = await ctx.newPage();
        const dialogs = [];
        const errors = [];
        page.on("dialog", (d) => {
          dialogs.push(d.message());
          d.dismiss().catch(() => {});
        });
        page.on("pageerror", (e) => errors.push(e.message.slice(0, 140)));
        page.on("console", (m) => m.type() === "error" && !/ERR_FAILED/.test(m.text()) && errors.push(m.text().slice(0, 140)));
        await page.route((u) => u.pathname.startsWith("/api/music/") || u.hostname !== "localhost", (r) => r.abort());
        const res = await page.goto(`${base}/thiep/${SLUG}?khach=${encodeURIComponent(c.guest ?? "Anh Minh")}`, { waitUntil: "load" });
        const btn = page.locator("button:visible").filter({ hasText: /Mở thiệp|Kéo rèm|Mở cổng|Lật trang|Mở cuộn thư/ }).last();
        if (await btn.count()) {
          await btn.click({ force: true });
          await page.waitForTimeout(3600);
        }
        const info = await page.evaluate(() => {
          const root = document.querySelector("article.inv-stage")?.parentElement;
          const cs = root ? getComputedStyle(root) : null;
          return {
            family: document.querySelector("header")?.textContent?.includes("Just married") ? "playful" : "other",
            accentVar: cs?.getPropertyValue("--inv-accent").trim() ?? null,
            injectedImg: !!document.querySelector("img[src='x']"),
            injectedScript: [...document.querySelectorAll("script")].some((s) => s.textContent.includes('alert("guest")') && !s.src && !s.textContent.includes("self.__next_f")),
            guestText: document.body.innerText.includes('<script>alert("guest")</script>'),
            hasLayout: document.documentElement.innerHTML.includes('\\"layout\\":{\\"templateId'),
          };
        });
        per[mode] = { status: res.status(), dialogs, errors, ...info };
        await ctx.close();
      }
      const safe = (r) => r.status === 200 && r.dialogs.length === 0 && !r.injectedImg && !r.injectedScript && r.errors.length === 0;
      const fallbackOk = c.expect === "legacy-minimal" ? !per.on.hasLayout && per.on.family === "other" && per.off.family === "other" : per.on.family === "playful" && per.off.family === "playful";
      rows.push({ id: c.id, verdict: safe(per.off) && safe(per.on) && fallbackOk ? "PASS" : "FAIL", off: per.off, on: per.on });
      console.log(rows.at(-1).verdict, c.id, JSON.stringify({ status: [per.off.status, per.on.status], accent: [per.off.accentVar, per.on.accentVar], layout: per.on.hasLayout, dialogs: per.off.dialogs.length + per.on.dialogs.length, guestEscaped: per.on.guestText }));
    }
  } finally {
    await db.invitation.update({ where: { slug: SLUG }, data: original });
    await db.$disconnect();
    await browser.close();
  }
  // Log server: không được chứa dữ liệu thiệp (tên cô dâu/chú rể, tên khách)
  if (args["server-log"] && fs.existsSync(args["server-log"])) {
    const log = fs.readFileSync(args["server-log"], "utf8");
    const leaked = [inv.groomName, inv.brideName, "Anh Minh", 'alert("guest")'].filter((s) => s && log.includes(s));
    console.log("server log:", leaked.length ? `LỘ DỮ LIỆU: ${leaked.join(", ")}` : `không chứa dữ liệu thiệp (${log.length} byte log)`);
    rows.push({ id: "server-log", verdict: leaked.length ? "FAIL" : "PASS", leaked });
  }
  fs.mkdirSync(path.join(__dirname, "checkpoint-c"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "checkpoint-c", "invalid-data.json"), JSON.stringify(rows, null, 2));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
