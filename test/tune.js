// node test/tune.js : tuning.json may only hold names and values that js/tune.js allows. The other tests load it too, so they play with the numbers players get.
require('../js/tune.js'); const { feel } = require('../tuning.json'); let bad = 0;
for (const [k, v] of Object.entries(feel)) { const l = TuneLimits[k]; if (!l || typeof v !== 'number' || v < l[0] || v > l[1]) { bad++; console.log('BAD ', k, v, l ? `must be ${l[0]} to ${l[1]}` : 'is not in js/tune.js'); } else Tune[k] = v; }
if (bad) { console.log('FAILED ' + bad); process.exit(1); } if (require.main === module) console.log('OK');
