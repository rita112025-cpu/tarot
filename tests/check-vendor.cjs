/* 檢查 vendor/yijing/hexagrams.js 是否仍是 SOURCE.json 記錄的釘選版本。
   用法：node tests/check-vendor.cjs [yijing repo 本機路徑]
   給了路徑時，另外比對該 checkout 的 data/hexagrams.js 是否與副本相同（用來發現來源已更新、副本落後）。 */
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.resolve(__dirname, "..");
const meta = JSON.parse(fs.readFileSync(path.join(ROOT, "vendor/yijing/SOURCE.json"), "utf8"));
const sha = f => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
let fail = 0;
const local = sha(path.join(ROOT, meta.file));
const ok = local === meta.sha256;
if (!ok) fail++;
console.log((ok ? "PASS" : "FAIL") + "  副本雜湊與 SOURCE.json 相同  " + local);
const src = process.argv[2];
if (src){
  const f = path.join(path.resolve(src), meta.sourcePath);
  if (!fs.existsSync(f)){ console.log("FAIL  找不到 " + f + "（來源分支 " + meta.sourceBranch + " 若尚未合併，該 checkout 的目前分支可能沒有此檔）"); fail++; }
  else { const s = sha(f), same = s === local; if (!same) fail++; console.log((same ? "PASS" : "FAIL") + "  與來源 checkout 的 " + meta.sourcePath + " 相同  " + s); }
} else console.log("SKIP  未提供 yijing checkout 路徑，未比對來源");
process.exit(fail ? 1 : 0);
