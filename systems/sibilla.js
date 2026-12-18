/* La Vera Sibilla 轉接：52 張，抽一張或三張，含正逆位。
   資料：data/sibilla-data.js 的 SIBILLA、SIBILLA_META（由 data/sources/la-vera-sibilla-52-cards.csv 產生）。
   牌名與撲克牌對應為使用者提供（CSV 原樣）；中文名、關鍵字與正逆位牌義為本站依牌名與花色自撰，不是傳統牌義。
   牌面以 SVG 文字卡呈現（花色符號、點數、義大利名），沒有使用任何出版社牌面。
   唯一鍵是撲克牌（花色＋點數）：J♥ 與 Q♥ 的義大利名都是 L'Amante，不能用牌名當鍵。 */
registerSystem((() => {
  const SPREADS = {
    "3": { labels: ["第一張","第二張","第三張"], name: "三張牌（依序：第一張、第二張、第三張）" },
    "1": { labels: ["抽到的牌"], name: "單張牌" }
  };
  const SUIT_ORDER = ["Hearts","Clubs","Spades","Diamonds"];
  const RANKS = ["A","2","3","4","5","6","7","8","9","10","11","12","13"];
  const RED = { Hearts: true, Diamonds: true };
  let DECK = null;

  /* 義大利名依空白斷行，每行最多約 11 個字元 */
  function lines(name){
    const out = [];
    name.split(" ").forEach(w => {
      const last = out[out.length - 1];
      if(last && (last + " " + w).length <= 11) out[out.length - 1] = last + " " + w; else out.push(w);
    });
    return out;
  }
  function cardSvg(c, reversed){
    const sym = SIBILLA_META.suits[c.suit_en].sym, color = RED[c.suit_en] ? "var(--red)" : "var(--ink)";
    const rank = c.pc.slice(1), ls = lines(c.name_it), y0 = 112 - (ls.length - 1) * 7;
    return `<svg viewBox="0 0 100 150" role="img" aria-label="${esc(c.playing_card + " " + c.name_it + (reversed ? "（逆位）" : ""))}"${reversed ? ' class="rev"' : ""}>
      <rect x="1" y="1" width="98" height="148" rx="7" style="fill:var(--card);stroke:var(--line)"/>
      <text x="9" y="20" style="fill:${color};font-size:15px;font-weight:700">${esc(rank)}</text>
      <text x="9" y="36" style="fill:${color};font-size:14px">${sym}</text>
      <text x="50" y="80" text-anchor="middle" style="fill:${color};font-size:40px">${sym}</text>
      ${ls.map((l, i) => `<text x="50" y="${y0 + i * 14}" text-anchor="middle" style="fill:var(--ink);font-size:10.5px">${esc(l)}</text>`).join("")}
    </svg>`;
  }

  return {
    id: "sibilla",
    label: "La Vera Sibilla",
    kind: "draw",
    dataVersion: "tarot/data/sibilla-data.js",
    data: "data/sibilla-data.js（由 data/sources/la-vera-sibilla-52-cards.csv 產生）",
    optionsLabel: "張數",
    options: [{ value: "3", label: "三張" }, { value: "1", label: "一張" }],

    validate(){
      const items = [];
      try{
        items.push(checkItem("52 張", SIBILLA.length === 52, SIBILLA.length + " 張"));
        items.push(checkItem("四花色各 13 張（A、2–13）", SUIT_ORDER.every(s => {
          const rs = SIBILLA.filter(c => c.suit_en === s).map(c => c.rank);
          return rs.length === 13 && RANKS.every(r => rs.includes(r));
        })));
        items.push(checkItem("撲克牌對應不重複", new Set(SIBILLA.map(c => c.suit_en + "-" + c.rank)).size === 52 && new Set(SIBILLA.map(c => c.playing_card)).size === 52));
        items.push(checkItem("義大利名與英文名齊全", SIBILLA.every(c => c.name_it && c.name_en && c.suit_it)));
        items.push(checkItem("中文名齊全", SIBILLA.every(c => c.zh)));
        const texts = SIBILLA.flatMap(c => [c.up, c.rev]);
        items.push(checkItem("正逆位牌義 104 條齊全", texts.length === 104 && texts.every(t => t && t.text && t.kw.length && t.kw.every(Boolean)), texts.filter(t => t && t.text).length + " 條"));
        items.push(checkItem("花色資料齊全", SUIT_ORDER.every(s => SIBILLA_META.suits[s] && SIBILLA_META.suits[s].sym)));
        if(items.every(i => i.pass)) DECK = SIBILLA.slice();
      }catch(e){ items.push(checkItem("資料可讀取", false, e.message)); }
      return checkResult(items);
    },

    run(input, rng){
      if(!DECK) throw new Error("La Vera Sibilla 資料尚未通過檢查");
      const sp = SPREADS[input.option] || SPREADS["3"];
      const cards = rng.shuffle(DECK).slice(0, sp.labels.length);
      /* 正逆位：每張牌各取一個隨機位元（rng.random 來自 crypto.getRandomValues），各 50% */
      const rev = cards.map(() => rng.random() < 0.5);
      return {
        schemaVersion: 1, system: "sibilla", dataVersion: this.dataVersion,
        createdAt: input.createdAt, question: input.question,
        method: "shuffle-pick-" + sp.labels.length + "+orientation-bit", randomSource: rng.source,
        computed: { spread: sp.name, cards: cards.map((c, i) => ({ key: c.key, reversed: rev[i] })) },
        items: cards.map((c, i) => {
          const o = rev[i] ? c.rev : c.up;
          return { key: "sibilla-" + c.key, position: sp.labels[i], card: c, reversed: rev[i],
            name: c.zh, it: c.name_it, en: c.name_en, pc: c.pc, playingCard: c.playing_card,
            orientation: rev[i] ? "逆位" : "正位", keywords: o.kw.slice(), text: o.text, textSource: "self-authored" };
        }),
        notes: [
          "牌名與撲克牌對應來自使用者提供的 CSV，照原樣呈現（未修正重音或拼法）。",
          "中文名、關鍵字與正逆位牌義為本站依牌名與花色自撰，不是傳統牌義，也沒有借用塔羅或雷諾曼的解法。",
          "牌面是本站的文字卡，不是任何出版牌組的圖。"
        ]
      };
    },

    render(r){
      return `<div class="block-h">${esc(r.computed.spread)}（含正逆位）${srcTag("computed")}</div>
        <div class="mini-spread">${r.items.map(it => `<figure><figcaption>${esc(it.position)}・${it.orientation}</figcaption>${cardSvg(it.card, it.reversed)}</figure>`).join("")}</div>
        ${r.items.map(it => `<div class="reading" data-text-source="${it.textSource}">
          <div class="pos">${esc(it.position)}・${it.orientation}${srcTag("computed")}</div>
          <div class="nm">${esc(it.it)}</div>
          <div class="en">${esc(it.en)} · ${esc(it.pc)}${srcTag("user-provided")}</div>
          <div class="note">中文名：${esc(it.name)}${srcTag("self-authored")}</div>
          <div class="kw">${it.keywords.map(k => `<span>${esc(k)}</span>`).join("")}</div>
          <p>${esc(it.text)}${srcTag("self-authored")}</p></div>`).join("")}`;
    },

    promptBlock(r){
      return [
        "牌陣：" + r.computed.spread + "；含正逆位，每張的正逆位由一個隨機位元決定。",
        "牌名與撲克牌對應來自使用者提供的清單；中文名、關鍵字與牌義為本站依牌名與花色自撰，不是傳統牌義。請不要改用塔羅、雷諾曼或撲克牌占卜的牌義。",
        ...r.items.flatMap((it, i) => [
          (i + 1) + ". " + it.position + "：" + it.it + "（" + it.en + "；" + it.playingCard + "；本站中文名：" + it.name + "）" + it.orientation,
          "   本站自撰關鍵字（" + it.orientation + "）：" + it.keywords.join("、"),
          "   本站自撰牌義（" + it.orientation + "）：" + it.text
        ]),
        ...(r.items.length > 1 ? ["牌序：" + r.items.map(it => it.position).join(" → ") + "，請依此順序解讀。"] : [])
      ];
    },

    summary(r){
      return { result: r.items.map(it => it.position + "：" + it.it + "（" + it.name + "）" + it.orientation).join("　"), keywords: r.items.flatMap(it => it.keywords) };
    }
  };
})());
