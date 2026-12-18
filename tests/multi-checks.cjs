/* multi.html 驗收檢查（對應整合規格 §8 的 A2–A7、A9、A10，以及資料檢查失敗時的降級行為）。
   需求：Node 18+ 與 Playwright（npm i --no-save playwright，並安裝 Chromium）。
   用法：在 repo 根目錄執行  node tests/multi-checks.cjs
   以內建的本機 HTTP 伺服器提供檔案，不連外部網路。 */
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".avif": "image/avif", ".json": "application/json" };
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
  const counts = await page.evaluate(() => ({ hex: Object.keys(HEXAGRAMS).length, len: DATA.length, major: MAJOR.length, minor: Object.values(SUITS).reduce((a, s) => a + s.cards.length, 0) }));
  check("A7", "易經 64、塔羅 78、雷諾曼 36", counts.hex === 64 && counts.major + counts.minor === 78 && counts.len === 36, JSON.stringify(counts));

  /* 多次執行，涵蓋不同張數組合 */
  let a2 = true, a3 = true, a4 = [], prompts = 0, cardsSeen = 0;
  for (let i = 0; i < RUNS; i++){
    await page.fill("#q", i % 2 ? "" : "下個月的工作安排");
    await page.selectOption("#opt-tarot", i % 3 ? "3" : "1");
    await page.selectOption("#opt-lenormand", i % 4 ? "3" : "1");
    await page.click("#run");
    const snap = await page.evaluate(() => ({
      cards: [...document.querySelectorAll(".sys-card")].map(c => ({ sys: c.dataset.system, banner: !!c.querySelector(".sym-banner"), failed: c.classList.contains("failed") })),
      srcTags: [...document.querySelectorAll(".src-tag")].map(t => t.dataset.src),
      itemSrc: [...document.querySelectorAll("[data-text-source]")].map(t => t.dataset.textSource),
      text: document.body.innerText,
      prompt: document.getElementById("aiMulti-p").textContent
    }));
    cardsSeen += snap.cards.length;
    if (snap.cards.length !== 3 || snap.cards.some(c => !c.banner || c.failed)) a2 = false;
    if (!snap.itemSrc.length || snap.itemSrc.some(s => !ALLOWED_SRC.includes(s)) || snap.srcTags.some(s => !ALLOWED_SRC.includes(s))) a3 = false;
    FORBIDDEN.forEach(w => { if (snap.text.includes(w)) a4.push("頁面:" + w); if (snap.prompt.includes(w)) a4.push("提示詞:" + w); });
    if (snap.prompt.includes("易經") && snap.prompt.includes("塔羅") && snap.prompt.includes("古典雷諾曼") && snap.prompt.includes("不得因為多個系統的結果相近")) prompts++;
  }
  check("A2", "每個系統卡片都有象徵性標示（" + RUNS + " 次執行，共 " + cardsSeen + " 張卡片）", a2);
  check("A3", "每段結果文字的來源標籤屬於允許值", a3);
  check("A4", "頁面與提示詞不含禁用字詞 " + FORBIDDEN.join("／"), a4.length === 0, [...new Set(a4)].join(", "));
  check("§3.4", "合併提示詞列出三個系統並含「結果相近不提高可信度」規則", prompts === RUNS, prompts + "/" + RUNS);

  /* 未勾選任何系統 */
  for (const id of ["yijing", "tarot", "lenormand"]) await page.uncheck(`input[value="${id}"]`);
  await page.click("#run");
  check("UI", "未勾選系統時提示且不產生新結果", (await page.textContent("#status")).includes("請至少勾選"));
  for (const id of ["yijing", "tarot", "lenormand"]) await page.check(`input[value="${id}"]`);

  /* A9：鍵盤操作（Tab 到「一起起卦／抽牌」按 Enter） */
  await page.evaluate(() => document.getElementById("cards").innerHTML = "");
  await page.focus("#q");
  let reached = false;
  for (let i = 0; i < 12; i++){
    await page.keyboard.press("Tab");
    if (await page.evaluate(() => document.activeElement && document.activeElement.id === "run")){ reached = true; break; }
  }
  if (reached) await page.keyboard.press("Enter");
  const kbCards = await page.locator(".sys-card").count();
  check("A9", "只用鍵盤可以到達按鈕並產生結果", reached && kbCards === 3, "reached=" + reached + " cards=" + kbCards);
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
  check("降級", "雷諾曼資料不完整時：停用勾選、顯示原因，易經與塔羅照常產生", disabled && errShown && p2cards.join() === "yijing,tarot", "disabled=" + disabled + " msg=" + errShown + " cards=" + p2cards.join());

  await browser.close(); srv.close();

  let fail = 0;
  results.forEach(r => { if (!r.pass) fail++; console.log((r.pass ? "PASS" : "FAIL") + "  [" + r.id + "] " + r.name + (r.detail && !r.pass ? "  → " + r.detail : "")); });
  console.log("\n合計 " + results.length + " 項，PASS " + (results.length - fail) + "，FAIL " + fail);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
