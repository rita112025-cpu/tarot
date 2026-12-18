/* La Vera Sibilla 資料檢查：data/sibilla-data.js 與 data/sources/la-vera-sibilla-52-cards.csv 逐列比對。
   需求：Node 18+。用法：在 repo 根目錄執行  node tests/check-sibilla.cjs
   檢查：CSV 的 SHA-256 與資料檔記錄相同；52 列的 6 個 CSV 欄位逐字相同、順序相同；
   每張有中文名與正逆位關鍵字、牌義（共 104 條）；牌義不含禁用字詞。 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");
const ROOT = path.resolve(__dirname, "..");
const FORBIDDEN = ["綜合結論", "交叉驗證", "準確", "一定會", "必定", "注定"];
const COLS = ["suit_it", "suit_en", "rank", "playing_card", "name_it", "name_en"];

function parseCsv(text){
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++){
    const ch = text[i];
    if (q){ if (ch === '"'){ if (text[i + 1] === '"'){ f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true;
    else if (ch === ","){ row.push(f); f = ""; }
    else if (ch === "\n" || ch === "\r"){ if (ch === "\r" && text[i + 1] === "\n") i++; row.push(f); f = ""; if (row.some(Boolean)) rows.push(row); row = []; }
    else f += ch;
  }
  if (f || row.length){ row.push(f); rows.push(row); }
  return rows;
}

const raw = fs.readFileSync(path.join(ROOT, "data/sources/la-vera-sibilla-52-cards.csv"));
const ctx = {};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data/sibilla-data.js"), "utf8") + ";this.SIBILLA=SIBILLA;this.SIBILLA_META=SIBILLA_META;", ctx);
const { SIBILLA, SIBILLA_META } = ctx;
let fail = 0;
const pr = (ok, msg) => { if (!ok) fail++; console.log((ok ? "PASS" : "FAIL") + "  " + msg); };

const sha = crypto.createHash("sha256").update(raw).digest("hex");
pr(sha === SIBILLA_META.csvSha256, "CSV SHA-256 與資料檔記錄相同（" + sha.slice(0, 12) + "…）");
const rows = parseCsv(raw.toString("utf8"));
pr(rows[0].join() === COLS.join(), "CSV 欄位：" + rows[0].join(","));
const body = rows.slice(1);
pr(body.length === 52 && SIBILLA.length === 52, "CSV " + body.length + " 列、資料檔 " + SIBILLA.length + " 張");
const diffs = [];
body.forEach((r, i) => COLS.forEach((c, j) => { if (!SIBILLA[i] || SIBILLA[i][c] !== r[j]) diffs.push((i + 2) + " 列 " + c + "：CSV「" + r[j] + "」資料檔「" + (SIBILLA[i] && SIBILLA[i][c]) + "」"); }));
pr(diffs.length === 0, "52 列 × 6 欄逐字相同、順序相同" + (diffs.length ? "：" + diffs.slice(0, 5).join("；") : ""));
pr(new Set(SIBILLA.map(c => c.suit_en + "-" + c.rank)).size === 52, "撲克牌（花色＋點數）52 個不重複");
const texts = SIBILLA.flatMap(c => [c.up, c.rev]);
pr(SIBILLA.every(c => c.zh) && texts.length === 104 && texts.every(t => t.text && t.kw.length && t.kw.every(Boolean)), "中文名 52 個、正逆位關鍵字與牌義 104 條齊全");
pr(new Set(texts.map(t => t.text)).size === 104, "104 條牌義彼此不重複");
const hits = [];
SIBILLA.forEach(c => [c.zh, ...c.up.kw, c.up.text, ...c.rev.kw, c.rev.text].forEach(s => FORBIDDEN.forEach(w => { if (s.includes(w)) hits.push(c.playing_card + "：" + w); })));
pr(hits.length === 0, "牌義不含禁用字詞 " + FORBIDDEN.join("／") + (hits.length ? "：" + hits.join("、") : ""));
pr(SIBILLA_META.textSource === "self-authored", "牌義來源標記為 self-authored（本站自撰）");
console.log("\nFAIL " + fail);
process.exit(fail ? 1 : 0);
