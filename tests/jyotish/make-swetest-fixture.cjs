/* 用原生 swetest（與 vendor/swisseph 同一版本 v2.10.04 編譯）產生基準值 swetest-fixture.json。
   用法：node tests/jyotish/make-swetest-fixture.cjs <swetest 執行檔> <ephe 目錄>
   每個時刻執行：swetest -b<日.月.年> -ut<時:分:秒> -p1 -sid1 -fPlbs -head -eswe -edir<ephe>
   （月亮、Lahiri 恆星黃道、地心、Swiss Ephemeris 星曆檔）；輸出若含警告（例如找不到星曆檔）即停止。
   <ephe 目錄> 請用 vendor/swisseph/ephe（只有 semo_18、sepl_18）。若目錄另有 swe_deltat.txt，swetest 會改用該檔的 Delta T，
   近年與未來的月亮黃經會和 WASM 差約 0.1 角秒（實測），不再是同條件比對。 */
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const E = require("../../systems/jyotish-engine.js");

const [swetest, ephe] = process.argv.slice(2);
if (!swetest || !ephe) { console.error("用法：node tests/jyotish/make-swetest-fixture.cjs <swetest> <ephe 目錄>"); process.exit(2); }
const cases = JSON.parse(fs.readFileSync(path.join(__dirname, "cases.json"), "utf8"));

const list = cases.instants.map(iso => ({ id: iso, utc: iso }));
cases.births.forEach(b => {
  const [y, m, d] = b.date.split("-").map(Number), [hh, mm] = b.time.split(":").map(Number);
  const c = E.localToUtc(y, m, d, hh, mm, b.tz);
  if (c.length !== 1) throw new Error(b.id + " 換算結果不是唯一：" + c.length);
  list.push({ id: b.id, utc: c[0].utc.toISOString().replace(".000Z", "Z"), local: b.date + " " + b.time, tz: b.tz, offset: E.formatOffset(c[0].offsetMs) });
});

const version = execFileSync(swetest, ["-h"], { encoding: "utf8" }).match(/Version:?\s*([\d.]+)/i);
const rows = list.map(c => {
  const t = new Date(c.utc);
  const date = t.getUTCDate() + "." + (t.getUTCMonth() + 1) + "." + t.getUTCFullYear();
  const time = [t.getUTCHours(), t.getUTCMinutes(), t.getUTCSeconds()].map(n => String(n).padStart(2, "0")).join(":");
  const args = ["-b" + date, "-ut" + time, "-p1", "-sid1", "-fPlbs", "-head", "-eswe", "-edir" + ephe];
  const out = execFileSync(swetest, args, { encoding: "utf8" });
  const m = out.trim().match(/^Moon\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)$/);
  if (!m) throw new Error("swetest 輸出無法解析或含警告（" + c.id + "）：" + out);
  return Object.assign({}, c, { args: args.slice(0, -1).join(" "), moonSidLon: +m[1], moonLat: +m[2], moonSpeed: +m[3] });
});
const fixture = {
  note: "由原生 swetest 實際執行產生，不是手寫數值。比對容許值：月亮恆星黃經差 < 1 角分。",
  generatedBy: "tests/jyotish/make-swetest-fixture.cjs",
  swetestVersion: version ? version[1] : "unknown",
  sidMode: "SE_SIDM_LAHIRI (1)",
  ephemeris: "semo_18.se1, sepl_18.se1",
  edir: "執行時的 -edir 只含上述兩個星曆檔（與 vendor/swisseph/ephe 相同），不含 swe_deltat.txt，因此與 WASM 一樣使用程式庫內建的 Delta T 表",
  rows
};
fs.writeFileSync(path.join(__dirname, "swetest-fixture.json"), JSON.stringify(fixture, null, 1) + "\n");
console.log("寫入 " + rows.length + " 筆；swetest 版本 " + fixture.swetestVersion);
