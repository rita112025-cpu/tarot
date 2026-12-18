/* 多系統整合頁（multi.html）共用：系統註冊、來源標籤、象徵性標示、合併提示詞。
   依賴 common.js 的 rand、shuffle、esc、Q_STEP、NO_Q_STEP、REMIND_STEP，必須在 common.js 之後、各系統檔之前載入。
   所有內容只在瀏覽器內處理，不送出任何資料。

   每個系統檔以 registerSystem() 註冊一個轉接物件（adapter），介面如下：
     id、label、kind（"draw"：隨機產生；"chart"：依時間計算）、dataVersion、data（資料來源說明）
     options      ：可選設定，例如張數 [{value,label}]；沒有則為 null
     optionsLabel ：（選用）設定選單的標題，預設「張數」
     defaultChecked：（選用）false 表示預設不勾選
     controlsHtml()、bindControls()：（選用）額外輸入欄位的 HTML 與事件綁定
     collect()    ：（選用）執行前讀取額外輸入，回傳值放在 input.extra；不合格時丟出錯誤
     prepare()    ：（選用）執行前的非同步準備，例如載入計算程式；回傳 Promise
     validate()   ：資料結構自我檢查，回傳 {pass, items:[{name,pass,detail}]}
     run(input,rng)：產生 Reading；draw 類只能透過傳入的 rng 取亂數
     render(r)    ：回傳結果 HTML 字串，不得改動 r
     promptBlock(r)：回傳本系統在合併提示詞中的文字行（陣列）
     summary(r)   ：回傳並排對照用的 {result, keywords}
*/

/* ---------- 來源標籤（規格 §3.1） ---------- */
const SOURCE_TAGS = {
  "computed": "計算結果",
  "traditional": "傳統對應",
  "self-authored": "本站自撰",
  "user-provided": "使用者提供"
};
function srcTag(kind){
  if(!Object.prototype.hasOwnProperty.call(SOURCE_TAGS, kind)) throw new Error("未知的來源類型：" + kind);
  return `<span class="src-tag" data-src="${kind}">${SOURCE_TAGS[kind]}</span>`;
}

/* ---------- 象徵性標示（規格 §3.2）：文字只在這裡定義，各系統不得自行撰寫 ---------- */
function symbolicBanner(label){
  return `<p class="sym-banner" role="note"><strong>象徵性詮釋</strong>以下依「${esc(label)}」框架整理，無法以科學方法驗證，不構成醫療、法律、財務或心理判斷。</p>`;
}

/* ---------- 系統註冊 ---------- */
const MULTI_SYSTEMS = [];
function registerSystem(adapter){
  ["id","label","kind","dataVersion","validate","run","render","promptBlock","summary"].forEach(k => {
    if(adapter[k] === undefined) throw new Error("系統 " + (adapter.id || "?") + " 缺少 " + k);
  });
  if(MULTI_SYSTEMS.some(s => s.id === adapter.id)) throw new Error("系統 id 重複：" + adapter.id);
  MULTI_SYSTEMS.push(adapter);
}
const systemById = id => MULTI_SYSTEMS.find(s => s.id === id);

/* 隨機來源：common.js 的 rand（crypto.getRandomValues）與以它為基礎的 Fisher–Yates shuffle */
const MULTI_RNG = { random: rand, shuffle, source: "crypto.getRandomValues" };

/* 檢查結果的統一格式 */
function checkItem(name, pass, detail){ return { name, pass: !!pass, detail: detail || "" }; }
function checkResult(items){ return { pass: items.every(i => i.pass), items }; }

/* ---------- 合併提示詞（規格 §3.4） ---------- */
const CN_NUM = ["一","二","三","四","五","六","七","八","九","十"];
function multiPrompt(question, readings){
  const q = (question || "").trim();
  const labels = readings.map(r => systemById(r.system).label);
  const rules = [
    "不要重新起卦、重新抽牌或重新計算，不要另外產生隨機結果，也不要替換任何系統的結果。",
    "以下各系統的結果就是本次實際結果，請直接依資料解讀。",
    "各系統分開解讀，每一段都要標明使用的是哪個系統的框架。",
    "不得因為多個系統的結果相近，就宣稱可信度提高；不要把不同系統的結果合併成單一結論。",
    "各系統都屬象徵性解讀，目前無法以科學方法驗證其預測能力；請區分象徵性詮釋與客觀事實。",
    "標示「本站自撰」的文字是本網站自撰的簡短說明，不是《易經》原文或特定塔羅、雷諾曼、La Vera Sibilla 書籍的原文，請勿當成經典引用。",
    "資訊不足以回答時，請直接說明不足，不要硬編。"
  ];
  const steps = [
    ["逐一解讀各系統", "依下列系統順序，每個系統各寫一段，段首標明系統名稱，說明它在該系統框架下呈現的主要意思。"],
    ["並排對照", "只列出各系統呈現的主題有哪些相近、哪些不同；不要推論哪個系統比較可信，也不要因為相近就提高確定程度。"],
    q ? Q_STEP : NO_Q_STEP,
    REMIND_STEP
  ];
  const body = readings.flatMap((r, i) => [
    "",
    "═══ 系統" + CN_NUM[i] + "：" + labels[i] + " ═══",
    ...systemById(r.system).promptBlock(r)
  ]);
  return [
    "請分別依照下列各占卜系統的傳統象徵，解讀這次已經完成的結果。各系統分開解讀。",
    "",
    "重要：",
    ...rules.map((r, i) => (i + 1) + ". " + r),
    "",
    "【占問問題】",
    q || "未填寫具體問題。",
    "",
    "【本次使用的系統】",
    labels.join("、"),
    ...body,
    "",
    "請依以下順序解讀：",
    "",
    ...steps.flatMap(([t, b], i) => [CN_NUM[i] + "、" + t, b, ""]),
    "請不要把象徵性解讀描述成已確定會發生的客觀事件。"
  ].join("\n");
}
