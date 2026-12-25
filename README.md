# 路燈

第一人稱章節遊戲。目前有 1-1「跟緊前車，別開進深水」和 1-2「下水」，兩關直接接著玩，共用同一個溪谷。

網頁遊戲，three.js r128，不用打包：任何靜態伺服器打開 `index.html` 就能玩。

| 檔案 | 內容 |
|---|---|
| `js/level.js` | 溪谷地形、安全路線 `WAY`、假淺灘 `DECOYS`、深坑 `HOLES`、前車等人的位置 `GATES` |
| `js/drive.js` | 開車、進水熄火、前車、起霧距離。數字都在檔案開頭 |
| `js/water.js` | 水面、雨、水花、擋風玻璃水珠 |
| `js/world.js` | 模型載入（先 R2，抓不到用 `models/`）、石頭和樹的擺法、車 |
| `js/sink.js` | 1-2 全部：走路、游泳、拉車門、凍僵、水下找繩子、上岸。數字都在檔案開頭 |
| `js/faces.js` | 水裡那九個人：體型、衣服、頭髮、站姿都在 `PEOPLE`；只在水裡出現，故意看不清楚 |
| `js/sound.js` | 聲音，全部即時合成 |
| `js/main.js` | 流程、對白、畫面 |
| `partmoor/` | 共用零件的複製品，不要在這裡改 |

- `js/main.js` 的 `GAME`：在 meshmoor 開好 `games/<名字>/version.json` 後填上，模型版本就由那裡決定；空白時用最新版。
- 改了關卡或開車手感：`node test/bots.js`。跟車要過得去，亂猜要熄火。
- 改了 1-2：`PLAYWRIGHT=<playwright-core> node test/sink.mjs <輸出資料夾>`，機器人會從頭玩到尾。手機版加 `TOUCH=1 W=844 H=390`。
- 改了石頭或地形：`node test/stuck.js`，車不能被夾死。
- 改了畫面：`PLAYWRIGHT=<playwright-core> node test/shots.mjs <輸出資料夾>`；手機、按鍵、R2：`node test/play.mjs <輸出資料夾> <meshmoor 資料夾>`。

水面故意看不出深淺，只能照前車走。想多給一點提示，就調高 `js/water.js` 的 `FORD_HINT`（0 到 1）。

真實照片只當參考，不可以放進這個 repo。
