// node tools/sync-models.mjs <meshmoor folder> : refreshes models/, the built-in copies used when R2 cannot be reached.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), FROM = process.argv[2], box = {}; box.globalThis = box; vm.createContext(box);
for (const f of ['js/level.js', 'js/world.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), box);
const SHELF = 'styles/modern/realistic/', list = Object.entries(box.World.FILES).map(([n, d]) => `${SHELF}${d}/${n}.glb`); list.push('base/textures/ground/gravel_1024_c.webp', 'base/textures/ground/gravel_1024_n.webp');
for (const f of [...list]) if (f.endsWith('.glb')) { const b = fs.readFileSync(path.join(FROM, f)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); for (const i of j.images || []) if (i.uri) list.push(path.posix.normalize(path.posix.dirname(f) + '/' + i.uri)); }
fs.rmSync(path.join(ROOT, 'models'), { recursive: true, force: true }); for (const f of new Set(list)) { const to = path.join(ROOT, 'models', f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(FROM, f), to); } console.log(new Set(list).size, 'files');
