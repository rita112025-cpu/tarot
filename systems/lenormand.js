/* 古典雷諾曼轉接：36 張，今日以外的抽牌（一張或三張）。大牌陣 9×4 留在 lenormand.html。
   資料：data/lenormand-data.js 的 DATA、SLUG（與 lenormand.html 共用）。 */
registerSystem((() => {
  const SPREADS = {
    "3": { labels: ["第一張","第二張","第三張"], name: "三張牌（依序：第一張、第二張、第三張）" },
    "1": { labels: ["抽到的牌"], name: "單張牌" }
  };
  const fileOf = c => `lenormand-${String(c.n).padStart(2, "0")}-${SLUG[c.n - 1]}.webp`;
  let DECK = null;

  return {
    id: "lenormand",
    label: "古典雷諾曼",
    kind: "draw",
    dataVersion: "tarot/data/lenormand-data.js",
    data: "data/lenormand-data.js（與 lenormand.html 共用）",
    options: [{ value: "3", label: "三張" }, { value: "1", label: "一張" }],

    validate(){
      const items = [];
      try{
        const deck = DATA.map(d => ({ n: d[0], zh: d[1], en: d[2], pc: d[3], kw: d[4].split("、"), text: d[5] }));
        items.push(checkItem("36 張", deck.length === 36, deck.length + " 張"));
        items.push(checkItem("編號 1–36 依序", deck.every((c, i) => c.n === i + 1)));
        items.push(checkItem("圖檔名 36 筆", SLUG.length === 36, SLUG.length + " 筆"));
        items.push(checkItem("撲克牌對應齊全且不重複", deck.every(c => c.pc) && new Set(deck.map(c => c.pc)).size === 36));
        items.push(checkItem("關鍵字與牌義齊全", deck.every(c => c.kw.length && c.kw.every(Boolean) && c.text)));
        DECK = deck;
      }catch(e){ items.push(checkItem("資料可讀取", false, e.message)); }
      return checkResult(items);
    },

    run(input, rng){
      if(!DECK) throw new Error("雷諾曼資料尚未通過檢查");
      const sp = SPREADS[input.option] || SPREADS["3"];
      const cards = rng.shuffle(DECK).slice(0, sp.labels.length);
      return {
        schemaVersion: 1, system: "lenormand", dataVersion: this.dataVersion,
        createdAt: input.createdAt, question: input.question,
        method: "shuffle-pick-" + sp.labels.length, randomSource: rng.source,
        computed: { spread: sp.name, cards: cards.map(c => ({ n: c.n, file: fileOf(c) })) },
        items: cards.map((c, i) => ({ key: "lenormand-" + c.n, position: sp.labels[i], n: c.n, name: c.zh, en: c.en, pc: c.pc, file: fileOf(c),
          keywords: c.kw.slice(), text: c.text, textSource: "self-authored" })),
        notes: ["雷諾曼不分正逆位。", "關鍵字與牌義為本站自撰，不是特定雷諾曼書的原文。", "撲克牌角標只是牌面標示，未套用撲克牌占卜讀法。"]
      };
    },

    render(r){
      return `<div class="block-h">${esc(r.computed.spread)}${srcTag("computed")}</div>
        <div class="mini-spread">${r.items.map(it => `<figure><figcaption>${esc(it.position)}</figcaption>${cardImg(it.file, { alt: it.n + " " + it.name, cls: "lc", sizes: "84px" })}</figure>`).join("")}</div>
        ${r.items.map(it => `<div class="reading" data-text-source="${it.textSource}">
          <div class="pos">${esc(it.position)}</div>
          <div class="nm">${it.n}　${esc(it.name)}</div>
          <div class="en">${esc(it.en)} · ${esc(it.pc)}${srcTag("traditional")}</div>
          <div class="kw">${it.keywords.map(k => `<span>${esc(k)}</span>`).join("")}</div>
          <p>${esc(it.text)}${srcTag("self-authored")}</p></div>`).join("")}`;
    },

    promptBlock(r){
      return [
        "牌陣：" + r.computed.spread + "；雷諾曼不分正逆位。撲克牌角標只是牌面標示，未套用撲克牌占卜讀法。",
        ...r.items.flatMap((it, i) => [
          (i + 1) + ". " + it.position + "：" + it.n + " " + it.name + " " + it.en + "（" + it.pc + "）",
          "   本站自撰關鍵字：" + it.keywords.join("、"),
          "   本站自撰牌義：" + it.text
        ]),
        ...(r.items.length > 1 ? ["牌序：" + r.items.map(it => it.position).join(" → ") + "，請把牌依此順序連成一段脈絡。"] : [])
      ];
    },

    summary(r){
      return { result: r.items.map(it => it.position + "：" + it.n + " " + it.name).join("　"), keywords: r.items.flatMap(it => it.keywords) };
    }
  };
})());
