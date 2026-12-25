# ludeng（路燈）: first-person story game, three.js r128, plain scripts, no build step
Read `README.md` first: what each file does and which test to run after which change.
- Models live in meshmoor and come from Cloudflare R2. Never add or edit a model here; `models/` is only a copy made by `tools/sync-models.mjs`.
- `partmoor/` is a copy too: fix shared parts in the partmoor repo, then copy them over.
- This repo is public. No real photos, names or private details from the true story it is based on.
- All words the player sees are Traditional Chinese.
- Every push to `main` deploys and costs quota: batch the work, and run `node tools/stamp.mjs` before pushing.
- Every feature must play well on a computer, an upright phone and a sideways phone. Check all three (`test/phone.mjs`) before pushing.
