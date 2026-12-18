# 檢查腳本

不影響網站本身，只在開發時執行。

| 指令 | 內容 | 需求 |
|---|---|---|
| `node tests/check-vendor.cjs` | 檢查 `vendor/yijing/hexagrams.js` 雜湊是否與 `SOURCE.json` 相同 | Node 18+ |
| `node tests/check-vendor.cjs ../yijing` | 同上，另外比對本機 yijing checkout 的 `data/hexagrams.js`，用來發現副本落後 | 同上 |
| `node tests/check-sibilla.cjs` | La Vera Sibilla：`data/sibilla-data.js` 與 `data/sources/la-vera-sibilla-52-cards.csv` 逐列逐欄比對、CSV 雜湊、104 條牌義齊全、禁用字詞 | Node 18+ |
| `node tests/jyotish/check-swetest.cjs` | 印度占星：WASM 與原生 swetest 基準值（`jyotish/swetest-fixture.json`，17 個時刻）比對月亮恆星黃經，容許值 1 角分；時區換算；缺星曆檔時不改用 Moshier | Node 18+ |
| `node tests/jyotish/make-swetest-fixture.cjs <swetest> vendor/swisseph/ephe` | 重新產生 swetest 基準值（需自行由 Swiss Ephemeris v2.10.04 編譯原生 swetest） | Node 18+、原生 swetest |
| `node tests/jyotish/check-jhora.cjs` | 印度占星：與 Jagannatha Hora 對照值比對（星座、nakshatra 相同，黃經差 < 1 角分）。對照值須由使用者在 JHora 實際取得，填入 `jyotish/jhora-reference.json`（範本 `jhora-reference.template.json`）；未填時結束碼 3（UNVERIFIED） | Node 18+ |
| `node tests/multi-checks.cjs` | multi.html 驗收（五個系統）：象徵性標示、來源標籤、禁用字詞、無外部請求、不寫 localStorage、鍵盤操作、Sibilla 正逆位、印度占星出生月亮（時區換算確認、提示詞預設不含出生資料、分界提醒、夏令時間）、資料或星曆檔損壞時的降級 | Node 18+、`npm i --no-save playwright` 與 Chromium（`--no-save` 不會產生 `package.json`；`node_modules/` 已列在 `.gitignore`） |

全部通過時結束碼為 0。
