// 推 main 之前跑：把 index.html 裡每個程式檔的網址加上內容雜湊（main.js?v=1a2b3c4d）。內容變了網址就變，瀏覽器一定抓新的。
// 為什麼：jovenven.com 會讓瀏覽器把 .js 記住幾小時；首頁是新的、程式是舊的，遊戲就打不開。做法來自 army-at-the-walls。
// 用法：node tools/stamp.mjs（改檔）；node tools/stamp.mjs --check（只檢查，過期就失敗）
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const ROOT = path.resolve(import.meta.dirname, '..'), html = path.join(ROOT, 'index.html'), src = fs.readFileSync(html, 'utf8'), stale = [];
const out = src.replace(/(<script src=")(?!https?:|\/\/)([^"?]+)(\?v=[0-9a-f]+)?"/g, (all, head, file) => {
  const next = `${head}${file}?v=${createHash('sha1').update(fs.readFileSync(path.join(ROOT, file))).digest('hex').slice(0, 8)}"`; if (next !== all) stale.push(file); return next; });
if (process.argv.includes('--check')) { if (stale.length) { console.error('FAIL 版本碼過期，先跑 node tools/stamp.mjs：' + stale.join('、')); process.exit(1); } console.log('stamps ok'); }
else { fs.writeFileSync(html, out); console.log(stale.length ? 'stamped: ' + stale.join('、') : 'already current'); }
