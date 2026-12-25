# 路燈

第一人稱章節遊戲。目前是第一章：1-1「跟緊前車，別開進深水」、1-2「下水」、1-3「別急著踩油門」，三關直接接著玩，共用同一個溪谷。

網頁遊戲，three.js r128，不用打包：任何靜態伺服器打開 `index.html` 就能玩。

| 檔案 | 內容 |
|---|---|
| `js/level.js` | 溪谷地形、安全路線 `WAY`、假淺灘 `DECOYS`、深坑 `HOLES`、前車等人的位置 `GATES` |
| `tuning.json` | 手感數字：車速、閉氣秒數、抓取距離、按鈕位置……改這裡不用部署，見「調手感」 |
| `js/tune.js` | 每個手感數字的意思、預設值、最低和最高 |
| `js/drive.js` | 開車、進水熄火、前車、起霧距離。數字都在檔案開頭 |
| `js/water.js` | 水面、雨、水花、擋風玻璃水珠 |
| `js/world.js` | 模型載入（先 R2，抓不到用 `models/`）、石頭和樹的擺法、車 |
| `js/sink.js` | 1-2 全部：走路、游泳、拉車門、凍僵、水下找繩子、上岸。數字都在檔案開頭 |
| `js/sand.js` | 1-3 全部：陷沙、挖輪子、掛繩子、跟黃車一起出力。規則（`createSandRules`）不碰畫面，數字都在檔案開頭 |
| `js/sound.js` | 聲音，全部即時合成 |
| `js/main.js` | 流程、對白、畫面 |
| `partmoor/` | 共用零件的複製品，不要在這裡改。直拿橫拿、視角、點一下、按鈕位置都在裡面；`fingers.mjs` 是測試用的手指 |

- **模型都在 [meshmoor](https://github.com/sunososobro-hub/meshmoor)，從 R2 下載，不要在這裡做模型。** 要換模型：在 meshmoor 改、推，再把它的 `games/ludeng/version.json` 換成新 commit，遊戲不用重新部署。
- 網址加 `?info`，開場畫面會寫模型從 R2 還是內建來的。暫停畫面還會多一顆「複製效能紀錄」，哪裡卡一貼就知道。
- 載入畫面收掉前，`warmup` 會先把貼圖和材質備好（1-2 的在黑畫面時做）。新東西要在那之前放進場景，不要玩到一半才做。
- `models/` 是抓不到 R2 時用的備份。meshmoor 改過後跑 `node tools/sync-models.mjs <meshmoor 資料夾>` 更新。
- 水裡那九個人、皮卡駕駛、救命繩：meshmoor 的 `tools/drowned/build.mjs`。他們只在水裡出現，故意看不清楚。
- 改了關卡或開車手感：`node test/bots.js`。跟車要過得去，亂猜要熄火。
- 改了 1-2：`PLAYWRIGHT=<playwright-core> node test/sink.mjs <輸出資料夾>`，機器人會從頭玩到尾。手機版加 `TOUCH=1 W=844 H=390`。
- 改了 1-3：`node test/sand.js`（聽繩子的要出得來，亂踩的要陷到底），再跑 `test/dig.mjs`，用法跟 `sink.mjs` 一樣。
- 改了手機操作：`node test/phone.mjs <輸出資料夾>`，用真的滑動和點擊玩 1-2、1-3，直拿橫拿都測，中途還會轉向。手機的抓取範圍、閉氣時間在 `tuning.json`，`phone` 開頭的那些。
- 改了石頭或地形：`node test/stuck.js`，車不能被夾死。
- 改了畫面：`PLAYWRIGHT=<playwright-core> node test/shots.mjs <輸出資料夾>`；手機、按鍵、R2：`node test/play.mjs <輸出資料夾> <meshmoor 資料夾>`。

## 調手感（不用部署）

1. 改 `tuning.json`，一次只動一兩個數字。意思和範圍在 `js/tune.js`；超出範圍會夾回，名字打錯會忽略，遊戲不會壞。
2. 跑 `node test/tune.js`、`node test/bots.js`、`node test/sand.js`：它們用新的數字玩一遍，過不了關就不要推。
3. commit 訊息開頭一定要寫 `[CF-Pages-Skip]`，推 `main`。這個 commit 裡不要夾別的檔，不然那些檔不會上線。
4. 大約 5 分鐘內生效，玩家重新整理就拿到。要還原就把數字改回去。

遊戲開啟時從 GitHub 讀這個檔；讀不到就用部署時附的那份。加新的數字要先寫進 `js/tune.js`，那要部署一次。

## 上線

- 網址：[game.jovenven.com/ludeng](https://game.jovenven.com/ludeng)，302 轉到 `ludeng.jovenven.com`。
- Cloudflare Pages 專案 `ludeng` 接這個 repo，**自動部署已關（2026-12-25，owner 決定）：推 `main` 不會上線**，也沒有預覽版。owner 說要上線，才手動部署一次 `main`（`POST /accounts/{id}/pages/projects/ludeng/deployments`，表單 `branch=main`），用掉一次額度。不要把自動部署打開。
- 推之前跑 `node tools/stamp.mjs`，再用 `--check` 確認。它替每個 `.js` 的網址加版本碼，不然瀏覽器可能拿舊程式配新首頁，遊戲打不開。

水面故意看不出深淺，只能照前車走。想多給一點提示，就調高 `js/water.js` 的 `FORD_HINT`（0 到 1）。

真實照片只當參考，不可以放進這個 repo。
