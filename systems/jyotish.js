/* 印度占星（Jyotish）轉接：依時間計算月亮的恆星黃道位置（kind "chart"，不用亂數）。
   J1 當下天象：取按下按鈕的時刻。J2 出生月亮：出生日期、時間與 IANA 時區，換算成 UTC 後計算。
   不計算上升星座、宮位、其他行星與 dasha。
   計算：Swiss Ephemeris 2.10.04（vendor/swisseph/，AGPL）經 systems/jyotish-engine.js；ayanamsa 為 Lahiri（SE_SIDM_LAHIRI = 1）；地心、視位置。
   名稱：data/jyotish-names.js（中文為本站譯名）。本系統沒有詮釋文字。
   隱私：出生資料只在記憶體中使用，不寫入 localStorage、不放進網址；預設不放進 AI 提示詞。 */
registerSystem((() => {
  const NAK = 360 / 27, PADA = NAK / 4, EDGE = 0.5;
  const AYANAMSA_LABEL = "Lahiri（Swiss Ephemeris SE_SIDM_LAHIRI = 1）";
  const MODES = { J1: "當下天象（J1）", J2: "出生月亮（J2）" };
  let engine = null, loading = null;
  const el = id => document.getElementById(id);
  const pad2 = n => String(n).padStart(2, "0");
  const norm = x => ((x % 360) + 360) % 360;
  /* 度 → 度分秒（秒數無條件捨去，避免 29°59′59.9″ 顯示成 30°） */
  function dms(x){
    let s = Math.floor(x * 3600 + 1e-9);
    const d = Math.floor(s / 3600); s -= d * 3600;
    const m = Math.floor(s / 60); s -= m * 60;
    return d + "°" + pad2(m) + "′" + pad2(s) + "″";
  }
  const isoUtc = d => d.toISOString().replace("T", " ").replace(/\.\d+Z$/, " UTC");
  /* 使用者輸入不完整：顯示在卡片上，但不記為程式錯誤 */
  const inputError = msg => Object.assign(new Error(msg), { userInput: true });

  /* ---------- J2 輸入與時區換算預覽 ---------- */
  function readBirth(){
    const date = el("jyDate").value, time = el("jyTime").value, tz = el("jyTz").value.trim();
    if(!date || !time || !tz) return { error: "請填寫出生日期、時間與時區。" };
    const [y, mo, d] = date.split("-").map(Number), [hh, mi] = time.split(":").map(Number);
    if(!(y >= 1800 && y <= 2399)) return { error: "出生日期須在 1800–2399 年之間（星曆檔範圍）。" };
    if(!JyEngine.isValidTimeZone(tz)) return { error: "無法辨識的 IANA 時區：「" + tz + "」（例如 Asia/Taipei）。" };
    let cands;
    try { cands = JyEngine.localToUtc(y, mo, d, hh, mi, tz); } catch(e) { return { error: e.message }; }
    if(!cands.length) return { error: "這個當地時間在 " + tz + " 不存在（夏令時間開始時跳過的時段），請確認出生時間。" };
    return { date, time, tz, cands };
  }
  function updatePreview(){
    const b = readBirth(), conv = el("jyConv"), foldWrap = el("jyFoldWrap"), fold = el("jyFold");
    el("jyConfirm").checked = false;
    if(b.error){ conv.textContent = b.error; foldWrap.hidden = true; return; }
    if(b.cands.length > 1){
      foldWrap.hidden = false;
      const keep = fold.value;
      fold.innerHTML = b.cands.map((c, i) => `<option value="${i}">${i ? "第二次（較晚）" : "第一次（較早）"}：${esc(JyEngine.formatOffset(c.offsetMs))} → ${esc(isoUtc(c.utc))}</option>`).join("");
      if(keep && +keep < b.cands.length) fold.value = keep;
      conv.textContent = "這個當地時間在 " + b.tz + " 出現兩次（夏令時間結束），請在下方選擇是哪一次。";
    } else {
      foldWrap.hidden = true;
      const c = b.cands[0];
      conv.textContent = "換算：" + b.date + " " + b.time + "（" + b.tz + "，當時為 " + JyEngine.formatOffset(c.offsetMs) + "）＝ " + isoUtc(c.utc);
    }
  }

  return {
    id: "jyotish",
    label: "印度占星（月亮）",
    kind: "chart",
    defaultChecked: false,
    dataVersion: "tarot/data/jyotish-names.js + Swiss Ephemeris 2.10.04",
    data: "data/jyotish-names.js、vendor/swisseph/（Swiss Ephemeris 2.10.04 WASM 與 semo_18、sepl_18 星曆檔）",
    optionsLabel: "模式",
    options: [{ value: "J1", label: "當下天象" }, { value: "J2", label: "出生月亮" }],

    controlsHtml(){
      return `<div class="jy-birth" id="jyBirth" hidden>
        <label class="note">出生日期 <input type="date" id="jyDate" min="1800-01-01" max="2399-12-31" autocomplete="off"></label>
        <label class="note">出生時間 <input type="time" id="jyTime" autocomplete="off"></label>
        <label class="note">時區（IANA） <input type="text" id="jyTz" list="jyTzList" autocomplete="off" spellcheck="false" placeholder="Asia/Taipei"></label>
        <datalist id="jyTzList"></datalist>
        <p class="note jy-conv" id="jyConv" role="status" aria-live="polite"></p>
        <label class="note" id="jyFoldWrap" hidden>重複的當地時間 <select id="jyFold"></select></label>
        <label class="note"><input type="checkbox" id="jyConfirm"> 我已確認上方的 UTC 換算</label>
        <label class="note"><input type="checkbox" id="jyInclude"> 把出生日期、時間與時區放進給 AI 的提示詞</label>
        <p class="note">出生資料只在這個分頁的記憶體中使用，不儲存、不放進網址，預設也不放進 AI 提示詞。勾選上一項後，複製出去的提示詞就會含有這些個人資料。</p>
      </div>`;
    },

    bindControls(){
      const mode = el("opt-jyotish"), box = el("jyBirth");
      const sync = () => { box.hidden = mode.value !== "J2"; };
      mode.addEventListener("change", sync);
      sync();
      try {
        const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
        el("jyTzList").innerHTML = zones.map(z => `<option value="${esc(z)}"></option>`).join("");
        el("jyTz").value = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      } catch(e) { /* 瀏覽器不提供時區清單時，仍可手動輸入 */ }
      ["jyDate", "jyTime", "jyTz"].forEach(id => el(id).addEventListener("input", updatePreview));
      el("jyFold").addEventListener("change", () => { el("jyConfirm").checked = false; });
      updatePreview();
    },

    /* 執行前讀取畫面輸入；不合格時丟出錯誤（不會開始下載星曆） */
    collect(){
      const mode = el("opt-jyotish").value === "J2" ? "J2" : "J1";
      if(mode === "J1") return { mode };
      const b = readBirth();
      if(b.error) throw inputError(b.error);
      const c = b.cands[b.cands.length > 1 ? +el("jyFold").value : 0];
      if(!el("jyConfirm").checked) throw inputError("請先確認出生時間的 UTC 換算（勾選「我已確認上方的 UTC 換算」）。");
      return { mode, birth: { date: b.date, time: b.time, tz: b.tz, utc: c.utc, offset: JyEngine.formatOffset(c.offsetMs), include: el("jyInclude").checked } };
    },

    validate(){
      const items = [];
      try{
        items.push(checkItem("星座名稱 12 筆", JY_RASHI.length === 12 && JY_RASHI.every(r => r[0] && r[1]) && new Set(JY_RASHI.map(r => r[0])).size === 12, JY_RASHI.length + " 筆"));
        items.push(checkItem("nakshatra 名稱 27 筆", JY_NAKSHATRA.length === 27 && JY_NAKSHATRA.every(r => r[0] && r[1]) && new Set(JY_NAKSHATRA.map(r => r[0])).size === 27, JY_NAKSHATRA.length + " 筆"));
        items.push(checkItem("計算程式已載入", typeof JyEngine === "object" && typeof SwissEphModule === "function"));
        items.push(checkItem("星曆檔清單 2 筆", JyEngine.EPHE_FILES.length === 2));
        items.push(checkItem("瀏覽器支援 SHA-256 檢查（需 HTTPS 或本機）", !!(self.crypto && crypto.subtle)));
      }catch(e){ items.push(checkItem("資料可讀取", false, e.message)); }
      return checkResult(items);
    },

    /* 第一次使用時才下載 WASM 與星曆檔（約 2.5 MB），並核對 SHA-256 */
    prepare(){
      if(engine) return Promise.resolve();
      if(!loading){
        loading = JyEngine.load({
          factory: SwissEphModule,
          moduleOptions: { locateFile: f => "vendor/swisseph/" + f },
          readFile: async n => {
            const r = await fetch("vendor/swisseph/ephe/" + n);
            if(!r.ok) throw new Error("星曆檔 " + n + " 下載失敗（HTTP " + r.status + "）");
            return new Uint8Array(await r.arrayBuffer());
          },
          sha256: async b => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map(x => x.toString(16).padStart(2, "0")).join("")
        }).then(e => { engine = e; }, e => { loading = null; throw e; });
      }
      return loading;
    },

    run(input){
      if(!engine) throw new Error("計算程式尚未載入");
      const ex = input.extra || { mode: "J1" };
      const when = ex.mode === "J2" ? ex.birth.utc : new Date(input.createdAt);
      const jd = engine.jdFromDate(when);
      const m = engine.moon(jd);
      const lon = norm(m.lon);
      const ri = Math.min(11, Math.floor(lon / 30)), ni = Math.min(26, Math.floor(lon / NAK));
      const pada = Math.min(4, Math.floor((lon - ni * NAK) / PADA) + 1);
      const inSign = lon - ri * 30, inNak = lon - ni * NAK;
      const near = [];
      if(Math.min(inSign, 30 - inSign) < EDGE) near.push("星座");
      if(Math.min(inNak, NAK - inNak) < EDGE) near.push("nakshatra");
      const R = JY_RASHI[ri], N = JY_NAKSHATRA[ni];
      return {
        schemaVersion: 1, system: "jyotish", dataVersion: this.dataVersion,
        createdAt: input.createdAt, question: input.question,
        method: ex.mode === "J2" ? "moon-sidereal-birth" : "moon-sidereal-now", randomSource: "none（依時間計算）",
        computed: {
          mode: ex.mode, modeName: MODES[ex.mode], utc: when.toISOString(), jdUt: jd,
          moonLon: lon, moonLat: m.lat, speed: m.speed, ayanamsa: m.ayanamsa, ayanamsaName: AYANAMSA_LABEL,
          engine: "Swiss Ephemeris " + engine.version() + "（星曆檔 semo_18、sepl_18）",
          rashi: ri + 1, nakshatra: ni + 1, pada, inSign, near
        },
        birth: ex.mode === "J2" ? ex.birth : null,
        items: [
          { key: "jyotish-rashi-" + (ri + 1), position: "月亮星座（rashi）", idx: ri + 1, roman: R[0], name: R[1] + "（恆星黃道）",
            detail: R[0] + " " + dms(inSign), keywords: [], text: "", textSource: "computed" },
          { key: "jyotish-nakshatra-" + (ni + 1), position: "月亮 nakshatra", idx: ni + 1, roman: N[0], name: N[1],
            detail: N[0] + "，第 " + pada + " pada", keywords: [], text: "", textSource: "computed" }
        ],
        notes: [
          "只計算月亮位置；本頁不計算上升星座、宮位、其他行星與 dasha。",
          "星座與 nakshatra 的中文名稱為本站譯名；羅馬拼寫與其他軟體可能不同，以序號為準。",
          "位置是天文計算結果；把它連結到個人處境屬於象徵性詮釋。"
        ]
      };
    },

    render(r){
      const c = r.computed, b = r.birth, hr = c.speed / 24;
      const rows = [
        ["模式", esc(c.modeName)],
        ...(b ? [["出生時間（只在本分頁顯示）", esc(b.date + " " + b.time + "（" + b.tz + "，" + b.offset + "）")]] : []),
        ["計算時刻（UTC）", esc(isoUtc(new Date(c.utc))) + srcTag("computed")],
        ["黃道與座標", "恆星黃道；地心；視位置"],
        ["ayanamsa", esc(c.ayanamsaName) + "：" + c.ayanamsa.toFixed(4) + "°（含章動）" + srcTag("computed")],
        ["月亮恆星黃經", c.moonLon.toFixed(4) + "°" + srcTag("computed")],
        ["月亮速度", c.speed.toFixed(3) + "°／日（約每小時 " + hr.toFixed(2) + "°）" + srcTag("computed")],
        ["計算程式", esc(c.engine)]
      ];
      return `<div class="block-h">${esc(c.modeName)}${srcTag("computed")}</div>
        <table class="jy-table"><tbody>${rows.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join("")}</tbody></table>
        ${c.near.length ? `<p class="jy-warn" role="note">月亮位置距離${c.near.map(esc).join("與")}分界不到 ${EDGE}°；不同 ayanamsa 或時間誤差可能改變結果${b ? "（出生時間差 1 小時，月亮約移動 " + hr.toFixed(2) + "°）" : ""}。</p>` : ""}
        ${r.items.map(it => `<div class="reading" data-text-source="${it.textSource}">
          <div class="pos">${esc(it.position)}${srcTag("computed")}</div>
          <div class="nm">第 ${it.idx} 個：${esc(it.name)}</div>
          <div class="en">${esc(it.detail)}</div>
          <div class="note">中文名稱為本站譯名${srcTag("self-authored")}</div></div>`).join("")}`;
    },

    /* J1：完整數值。J2（出生月亮）：只放星座、nakshatra、pada 與整數度的約略黃經，
       不放精確黃經與 ayanamsa 數值，避免反推出生時間；出生日期、時間、時區只在使用者勾選時加入。 */
    promptBlock(r){
      const c = r.computed, b = r.birth;
      const head = [
        "模式：" + c.modeName + "。只計算月亮位置，沒有上升星座、宮位、其他行星與 dasha，請不要自行推算或補上這些項目，也不要重新計算。",
        "黃道：恆星黃道（sidereal）；座標：地心、視位置；計算程式：" + c.engine + "。"
      ];
      const body = b ? [
        "ayanamsa：" + c.ayanamsaName + "。",
        b.include
          ? "計算時間（UTC）：" + isoUtc(new Date(c.utc)) + "；出生當地時間 " + b.date + " " + b.time + "（" + b.tz + "，" + b.offset + "）。"
          : "計算時間（UTC）：使用者選擇不把出生時間放進提示詞，因此不列出。",
        "為保護出生資料，月亮位置只列到整數度，不列 ayanamsa 數值（精確數值可用來反推出生時間）。",
        "月亮恆星黃經：約 " + Math.floor(c.moonLon) + "°。",
        "月亮星座（rashi）：第 " + c.rashi + " 個，" + r.items[0].roman + "（本站譯名：" + r.items[0].name + "），星座內約 " + Math.floor(c.inSign) + "°。"
      ] : [
        "ayanamsa：" + c.ayanamsaName + "，數值 " + c.ayanamsa.toFixed(4) + "°（含章動）。",
        "計算時間（UTC）：" + isoUtc(new Date(c.utc)) + "。",
        "月亮恆星黃經：" + c.moonLon.toFixed(4) + "°。",
        "月亮星座（rashi）：第 " + c.rashi + " 個，" + r.items[0].roman + "（本站譯名：" + r.items[0].name + "），星座內 " + dms(c.inSign) + "。"
      ];
      return [
        ...head, ...body,
        "月亮 nakshatra：第 " + c.nakshatra + " 個，" + r.items[1].roman + "（本站譯名：" + r.items[1].name + "），第 " + c.pada + " pada。",
        ...(c.near.length ? ["注意：月亮距離" + c.near.join("與") + "分界不到 " + EDGE + "°，不同 ayanamsa 或時間誤差可能改變結果；請把這點寫進解讀。"] : []),
        "本系統只提供計算結果，沒有本站撰寫的詮釋文字；若依傳統說明其象徵意義，請標明是象徵性詮釋。"
      ];
    },

    summary(r){
      const c = r.computed;
      return { result: "月亮：" + r.items[0].roman + " " + r.items[0].name + "・" + r.items[1].roman + " " + r.items[1].name + " 第 " + c.pada + " pada" + (c.near.length ? "（接近分界）" : ""), keywords: [] };
    }
  };
})());
