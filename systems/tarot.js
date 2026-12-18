/* 塔羅轉接：78 張，只用正位。
   資料：data/tarot-data.js 的 MAJOR、ROMAN、MAJOR_SLUG、SUITS、RANK_ZH、RANK_EN（與 tarot.html 共用）。
   牌組建立方式與 tarot.html 相同。 */
registerSystem((() => {
  const pad2 = n => String(n).padStart(2, "0");
  function buildDeck(){
    const deck = [];
    MAJOR.forEach((m, i) => deck.push({ id: i, arcana: "major", num: i, zh: m[0], en: m[1], kw: m[2].split("、"), text: m[3], sub: "大阿爾克那 " + ROMAN[i] }));
    Object.entries(SUITS).forEach(([key, s]) => s.cards.forEach((c, r) => deck.push({
      id: deck.length, arcana: key, rank: r, zh: s.zh + RANK_ZH[r], en: RANK_EN[r] + " of " + s.en, kw: c[0].split("、"), text: c[1], sub: s.zh + "・" + s.el })));
    return deck;
  }
  const cardFile = c => c.arcana === "major"
    ? `major-${pad2(c.num)}-${MAJOR_SLUG[c.num]}.webp`
    : `${c.arcana}-${pad2(c.rank + 1)}-${RANK_EN[c.rank].toLowerCase()}.webp`;
  const SPREADS = {
    "3": { labels: ["過去","現在","未來"], name: "三張牌：過去・現在・未來" },
    "1": { labels: ["抽到的牌"], name: "單張牌" }
  };
  let DECK = null;

  return {
    id: "tarot",
    label: "塔羅",
    kind: "draw",
    dataVersion: "tarot/data/tarot-data.js",
    data: "data/tarot-data.js（與 tarot.html 共用）",
    options: [{ value: "3", label: "三張：過去・現在・未來" }, { value: "1", label: "一張" }],

    validate(){
      const items = [];
      try{
        const deck = buildDeck();
        items.push(checkItem("大阿爾克那 22 張", MAJOR.length === 22, MAJOR.length + " 張"));
        items.push(checkItem("羅馬數字與圖檔名各 22 筆", ROMAN.length === 22 && MAJOR_SLUG.length === 22));
        const suits = Object.keys(SUITS);
        items.push(checkItem("四花色各 14 張", suits.length === 4 && suits.every(k => SUITS[k].cards.length === 14), suits.map(k => k + " " + SUITS[k].cards.length).join("、")));
        items.push(checkItem("階級名稱 14 筆", RANK_ZH.length === 14 && RANK_EN.length === 14));
        items.push(checkItem("合計 78 張", deck.length === 78, deck.length + " 張"));
        const files = deck.map(cardFile);
        items.push(checkItem("圖檔名不重複", new Set(files).size === 78));
        items.push(checkItem("關鍵字與牌義齊全", deck.every(c => c.kw.length && c.kw.every(Boolean) && c.text)));
        DECK = deck;
      }catch(e){ items.push(checkItem("資料可讀取", false, e.message)); }
      return checkResult(items);
    },

    run(input, rng){
      if(!DECK) throw new Error("塔羅資料尚未通過檢查");
      const sp = SPREADS[input.option] || SPREADS["3"];
      const cards = rng.shuffle(DECK).slice(0, sp.labels.length);
      return {
        schemaVersion: 1, system: "tarot", dataVersion: this.dataVersion,
        createdAt: input.createdAt, question: input.question,
        method: "shuffle-pick-" + sp.labels.length, randomSource: rng.source,
        computed: { spread: sp.name, cards: cards.map(c => ({ id: c.id, file: cardFile(c) })) },
        items: cards.map((c, i) => ({ key: "tarot-" + c.id, position: sp.labels[i], name: c.zh, en: c.en, sub: c.sub, file: cardFile(c),
          keywords: c.kw.slice(), text: c.text, textSource: "self-authored" })),
        notes: ["只使用正位。", "關鍵字與牌義為本站自撰，不是特定塔羅書的原文。"]
      };
    },

    render(r){
      return `<div class="block-h">${esc(r.computed.spread)}（只用正位）${srcTag("computed")}</div>
        <div class="mini-spread">${r.items.map(it => `<figure><figcaption>${esc(it.position)}</figcaption>${cardImg(it.file, { alt: it.name, sizes: "84px" })}</figure>`).join("")}</div>
        ${r.items.map(it => `<div class="reading" data-text-source="${it.textSource}">
          <div class="pos">${esc(it.position)}</div>
          <div class="nm">${esc(it.name)}</div><div class="en">${esc(it.en)}</div>
          <div class="note">${esc(it.sub)}${srcTag("traditional")}</div>
          <div class="kw">${it.keywords.map(k => `<span>${esc(k)}</span>`).join("")}</div>
          <p>${esc(it.text)}${srcTag("self-authored")}</p></div>`).join("")}`;
    },

    promptBlock(r){
      return [
        "牌陣：" + r.computed.spread + "；只使用正位。",
        ...r.items.flatMap((it, i) => [
          (i + 1) + ". " + it.position + "：" + it.name + " " + it.en + "（" + it.sub + "）",
          "   本站自撰關鍵字：" + it.keywords.join("、"),
          "   本站自撰牌義：" + it.text
        ]),
        ...(r.items.length > 1 ? ["牌序：" + r.items.map(it => it.position).join(" → ") + "，請把牌依此順序串成一條脈絡。"] : [])
      ];
    },

    summary(r){
      return { result: r.items.map(it => it.position + "：" + it.name).join("　"), keywords: r.items.flatMap(it => it.keywords) };
    }
  };
})());
