/* 易經轉接：三枚硬幣法起六爻，算出本卦、變爻與之卦。
   資料：vendor/yijing/hexagrams.js 的 TRIGRAMS、HEXAGRAMS（yijing repo 的釘選副本，來源見 vendor/yijing/SOURCE.json）。
   起卦規則與 yijing 頁相同：每枚硬幣 2 或 3，三枚相加得 6／7／8／9；lines[0] 為初爻。 */
registerSystem((() => {
  const POS = ["初","二","三","四","五","上"];
  const LINE_NAME = { 6:"老陰", 7:"少陽", 8:"少陰", 9:"老陽" };
  const glyph = no => String.fromCodePoint(0x4DBF + no);   // Unicode 卦符 U+4DC0 起依文王卦序
  const isYang = v => v === 7 || v === 9;
  const isChanging = v => v === 6 || v === 9;
  /* 由六爻值算出二進位字串（由下往上，1=陽）；changed=true 時變爻翻轉 */
  const toBinary = (values, changed) => values.map(v => (changed && isChanging(v)) ? (isYang(v) ? "0" : "1") : (isYang(v) ? "1" : "0")).join("");
  const trigramsOf = b => ({ lower: TRIGRAMS[b.slice(0,3)], upper: TRIGRAMS[b.slice(3,6)] });
  const triText = t => t.symbol + " " + t.name + "（" + t.nature + "）";

  function hexItem(position, binary){
    const h = HEXAGRAMS[binary], t = trigramsOf(binary);
    return { key: "hex-" + h.no, position, binary, no: h.no, name: h.name,
      upper: triText(t.upper), lower: triText(t.lower),
      keywords: [], text: h.summary, action: h.action, textSource: "self-authored" };
  }

  return {
    id: "yijing",
    label: "易經",
    kind: "draw",
    dataVersion: "yijing@096c629",
    data: "vendor/yijing/hexagrams.js（自 yijing repo 釘選）",
    options: null,

    validate(){
      const items = [];
      const tri = typeof TRIGRAMS === "object" && TRIGRAMS ? Object.keys(TRIGRAMS) : [];
      const bins = typeof HEXAGRAMS === "object" && HEXAGRAMS ? Object.keys(HEXAGRAMS) : [];
      items.push(checkItem("八卦 8 筆", tri.length === 8 && tri.every(k => /^[01]{3}$/.test(k)), tri.length + " 筆"));
      items.push(checkItem("六十四卦 64 筆", bins.length === 64, bins.length + " 筆"));
      const badBin = bins.filter(b => !/^[01]{6}$/.test(b));
      items.push(checkItem("卦象代碼為 6 位二進位", badBin.length === 0, badBin.join(", ")));
      const nos = bins.map(b => HEXAGRAMS[b].no);
      const okNo = new Set(nos).size === 64 && nos.every(n => Number.isInteger(n) && n >= 1 && n <= 64);
      items.push(checkItem("卦序 1–64 不重複", okNo));
      const missing = bins.filter(b => !["name","summary","action"].every(k => typeof HEXAGRAMS[b][k] === "string" && HEXAGRAMS[b][k]));
      items.push(checkItem("卦名、摘要、行動提示齊全", missing.length === 0, missing.join(", ")));
      return checkResult(items);
    },

    run(input, rng){
      const lines = [];
      for(let i = 0; i < 6; i++){
        const coins = [0,0,0].map(() => rng.random() < 0.5 ? 2 : 3);
        lines.push({ value: coins[0] + coins[1] + coins[2], coins });
      }
      const values = lines.map(l => l.value);
      const primaryBinary = toBinary(values, false);
      const moving = values.some(isChanging);
      const changedBinary = moving ? toBinary(values, true) : null;
      const items = [hexItem("本卦", primaryBinary)];
      if(moving) items.push(hexItem("之卦", changedBinary));
      return {
        schemaVersion: 1, system: "yijing", dataVersion: this.dataVersion,
        createdAt: input.createdAt, question: input.question,
        method: "three-coins", randomSource: rng.source,
        computed: { lines, primaryBinary, changedBinary, movingPositions: values.map((v, i) => isChanging(v) ? POS[i] : null).filter(Boolean) },
        items,
        notes: ["白話摘要與行動提示為本站自撰，不是《易經》原文。"]
      };
    },

    render(r){
      const lineRows = r.computed.lines.map((l, i) => {
        const yang = isYang(l.value), ch = isChanging(l.value);
        return `<div class="yl${ch ? " changing" : ""}"><span class="yl-pos">${POS[i]}爻</span>` +
          `<span class="bar ${yang ? "yang" : "yin"}" aria-hidden="true">${yang ? "<i></i>" : "<i></i><i></i>"}</span>` +
          `<span class="yl-val">${l.value} ${LINE_NAME[l.value]}${ch ? "（變）" : ""}</span></div>`;
      }).join("");
      const hexHTML = it => `<div class="reading" data-text-source="${it.textSource}">
        <div class="pos">${it.position}</div>
        <div class="nm"><span class="glyph" aria-hidden="true">${glyph(it.no)}</span> ${esc(it.name)}</div>
        <div class="note">第 ${it.no} 卦　上卦 ${esc(it.upper)}　下卦 ${esc(it.lower)}${srcTag("traditional")}</div>
        <p>${esc(it.text)}${srcTag("self-authored")}</p>
        <p class="note">${esc(it.action)}</p></div>`;
      const moving = r.computed.movingPositions;
      return `<div class="block-h">六爻（由下往上擲，畫面上爻在上）${srcTag("computed")}</div>
        <div class="hex" role="img" aria-label="六爻由初到上：${r.computed.lines.map(l => l.value).join("、")}">${lineRows}</div>
        <p class="note">${moving.length ? "變爻：" + moving.map(p => p + "爻").join("、") : "六爻皆不變，只看本卦。"}</p>
        ${r.items.map(hexHTML).join("")}`;
    },

    promptBlock(r){
      const hexLines = (title, it) => [
        "【" + title + "】第 " + it.no + " 卦　" + it.name,
        "卦象代碼：" + it.binary,
        "上卦：" + it.upper,
        "下卦：" + it.lower,
        "本站自撰白話摘要：" + it.text,
        "本站自撰行動提示：" + it.action
      ];
      const lines = r.computed.lines;
      const moving = lines.map((l, i) => ({ l, i })).filter(m => isChanging(m.l.value));
      return [
        "起卦方式：三枚硬幣法，由初爻往上擲六次。",
        "【六爻結果】（由上爻到初爻）",
        ...lines.map((l, i) => POS[i] + "爻：" + l.value + " " + LINE_NAME[l.value]).reverse(),
        ...hexLines("本卦", r.items[0]),
        "【變爻】" + (moving.length ? moving.map(m => POS[m.i] + "爻 " + m.l.value + " " + LINE_NAME[m.l.value]).join("、") : "無。六爻皆不變，請以本卦為核心，不需要硬加入之卦。"),
        ...(r.items[1] ? hexLines("之卦", r.items[1]) : ["【之卦】無。"])
      ];
    },

    summary(r){
      const p = r.items[0], c = r.items[1];
      return { result: "本卦 第" + p.no + "卦 " + p.name + (c ? " → 之卦 第" + c.no + "卦 " + c.name : "（六爻皆不變）"), keywords: [] };
    }
  };
})());
