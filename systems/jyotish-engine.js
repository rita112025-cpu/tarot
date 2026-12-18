/* 印度占星計算層：載入 Swiss Ephemeris WASM（vendor/swisseph/），算地心、恆星黃道（Lahiri）月亮位置。
   瀏覽器與 Node 測試共用同一份程式。只做天文計算，不含任何詮釋文字。
   授權：AGPL-3.0（見 LICENSE）。 */
(function(root){
  "use strict";

  /* 星曆檔與 SHA-256（取自 Swiss Ephemeris v2.10.04 的 ephe/ 目錄，見 vendor/swisseph/BUILD.md）。
     月亮計算同時需要 semo_18 與 sepl_18；缺任一檔，SE 會改用 Moshier 星曆，本層會把這種情況視為錯誤。 */
  const EPHE_FILES = [
    { name: "semo_18.se1", sha256: "1ca07bd67c24374d77226180c20a4f9996cba013697894810518e7eb582ca4f7", bytes: 1304771 },
    { name: "sepl_18.se1", sha256: "9f057b316b1890a7f9340d0bf92db96edbab4939dbcc54762b62f6a70a059eb0", bytes: 864591 }
  ];
  /* 星曆檔涵蓋範圍：semo_18／sepl_18 為公元 1800–2400 年。本站只接受 1800-01-01 至 2399-12-31（UTC）。 */
  const RANGE = { from: "1800-01-01T00:00:00Z", to: "2399-12-31T23:59:59Z" };
  const SEFLG_SWIEPH = 2;

  function create(Module){
    const lib = {
      version: () => Module.ccall("jy_version", "string", [], []),
      ayanamsaName: () => Module.ccall("jy_ayanamsa_name", "string", [], []),
      sidMode: () => Module.ccall("jy_sidm", "number", [], []),
      julday: (y, m, d, hourUt) => Module.ccall("jy_julday", "number", ["number","number","number","number"], [y, m, d, hourUt]),
      /* jdUt：儒略日（UT）。回傳 {lon, lat, dist, speed, ayanamsa, tropLon, retflag}，角度單位為度 */
      moon(jdUt){
        const p = Module._malloc(8 * 8);
        try{
          const rc = Module.ccall("jy_moon_lahiri", "number", ["number","number"], [jdUt, p]);
          const v = i => Module.getValue(p + 8 * i, "double");
          const serr = Module.ccall("jy_serr", "string", [], []);
          if(rc === -2) throw new Error("沒有使用 Swiss Ephemeris 星曆檔計算（" + (serr || "星曆檔可能缺少") + "），已停止，不改用其他星曆。");
          if(rc !== 0) throw new Error("Swiss Ephemeris 計算錯誤：" + (serr || rc));
          const retflag = v(5);
          if(!(retflag & SEFLG_SWIEPH)) throw new Error("回傳旗標未含 SEFLG_SWIEPH");
          return { lon: v(0), lat: v(1), dist: v(2), speed: v(3), ayanamsa: v(4), tropLon: v(6), retflag, warning: serr };
        } finally { Module._free(p); }
      },
      /* Date（UTC 時刻）→ 儒略日（UT） */
      jdFromDate(date){
        if(!(date instanceof Date) || isNaN(date)) throw new Error("時間無效");
        if(date < new Date(RANGE.from) || date > new Date(RANGE.to)) throw new Error("時間超出星曆範圍（1800–2399 年）");
        const h = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600 + date.getUTCMilliseconds() / 3600000;
        return lib.julday(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), h);
      }
    };
    return lib;
  }

  /* 載入：factory 為 swisseph.js 的 SwissEphModule；readFile(name) 回傳 Uint8Array；sha256(bytes) 回傳十六進位字串 */
  async function load({ factory, readFile, sha256, moduleOptions }){
    const Module = await factory(moduleOptions || {});
    try { Module.FS.mkdir("/ephe"); } catch(e) { /* 已存在 */ }
    for(const f of EPHE_FILES){
      const bytes = await readFile(f.name);
      if(bytes.length !== f.bytes) throw new Error("星曆檔 " + f.name + " 大小不符：" + bytes.length + "，應為 " + f.bytes);
      const h = await sha256(bytes);
      if(h !== f.sha256) throw new Error("星曆檔 " + f.name + " SHA-256 不符");
      Module.FS.writeFile("/ephe/" + f.name, bytes);
    }
    return create(Module);
  }

  /* ---------- 時區換算（D8）：IANA 時區的當地時間 → UTC，使用瀏覽器或 Node 內建的 Intl 時區資料 ---------- */
  const fmtCache = {};
  function isValidTimeZone(tz){
    if(typeof tz !== "string" || !tz.trim()) return false;
    try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch(e) { return false; }
  }
  /* 該時區在 ms（UTC 毫秒）這一刻的偏移：當地時間 − UTC，單位毫秒（含 LMT 的秒數） */
  function tzOffsetMs(tz, ms){
    const f = fmtCache[tz] || (fmtCache[tz] = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    const p = {};
    f.formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; });
    const local = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    return local - Math.floor(ms / 1000) * 1000;
  }
  /* 回傳所有符合的 UTC 時刻：0 個＝該當地時間不存在（例如夏令時間開始的跳時），2 個＝重複（夏令時間結束） */
  function localToUtc(y, m, d, hh, mm, tz){
    if(!isValidTimeZone(tz)) throw new Error("無法辨識的 IANA 時區：" + tz);
    const wall = Date.UTC(y, m - 1, d, hh, mm, 0);
    const back = new Date(wall);
    if(back.getUTCFullYear() !== y || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d || back.getUTCHours() !== hh || back.getUTCMinutes() !== mm) throw new Error("日期或時間無效");
    const offs = new Set([-864e5, -432e5, -36e5 * 3, 0, 36e5 * 3, 432e5, 864e5].map(dt => tzOffsetMs(tz, wall + dt)));
    const hits = new Set();
    offs.forEach(o => { const t = wall - o; if(tzOffsetMs(tz, t) === o) hits.add(t); });
    return [...hits].sort((a, b) => a - b).map(t => ({ utc: new Date(t), offsetMs: wall - t }));
  }
  function formatOffset(ms){
    const sign = ms < 0 ? "−" : "+", a = Math.abs(ms) / 1000;
    const h = Math.floor(a / 3600), mi = Math.floor(a % 3600 / 60), s = Math.round(a % 60);
    return "UTC" + sign + String(h).padStart(2, "0") + ":" + String(mi).padStart(2, "0") + (s ? ":" + String(s).padStart(2, "0") : "");
  }

  const api = { EPHE_FILES, RANGE, load, isValidTimeZone, tzOffsetMs, localToUtc, formatOffset };
  if(typeof module === "object" && module.exports) module.exports = api;
  else root.JyEngine = api;
})(typeof self !== "undefined" ? self : this);
