/* 印度占星：本站（Swiss Ephemeris WASM）與 Jagannatha Hora（JHora）對照值比對。
   對照值由使用者在 JHora 實際取得後填入 tests/jyotish/jhora-reference.json（範本：jhora-reference.template.json）。
   需求：Node 18+。用法：在 repo 根目錄執行  node tests/jyotish/check-jhora.cjs
   通過條件：每個 case 的月亮星座與 nakshatra 相同，且月亮恆星黃經差 < 1 角分。
   超過 1 角分時只回報實際數值並停止，不調整本站計算去配合（依使用者同意的風險條款）。
   結束碼：0 全部通過；1 有不符；3 對照檔不存在或未填完整。 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const ROOT = path.resolve(__dirname, "../..");
const E = require(ROOT + "/systems/jyotish-engine.js");
const file = path.join(__dirname, "jhora-reference.json");
const NAK = 360 / 27;
if (!fs.existsSync(file)) { console.log("UNVERIFIED  找不到 tests/jyotish/jhora-reference.json：請由 jhora-reference.template.json 複製並填入 JHora 實際數值。"); process.exit(3); }
const ref = JSON.parse(fs.readFileSync(file, "utf8"));
const angDiff = (a, b) => { let d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const filled = c => { const j = c.jhora; return j && Number.isInteger(j.rashiIndex) && Number.isInteger(j.nakshatraIndex) && [j.degInSign.d, j.degInSign.m, j.degInSign.s].every(v => typeof v === "number"); };

(async () => {
  const missing = ref.cases.filter(c => !filled(c)).map(c => c.id);
  if (missing.length) { console.log("UNVERIFIED  以下 case 尚未填寫完整：" + missing.join("、")); process.exit(3); }
  const lib = await E.load({
    factory: require(ROOT + "/vendor/swisseph/swisseph.js"),
    readFile: n => fs.readFileSync(path.join(ROOT, "vendor/swisseph/ephe", n)),
    sha256: b => crypto.createHash("sha256").update(b).digest("hex")
  });
  console.log("JHora 設定（使用者記錄）：" + JSON.stringify(ref.settingsUsed));
  let fail = 0, max = 0;
  ref.cases.forEach(c => {
    const [y, mo, d] = c.localDate.split("-").map(Number), [hh, mi] = c.localTime.split(":").map(Number);
    const cand = E.localToUtc(y, mo, d, hh, mi, c.tz);
    const ours = lib.moon(lib.jdFromDate(cand[0].utc)).lon;
    const j = c.jhora;
    const theirs = (j.rashiIndex - 1) * 30 + j.degInSign.d + j.degInSign.m / 60 + j.degInSign.s / 3600;
    const diff = angDiff(ours, theirs) * 3600; max = Math.max(max, diff);
    const oR = Math.floor(ours / 30) + 1, oN = Math.floor(ours / NAK) + 1, oP = Math.floor((ours - (oN - 1) * NAK) / (NAK / 4)) + 1;
    const ok = oR === j.rashiIndex && oN === j.nakshatraIndex && diff < 60;
    if (!ok) fail++;
    console.log((ok ? "PASS" : "FAIL") + "  " + c.id + "  本站 " + ours.toFixed(5) + "°（星座 " + oR + "、nakshatra " + oN + "、pada " + oP + "）  JHora " + theirs.toFixed(5) + "°（星座 " + j.rashiIndex + "、nakshatra " + j.nakshatraIndex + "、pada " + j.pada + "）  差 " + diff.toFixed(2) + "″" + (j.pada != null && j.pada !== oP ? "  （pada 不同，僅供參考）" : ""));
  });
  console.log("最大差異 " + max.toFixed(2) + " 角秒（容許值 60 角秒）");
  if (fail) console.log("有不符項目：依約定停止並回報以上實際數值，不調整計算。");
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
