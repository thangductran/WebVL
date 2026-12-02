// So sánh pixel hai thư mục ảnh (baseline ↔ current) bằng sharp có sẵn trong dự án.
//   node tests/visual/diff.cjs <baseline-dir> <current-dir> [<diff-dir>]
// Mỗi ảnh: kích thước phải trùng; đếm điểm ảnh khác (chính xác, và ngưỡng > 8/255 mỗi kênh); xuất ảnh chênh lệch tô đỏ.
// Thoát mã 1 nếu có ảnh khác.
const sharp = require("sharp");
const fs = require("node:fs");
const path = require("node:path");

const [baseDir, curDir, diffDir = path.join(path.dirname(curDir), "diff")] = process.argv.slice(2);
if (!baseDir || !curDir) throw new Error("Cách dùng: node tests/visual/diff.cjs <baseline> <current> [diff]");
fs.mkdirSync(diffDir, { recursive: true });

(async () => {
  const files = fs.readdirSync(baseDir).filter((f) => f.endsWith(".png")).sort();
  let changed = 0;
  const rows = [];
  for (const f of files) {
    const cur = path.join(curDir, f);
    if (!fs.existsSync(cur)) {
      rows.push({ file: f, result: "THIẾU ẢNH SAU" });
      changed++;
      continue;
    }
    const a = await sharp(path.join(baseDir, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const b = await sharp(cur).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (a.info.width !== b.info.width || a.info.height !== b.info.height) {
      rows.push({ file: f, result: `KHÁC KÍCH THƯỚC ${a.info.width}x${a.info.height} → ${b.info.width}x${b.info.height}` });
      changed++;
      continue;
    }
    const n = a.info.width * a.info.height;
    const out = Buffer.alloc(n * 4);
    let exact = 0;
    let tolerant = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      const d = Math.max(Math.abs(a.data[o] - b.data[o]), Math.abs(a.data[o + 1] - b.data[o + 1]), Math.abs(a.data[o + 2] - b.data[o + 2]));
      if (d > 0) exact++;
      if (d > 8) tolerant++;
      // Ảnh chênh lệch: nền ảnh gốc mờ, điểm khác tô đỏ
      out[o] = d > 0 ? 255 : a.data[o] * 0.25 + 191;
      out[o + 1] = d > 0 ? 0 : a.data[o + 1] * 0.25 + 191;
      out[o + 2] = d > 0 ? 0 : a.data[o + 2] * 0.25 + 191;
      out[o + 3] = 255;
    }
    if (exact) {
      changed++;
      await sharp(out, { raw: { width: a.info.width, height: a.info.height, channels: 4 } }).png().toFile(path.join(diffDir, f));
    }
    rows.push({ file: f, size: `${a.info.width}x${a.info.height}`, diffPixels: exact, diffPixelsOver8: tolerant, pct: +((exact / n) * 100).toFixed(4) });
  }
  fs.writeFileSync(path.join(diffDir, "results.json"), JSON.stringify({ changed, total: files.length, rows }, null, 2));
  if (!process.env.DIFF_QUIET) console.table(rows);
  console.log(changed ? `✗ ${changed}/${files.length} ảnh khác` : `✓ ${files.length}/${files.length} ảnh giống hệt (0 điểm ảnh khác)`);
  process.exit(changed ? 1 : 0);
})();
