# ludeng（路燈）: first-person story game, three.js r128, plain scripts, no build step
Read `README.md` first: what each file does and which test to run after which change.
- Models live in meshmoor and come from Cloudflare R2. Never add or edit a model here; `models/` is only a copy made by `tools/sync-models.mjs`.
- `partmoor/` is a copy too: fix shared parts in the partmoor repo, then copy them over.
- This repo is public. No real photos, names or private details from the true story it is based on.
- All words the player sees are Traditional Chinese.
- Play counts are already in: the `count.js` line in `index.html` is all of it. End of the chapter calls `window.gameStats?.event('end', 'win')`. Do not build another counter.
- Automatic deploys are off: pushing to `main` does not go live. Deploy by hand only when the owner says so (README 「上線」); each one costs quota. Run `node tools/stamp.mjs` before pushing.
- Changing only how it feels (speeds, breath, reach, button place)? Edit `tuning.json` alone and push with `[CF-Pages-Skip]`: no deploy needed. Steps in README 「調手感」.
- Every feature must play well on a computer, an upright phone and a sideways phone. Check all three (`test/phone.mjs`) before pushing.
- Shared parts first: before building anything, read https://github.com/sunososobro-hub/partmoor/blob/main/PARTS.md (code parts, and how to find models, textures and sounds in meshmoor). Use what is there; if it falls short, extend it there and come back; if other games could use it, make it a shared part. Only what this game alone needs is written here; when it is the same kind of thing as a shared part, leave one line in the PR or commit: `自己寫 <part>：<why>`. Do not rewrite old working code for this.
