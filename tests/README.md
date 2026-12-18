# 檢查腳本

不影響網站本身，只在開發時執行。

| 指令 | 內容 | 需求 |
|---|---|---|
| `node tests/check-vendor.cjs` | 檢查 `vendor/yijing/hexagrams.js` 雜湊是否與 `SOURCE.json` 相同 | Node 18+ |
| `node tests/check-vendor.cjs ../yijing` | 同上，另外比對本機 yijing checkout 的 `data/hexagrams.js`，用來發現副本落後 | 同上 |
| `node tests/multi-checks.cjs` | multi.html 驗收：象徵性標示、來源標籤、禁用字詞、無外部請求、不寫 localStorage、鍵盤操作、資料損壞時的降級 | Node 18+、`npm i --no-save playwright` 與 Chromium（`--no-save` 不會產生 `package.json`；`node_modules/` 已列在 `.gitignore`） |

全部通過時結束碼為 0。
