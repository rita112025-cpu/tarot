/* multi.html 驗收檢查（對應整合規格 §8 的 A2–A10，以及資料檢查失敗時的降級行為）。
   五個系統：易經、塔羅、古典雷諾曼、La Vera Sibilla、印度占星（月亮）。印度占星的數值另見 tests/jyotish/。
   需求：Node 18+ 與 Playwright（npm i --no-save playwright，並安裝 Chromium）。
   用法：在 repo 根目錄執行  node tests/multi-checks.cjs
   以內建的本機 HTTP 伺服器提供檔案，不連外部網路。 */
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".avif": "image/avif", ".json": "application/json", ".wasm": "application/wasm", ".se1": "application/octet-stream" };
const ALL = ["yijing", "tarot", "lenormand", "sibilla", "jyotish"];
const LABELS = ["易經", "塔羅", "古典雷諾曼", "La Vera Sibilla", "印度占星（月亮）"];
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, "jyotish/swetest-fixture.json"), "utf8"));
const FORBIDDEN = ["綜合結論", "交叉驗證", "準確", "一定會"];
const ALLOWED_SRC = ["computed", "traditional", "self-authored", "user-provided"];
const RUNS = 20;

const results = [];
const check = (id, name, pass, detail) => { results.push({ id, name, pass: !!pass, detail: detail || "" }); };

function serve(){
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (p.endsWith("/")) p += "index.html";
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" });
      fs.createReadStream(f).pipe(rsp);
    }).listen(0, "127.0.0.1", () => res(srv));
  });
}

(async () => {
  /* A6：整合頁與轉接檔不得使用 Math.random */
  const a6Files = ["multi.html", ...fs.readdirSync(path.join(ROOT, "systems")).map(f => "systems/" + f)];
  const a6Hits = a6Files.filter(f => fs.readFileSync(path.join(ROOT, f), "utf8").includes("Math.random"));
  check("A6", "multi.html 與 systems/*.js 不含 Math.random", a6Hits.length === 0, a6Hits.join(", "));

  const srv = await serve();
  const origin = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const errors = [], foreign = [], bad = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  page.on("request", r => { if (!r.url().startsWith(origin + "/")) foreign.push(r.url()); });
  page.on("response", r => { if (r.status() >= 400) bad.push(r.status() + " " + r.url()); });

  await page.goto(origin + "/multi.html", { waitUntil: "load" });
  const lsBefore = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));

  /* A7：資料檢查與筆數 */
  const v = await page.evaluate(() => MULTI_SYSTEMS.map(s => ({ id: s.id, r: s.validate() })));
  v.forEach(({ id, r }) => check("A7", id + " 資料檢查", r.pass, r.items.filter(i => !i.pass).map(i => i.name + " " + i.detail).join("；")));
  const counts = await page.evaluate(() => ({ hex: Object.keys(HEXAGRAMS).length, len: DATA.length, major: MAJOR.length, minor: Object.values(SUITS).reduce((a, s) => a + s.cards.length, 0), sib: SIBILLA.length, rashi: JY_RASHI.length, nak: JY_NAKSHATRA.length }));
  check("A7", "易經 64、塔羅 78、雷諾曼 36、Sibilla 52、星座 12、nakshatra 27", counts.hex === 64 && counts.major + counts.minor === 78 && counts.len === 36 && counts.sib === 52 && counts.rashi === 12 && counts.nak === 27, JSON.stringify(counts));
  const defaults = await page.evaluate(() => [...document.querySelectorAll('input[name="sys"]')].map(i => i.value + ":" + i.checked).join(","));
  check("UI", "預設勾選：印度占星預設不勾選（第一次使用才下載計算程式），其他四個勾選", defaults === "yijing:true,tarot:true,lenormand:true,sibilla:true,jyotish:false", defaults);
  await page.check('input[value="jyotish"]');

  /* 多次執行，涵蓋不同張數組合 */
  let a2 = true, a3 = true, a4 = [], prompts = 0, cardsSeen = 0, revSeen = 0, upSeen = 0, jyPrompt = 0;
  for (let i = 0; i < RUNS; i++){
    await page.fill("#q", i % 2 ? "" : "下個月的工作安排");
    await page.selectOption("#opt-tarot", i % 3 ? "3" : "1");
    await page.selectOption("#opt-lenormand", i % 4 ? "3" : "1");
    await page.selectOption("#opt-sibilla", i % 5 ? "3" : "1");
    await page.click("#run");
    await page.waitForFunction(() => !document.getElementById("run").disabled, null, { timeout: 30000 });
    const snap = await page.evaluate(() => ({
      cards: [...document.querySelectorAll(".sys-card")].map(c => ({ sys: c.dataset.system, banner: !!c.querySelector(".sym-banner"), failed: c.classList.contains("failed") })),
      srcTags: [...document.querySelectorAll(".src-tag")].map(t => t.dataset.src),
      itemSrc: [...document.querySelectorAll("[data-text-source]")].map(t => t.dataset.textSource),
      text: document.body.innerText,
      prompt: document.getElementById("aiMulti-p").textContent,
      orient: [...document.querySelectorAll('.sys-card[data-system="sibilla"] figcaption')].map(f => f.textContent)
    }));
    snap.orient.forEach(o => { if (o.endsWith("逆位")) revSeen++; else if (o.endsWith("正位")) upSeen++; });
    cardsSeen += snap.cards.length;
    if (snap.cards.length !== 5 || snap.cards.some(c => !c.banner || c.failed)) a2 = false;
    if (!snap.itemSrc.length || snap.itemSrc.some(s => !ALLOWED_SRC.includes(s)) || snap.srcTags.some(s => !ALLOWED_SRC.includes(s))) a3 = false;
    FORBIDDEN.forEach(w => { if (snap.text.includes(w)) a4.push("頁面:" + w); if (snap.prompt.includes(w)) a4.push("提示詞:" + w); });
    if (LABELS.every(l => snap.prompt.includes("：" + l + " ═══")) && snap.prompt.includes("不得因為多個系統的結果相近")) prompts++;
    if (/黃道：恆星黃道/.test(snap.prompt) && /ayanamsa：Lahiri（Swiss Ephemeris SE_SIDM_LAHIRI = 1），數值 \d+\.\d{4}°/.test(snap.prompt) && /計算時間（UTC）：\d{4}-\d\d-\d\d \d\d:\d\d:\d\d UTC/.test(snap.prompt)) jyPrompt++;
  }
  check("Sibilla", "正逆位兩種都出現（" + RUNS + " 次執行：正位 " + upSeen + "、逆位 " + revSeen + "）", revSeen > 0 && upSeen > 0);
  check("§3.4", "印度占星段落寫明恆星黃道、ayanamsa 名稱與數值、計算時間（UTC）", jyPrompt === RUNS, jyPrompt + "/" + RUNS);
  check("A2", "每個系統卡片都有象徵性標示（" + RUNS + " 次執行，共 " + cardsSeen + " 張卡片）", a2);
  check("A3", "每段結果文字的來源標籤屬於允許值", a3);
  check("A4", "頁面與提示詞不含禁用字詞 " + FORBIDDEN.join("／"), a4.length === 0, [...new Set(a4)].join(", "));
  check("§3.4", "合併提示詞列出五個系統並含「結果相近不提高可信度」規則", prompts === RUNS, prompts + "/" + RUNS);

  /* 印度占星 J2：出生月亮（測試資料 B1，虛構） */
  const B1 = FIX.rows.find(r => r.id === "B1");
  const jyRun = async () => { await page.click("#run"); await page.waitForFunction(() => !document.getElementById("run").disabled, null, { timeout: 30000 }); };
  const jyText = () => page.evaluate(() => { const c = document.querySelector('.sys-card[data-system="jyotish"]'); return c ? c.innerText : ""; });
  await page.selectOption("#opt-jyotish", "J2");
  await page.fill("#jyDate", "1975-07-15"); await page.fill("#jyTime", "06:30"); await page.fill("#jyTz", "Asia/Taipei");
  const conv = await page.textContent("#jyConv");
  check("J2", "時區換算顯示 UTC 偏移給使用者確認（1975 台灣夏令時間 → UTC+09:00）", conv.includes("UTC+09:00") && conv.includes("1975-07-14 21:30:00 UTC"), conv);
  const errBefore = errors.length;
  await jyRun();
  check("J2", "未勾選「已確認換算」時不計算，卡片提示原因，且不記為 Console 錯誤", (await jyText()).includes("請先確認") && errors.length === errBefore);
  await page.check("#jyConfirm");
  await jyRun();
  const j2 = await page.evaluate(() => { const t = document.querySelector('.sys-card[data-system="jyotish"] .jy-table'); return t ? t.innerText : ""; });
  const lonShown = parseFloat((j2.match(/月亮恆星黃經\s+([\d.]+)°/) || [])[1]);
  check("J2", "B1 月亮恆星黃經與 swetest 基準差 < 1 角分（畫面顯示到 0.0001°）", Math.abs(lonShown - B1.moonSidLon) * 3600 < 60, "畫面 " + lonShown + "，基準 " + B1.moonSidLon);
  let pj = await page.textContent("#aiMulti-p");
  const noExact = t => !/\d+\.\d+°/.test(t.slice(t.indexOf("印度占星（月亮） ═══"))) && !/\d+′/.test(t);
  check("J2", "預設：提示詞不含出生日期、時間、時區，只有整數度的約略黃經", !/1975|06:30|Asia\/Taipei|21:30/.test(pj) && noExact(pj) && pj.includes("月亮恆星黃經：約 " + Math.floor(B1.moonSidLon) + "°") && /第 \d+ pada/.test(pj) && pj.includes("使用者選擇不把出生時間放進提示詞"));
  await page.check("#jyInclude");
  await jyRun();
  pj = await page.textContent("#aiMulti-p");
  check("J2", "勾選後：提示詞含出生當地時間、時區與 UTC，月亮位置仍只到整數度", pj.includes("1975-07-15 06:30") && pj.includes("Asia/Taipei") && pj.includes("1975-07-14 21:30:00 UTC") && noExact(pj));
  check("J2", "出生資料不在網址中", !/1975|Taipei/.test(page.url()), page.url());
  await page.fill("#jyDate", "1962-01-20"); await page.fill("#jyTime", "04:00"); await page.fill("#jyTz", "Europe/London"); await page.check("#jyConfirm");
  await jyRun();
  check("J2", "月亮距星座分界 < 0.5° 時顯示提醒（測試資料 B4：" + FIX.rows.find(r => r.id === "B4").moonSidLon.toFixed(2) + "°）", await page.locator('.sys-card[data-system="jyotish"] .jy-warn').count() === 1);
  await page.fill("#jyDate", "2021-11-07"); await page.fill("#jyTime", "01:30"); await page.fill("#jyTz", "America/New_York");
  const amb = await page.evaluate(() => ({ shown: !document.getElementById("jyFoldWrap").hidden, n: document.getElementById("jyFold").options.length }));
  await page.fill("#jyDate", "2021-03-14"); await page.fill("#jyTime", "02:30");
  const gap = await page.textContent("#jyConv");
  check("J2", "夏令時間：重複時刻要求選擇、跳過的時刻提示不存在", amb.shown && amb.n === 2 && gap.includes("不存在"), JSON.stringify(amb) + " " + gap);
  await page.fill("#jyTz", "Mars/Base");
  check("J2", "無效時區顯示錯誤", (await page.textContent("#jyConv")).includes("無法辨識"));
  await page.fill("#jyDate", ""); await page.fill("#jyTime", ""); await page.fill("#jyTz", "");
  await page.uncheck("#jyInclude");
  await page.selectOption("#opt-jyotish", "J1");

  /* 未勾選任何系統 */
  for (const id of ALL) await page.uncheck(`input[value="${id}"]`);
  await page.click("#run");
  check("UI", "未勾選系統時提示且不產生新結果", (await page.textContent("#status")).includes("請至少勾選"));
  for (const id of ALL) await page.check(`input[value="${id}"]`);

  /* A9：鍵盤操作（Tab 到「一起起卦／抽牌」按 Enter） */
  await page.evaluate(() => document.getElementById("cards").innerHTML = "");
  await page.focus("#q");
  let reached = false;
  for (let i = 0; i < 30; i++){
    await page.keyboard.press("Tab");
    if (await page.evaluate(() => document.activeElement && document.activeElement.id === "run")){ reached = true; break; }
  }
  if (reached){ await page.keyboard.press("Enter"); await page.waitForFunction(() => !document.getElementById("run").disabled, null, { timeout: 30000 }); }
  const kbCards = await page.locator(".sys-card").count();
  check("A9", "只用鍵盤可以到達按鈕並產生結果", reached && kbCards === 5, "reached=" + reached + " cards=" + kbCards);
  const reduced = await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  check("A9", "prefers-reduced-motion 測試環境生效（本頁無動畫）", reduced);

  /* A10：未啟用儲存時不寫入 localStorage */
  const lsAfter = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
  check("A10", "localStorage 前後相同", lsBefore === lsAfter, lsAfter);

  /* A5：除同源靜態檔外沒有任何請求 */
  check("A5", "沒有同源以外的網路請求", foreign.length === 0, foreign.join(", "));
  check("載入", "沒有 404 或失敗回應", bad.length === 0, bad.join(", "));
  check("載入", "沒有 Console 錯誤或頁面例外", errors.length === 0, errors.join(" | "));

  /* 降級：雷諾曼資料損壞時，該系統停用，其他系統照常 */
  const p2 = await ctx.newPage();
  await p2.route("**/data/lenormand-data.js", r => r.fulfill({ contentType: "text/javascript", body: "const DATA=[[1,'騎士','Rider','9♥','消息','x']];const SLUG=['rider'];" }));
  await p2.goto(origin + "/multi.html", { waitUntil: "load" });
  const disabled = await p2.isDisabled('input[value="lenormand"]');
  const errShown = (await p2.textContent("#sysList")).includes("資料檢查未通過");
  await p2.click("#run");
  const p2cards = await p2.evaluate(() => [...document.querySelectorAll(".sys-card")].map(c => c.dataset.system));
  check("降級", "雷諾曼資料不完整時：停用勾選、顯示原因，其他系統照常產生", disabled && errShown && p2cards.join() === "yijing,tarot,sibilla", "disabled=" + disabled + " msg=" + errShown + " cards=" + p2cards.join());

  /* 降級：星曆檔內容被改動時，印度占星停止並顯示原因，其他系統照常 */
  const p3 = await ctx.newPage();
  p3.on("console", () => {});
  await p3.route("**/vendor/swisseph/ephe/sepl_18.se1", async r => { const body = fs.readFileSync(path.join(ROOT, "vendor/swisseph/ephe/sepl_18.se1")); body[1000] ^= 0xff; await r.fulfill({ body }); });
  await p3.goto(origin + "/multi.html", { waitUntil: "load" });
  await p3.check('input[value="jyotish"]');
  await p3.click("#run");
  await p3.waitForFunction(() => !document.getElementById("run").disabled, null, { timeout: 30000 });
  const p3r = await p3.evaluate(() => ({ cards: [...document.querySelectorAll(".sys-card:not(.failed)")].map(c => c.dataset.system).join(), fail: (document.querySelector('.sys-card.failed[data-system="jyotish"]') || {}).innerText || "" }));
  check("降級", "星曆檔 SHA-256 不符時：印度占星停止並顯示原因，其他四個系統照常產生", p3r.cards === "yijing,tarot,lenormand,sibilla" && p3r.fail.includes("SHA-256 不符"), JSON.stringify(p3r));

  await browser.close(); srv.close();

  let fail = 0;
  results.forEach(r => { if (!r.pass) fail++; console.log((r.pass ? "PASS" : "FAIL") + "  [" + r.id + "] " + r.name + (r.detail && !r.pass ? "  → " + r.detail : "")); });
  console.log("\n合計 " + results.length + " 項，PASS " + (results.length - fail) + "，FAIL " + fail);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
