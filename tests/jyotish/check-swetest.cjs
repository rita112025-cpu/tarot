/* 印度占星：WASM（vendor/swisseph）與原生 swetest 基準值（swetest-fixture.json）比對。
   需求：Node 18+。用法：在 repo 根目錄執行  node tests/jyotish/check-swetest.cjs
   檢查：月亮恆星黃經差 < 1 角分；並列出實際最大差異；J2 測試出生資料的時區換算與基準一致。 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const ROOT = path.resolve(__dirname, "../..");
const E = require(ROOT + "/systems/jyotish-engine.js");
const fx = JSON.parse(fs.readFileSync(path.join(__dirname, "swetest-fixture.json"), "utf8"));
const cases = JSON.parse(fs.readFileSync(path.join(__dirname, "cases.json"), "utf8"));
const angDiff = (a, b) => { let d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

(async () => {
  const lib = await E.load({
    factory: require(ROOT + "/vendor/swisseph/swisseph.js"),
    readFile: n => fs.readFileSync(path.join(ROOT, "vendor/swisseph/ephe", n)),
    sha256: b => crypto.createHash("sha256").update(b).digest("hex")
  });
  let fail = 0, max = 0;
  const pr = (ok, msg) => { if (!ok) fail++; console.log((ok ? "PASS" : "FAIL") + "  " + msg); };
  pr(lib.version() === fx.swetestVersion, "WASM 版本 " + lib.version() + " 與 swetest 版本 " + fx.swetestVersion + " 相同");
  pr(lib.sidMode() === 1 && lib.ayanamsaName() === "Lahiri", "ayanamsa：" + lib.ayanamsaName() + "（SE_SIDM_LAHIRI = " + lib.sidMode() + "）");
  pr(fx.rows.length >= 10, "基準時刻 " + fx.rows.length + " 筆（至少 10 筆）");
  fx.rows.forEach(r => {
    const m = lib.moon(lib.jdFromDate(new Date(r.utc)));
    const d = angDiff(m.lon, r.moonSidLon) * 3600;
    max = Math.max(max, d);
    pr(d < 60, r.id + "  WASM " + m.lon.toFixed(7) + "°  swetest " + r.moonSidLon.toFixed(7) + "°  差 " + d.toFixed(4) + "″");
  });
  console.log("最大差異 " + max.toFixed(4) + " 角秒（容許值 60 角秒）");
  cases.births.forEach(b => {
    const [y, mo, d] = b.date.split("-").map(Number), [hh, mi] = b.time.split(":").map(Number);
    const c = E.localToUtc(y, mo, d, hh, mi, b.tz);
    const row = fx.rows.find(r => r.id === b.id);
    pr(c.length === 1 && row && c[0].utc.toISOString().replace(".000Z", "Z") === row.utc, b.id + " 時區換算 " + b.date + " " + b.time + " " + b.tz + " → " + (c[0] ? c[0].utc.toISOString() + " " + E.formatOffset(c[0].offsetMs) : "無"));
  });
  /* 星曆檔缺少時不得改用 Moshier */
  const raw = await require(ROOT + "/vendor/swisseph/swisseph.js")({});
  let threw = "";
  try {
    raw.FS.mkdir("/ephe");
    raw.FS.writeFile("/ephe/semo_18.se1", fs.readFileSync(path.join(ROOT, "vendor/swisseph/ephe/semo_18.se1")));
    const p = raw._malloc(64);
    const rc = raw.ccall("jy_moon_lahiri", "number", ["number", "number"], [2451545.0, p]);
    threw = "rc=" + rc + " " + raw.ccall("jy_serr", "string", [], []);
  } catch (e) { threw = e.message; }
  pr(/^rc=-2 /.test(threw), "只有 semo_18（缺 sepl_18）時回傳 -2，不改用 Moshier：" + threw.slice(0, 90));
  console.log("\nFAIL " + fail);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
