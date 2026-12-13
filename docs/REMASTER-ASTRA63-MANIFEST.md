# Riley’s Wheel Brawl | Remaster

**Target** `jfeldman9-rgb/riley-wheel-brawl` · `rwb-w2` · `90b11f2`

The base is the supplied `rwb-w2-90b11f2-code.zip`. Its SHA-256 is `934a53af0a81c9f95d7b99d183ca41a2e02cff829667731356eddae2dc146f10`. This is an overlay for the checkout containing the original media. All 50 affected paths are listed below. The patch and the ZIP are alternative ways to install the same files.

## Apply and play

1. Start from a clean checkout of the target revision. Use `git apply --check rwb-remaster-astra63.patch` and then `git apply rwb-remaster-astra63.patch`, or extract the changed-files ZIP at the repository root. Use one method.
2. Serve the repository over HTTP as before. Normal browser startup selects Remaster. The title link switches profiles via a page reload. Use `?mode=classic` to play the original rules, `?mode=remaster` for the new rules and `?mode=remaster&motion=0` for reduced reaction motion. Embedded scenes without a browser profile retain the legacy default. They may set scene data `rules` to either profile name.
3. The existing keys, pad map and on-screen geometry are unchanged. After a damaging second kick, queue Attack for the forward finisher, hold back and queue Attack for a reverse kick, or press Special for a legal cast. No new buttons. In the clash, hold Special for two seconds or press it eight times. The existing touch button says FIRE. The original Classic profile retains the old input and scoring behavior, including its quirks.
4. No build command, engine update, server change or new media file is required. GitHub Pages paths remain relative. No deploy or push is included.

## What changed

- Confirmed hits separate a consumed swing from HP damage. A shield can take a notch or break while awarding zero damage credit. A clean third kick can send one body into a secondary opponent or a prop, with no recursive launch or extra meter. The normal 4 / 6 / 14 contact-stop frames become 2 / 3 / 6. A guard absorbs for one frame. Breaks, counters and KOs get 7 / 9 / 11. The stage still owns boss victory timing.
- World-space lines, closing marks, guard segments, an enemy label, off-screen markers and floor footprints distinguish threat, armor, counter and punish states. The HUD uses the live cast cost and Balefire gate. A pooled light, bounded material debris, procedural luminous threads, restrained directional recoil and Web Audio transients respond to the strongest contact. The visual path uses Phaser Graphics and additive sprites. There is no new full-screen filter, custom shader, face artwork, alternate camera angle or close-up.
- Run-owned teardown covers the presenter, HUD listener, preload watchdog, voice generation and renderer upload adapter. The audio loader accepts legacy bank requests while Remaster limits decoding to two concurrent jobs and a 12 MiB retained PCM cache. Per-line demand and queued reply lookahead preserve caption and voice scheduling. Phaser, the entrypoint, the main HUD source and the entire input implementation remain byte-identical.

| Stage | Remaster encounter |
|---|---|
| 1 · Emond’s Field | Align the opening grunts near a barrel, then meet a spear and hound flank. The Chief plants for 360 ms, commits to the charge, smashes props and exposes the wall punish. Separate cart and fire footprints mark different danger areas. The cart also knocks hounds away. |
| 2 · Baerlon | Archers use a same-side Zealot as moving cover. Break or flank the guard. A bounded second wave can enter early. Read the beam and Byar’s parry or opening. |
| 3 · Caemlyn | A rooftop arrival and a pursuit trigger lead into marked falling tiles. Dispel time and blink counter cues expose the real Fade. |
| 4 · Shadar Logoth | A moving shaft supplements fixed light. Interrupting a chant expands it for three seconds. The fog checks the safe strip before letting it move or shrink. |
| 5 · The Blight | Burning a trunk opens a nearby thorn path. Fire clears spore clouds. The oak, tether counter and overdraw give a visible second use for positioning. |
| 6 · The Stone of Tear | Swinging lamps reveal the Gray Man before the existing fire-to-oil interaction. The fourth swing has a distinct final 180 ms cue. A shortened sequence gets no fourth cue. |
| 7 · Rhuidean | Bait enemies onto four glass strikes. Asmodean reprises the rehearsal in his first phrase. Gold-note return produces a counter reaction on the actual encounter clock. |
| 8 · Dumai’s Wells | Directional fire follows earth with the real delay and burn window. Ward segments, exposure and threads show which Sister to attack. The linked pair follows turns and jumps, replies to a clean finisher once and pushes the opposing beams visibly. Existing story, final safety completion, credits and return flow remain owned by their original systems. |

## Test results

Node v24.24.0 · `node --test tests/*.test.mjs`

| Snapshot | Total | Pass | Fail | Skipped | Cancelled |
|---|---:|---:|---:|---:|---:|
| Untouched archive | 1,883 | 1,784 | 96 | 3 | 0 |
| Remaster overlay | 1,931 | 1,832 | 96 | 3 | 0 |

Both full runs exited with status 1. Comparing the complete failed-test name multisets showed **zero new failures**. Every original passing test still passed. All 48 additions passed. The 94 file-dependent failures involve omitted assets, reference artwork, supporting material or audits that require them. Two phone layout tests invoke a Chromium launcher whose executable at `/usr/lib/chromium/chromium` is missing. Counts include test files that abort at import time. Nothing was skipped or mocked in the existing suite to change its outcome. The existing protection test checks that tracked tests are clean against HEAD. Run it on a committed snapshot, as done here, since the revised byte pin is tracked.

- `RWB_BASE_GIT_COMMIT=90b11f2 node tests/helpers/run-full-stage-simulations.mjs` regenerated the original Stage 1 evidence. All 18 Classic records and aggregate results deep-equal the archive, including combat outcomes and timing. Only base identification and source hashes changed.
- `node tools/remaster/verify-stages.mjs` ran seeds 1, 2, 3, 4, 5, 10, 20, 100 and 97 at 60 Hz with the production bot, normal health, story off and no god mode. **70 clears, 2 game overs, 0 timeouts** in 72 independent stage runs. Stage 4 seed 3 and Stage 8 seed 2 ended in boss-fight losses. Each other stage cleared 9/9. No circle timeout. All 14 recorded clashes were won through inputs, including eight finals. The linked second-target reply occurred once across the nine Stage 8 bot runs. A focused test separately verifies one 6-point reply and no duplicate.
- The phone probe was smoke-tested against stub wrappers and events. The visual tests check finite drawing coordinates using stubs. The controller tests step real scene logic with simulated buttons. The audio tests use a stub decoder. These are logic checks, with no browser rendering, live playback or physical hardware in the loop.
- Packaging checks apply the patch and extract the overlay independently over fresh copies of all 880 archive files. Both installations must match the same 897 tracked files byte for byte. Reverse application must restore the original 880 exactly.

## Phone and delivery budgets

- The checked-in pre-fight pin was 20,795,840 bytes. Re-evaluating the repository audit’s source partitions and import walk on both trees gives a net +53,900 bytes. Holding the omitted files constant projects **20,849,740 bytes**, 150,260 below Stage 8’s 21,000,000 gate and 4,150,260 below 25,000,000. The historical category excludes streamed video. It cannot certify a complete cold visit including the four intro clips. The fixture reflects the new source sizes. No byte threshold was raised.
- The physical upload adapter is scoped to Remaster on coarse pointers. It preserves atlas cuts and logical dimensions while downsampling large static uploads. It uses a 94 MiB working target for these uploads to leave room for other allocations. It leaves video, dynamic textures, generated canvases and render targets alone. The trade-off is softer fine detail and transient CPU canvas storage. Existing stage demand loaders continue to allocate and release their own assets.
- From the character atlas JSON, predicted base color upload MiB before dynamic pressure are 50.93 street / 49.22 boss for Stage 1, 37.56 / 45.42 for Stage 2 and 41.40 / 45.96 for Stage 3. These figures exclude other art, render targets, mip levels and browser overhead. They are component estimates. There is no physical iPhone measurement in the source ZIP.
- `node tools/audit-stage1.mjs` stops at missing `assets/ui`. `node tools/stage8/memory.mjs` stops at missing `assets/stage8/chars/s8allies.webp`. Run those checks with media. Verify all eight stages including transitions, restart and background/resume on iPhone Safari. Check peak GL below 120 MiB, fight p95 at or below 16.7 ms, cold requests, subtitle and touch clearance, art orientation and face concealment. Compare the two rules profiles on the same phone. No 60 FPS, GPU, audiovisual or human-preference certification is implied.
- Optional Web Inspector probe on a loaded Remaster stage uses `const p = await import(new URL('tools/remaster/phone-check.mjs', document.baseURI))`, then `const trace = p.capture(window)` and after play `trace.stop()`. Use a fresh visit for each stage. The diagnostic separates source pixels from estimated GL wrappers and audio cache. It cannot see driver allocations, in-flight decoder memory or every network request. Run frame timing separately without the probe.

## Complete file inventory

There are 17 additions, 33 modifications and no deletions. Existing test modules and helpers are unchanged. The byte fixture and generated source-hash evidence are included explicitly.

| Status | Repo-relative path | Change |
|---|---|---|
| A | `MANIFEST.md` | Installation, file inventory, measurements and verification limits. |
| M | `docs/stage1/evidence/full-stage-simulation.json` | Regenerated Classic evidence with updated source hashes and base, identical outcomes. |
| A | `src/action-state.js` | Resolve Special from connected input, combine edge and sustained progress once. |
| M | `src/aginor.js` | Record actual drain ticks. |
| M | `src/audio.js` | Concurrency-limited voice queue, PCM accounting, eviction, synthesized transients and ducking. |
| M | `src/blackajah.js` | Distinguish projectile and secondary ward interactions. |
| A | `src/combat-hud.js` | Draw live meter and readiness in the existing HUD. |
| A | `src/combat-routes.js` | Route choice, timed confirmations and bounded swept launch. |
| M | `src/cultists.js` | Notify a broken chant, including a finishing hit. |
| A | `src/encounters.js` | Encounter timing, formations, hints, moonlight, blight and rehearsal. |
| M | `src/enemies.js` | Chief charge commitment and prop collision. |
| M | `src/fx.js` | Route impacts to the run presenter. |
| M | `src/grayman.js` | Swinging-lamp visibility. |
| A | `src/hit-outcome.js` | Contact geometry, guard, armor, damage, counter and reward resolution. |
| M | `src/main.js` | Set the browser rules profile. |
| A | `src/mobile-plates.js` | Static physical upload sizing and texture high-water ledger. |
| M | `src/perf.js` | Throttle metadata refresh and live summaries while retaining exact report statistics. |
| A | `src/phase-assets.js` | Early-stage cast selection, boss load, retry, release and stale-run checks. |
| M | `src/powers.js` | Prevent an absorbed Air Whip from moving protected targets. |
| A | `src/projectile-view.js` | Reuse paired projectile core and glow nodes. |
| A | `src/remaster.js` | Run scope, event history, strongest reaction, clocks and cleanup. |
| M | `src/riley.js` | Confirmed combo routes, swing ownership and direct damage feedback. |
| A | `src/rules.js` | Browser and embed policy, URL selection and title switch. |
| M | `src/stage1.js` | Shared scene, phase loads, encounter slots, combat, frame sample, camera, cart and projectile integration. |
| M | `src/stage2.js` | Coarse-pointer plate loads. |
| M | `src/stage3.js` | Plate loads and defer Fade pages when only metadata arrives. |
| M | `src/stage5-hurt.js` | Report direct hazard HP loss after existing gates. |
| M | `src/stage5.js` | Send counter feedback from encounter owners. |
| M | `src/stage6-freeze.js` | Clear pending branches during the Rand call. |
| M | `src/stage6.js` | Route encounter counter cues. |
| M | `src/stage7-freeze.js` | Clear pending branches during helper and clash freezes. |
| M | `src/stage7-notes.js` | Carry rehearsal into the first phrase and acknowledge reflections. |
| M | `src/stage7-quality.js` | Use unadjusted cadence in Remaster. |
| M | `src/stage8-arena.js` | Gate the intercept prompt on an available fireball. |
| M | `src/stage8-circle.js` | Track safety completions separately. |
| M | `src/stage8-clash.js` | Physical Special input, skip release, reply lookahead and FIRE label. |
| M | `src/stage8-hud.js` | Separate objective and link indicators from the enemy bar. |
| M | `src/stage8-lifecycle.js` | Bound clash steps on long frames. |
| M | `src/stage8-link.js` | Award one real second-target reply per confirmed finisher. |
| M | `src/stage8-story.js` | Preload near-term fallback narration. |
| M | `src/stage8-view.js` | Moving meeting point, active ward, clipped fire, duo fallback and plate layout caching. |
| M | `src/stage8-volley.js` | Shared burn age and clipped strip geometry. |
| A | `src/threats.js` | Threat timing, hit areas, warning shapes and focus priority. |
| A | `src/weave-view.js` | Local light, material debris, linked threads, cues and clash presentation. |
| M | `src/whitecloaks.js` | Shield feedback ownership and archer positioning. |
| M | `tests/fixtures/stage8-bytes.json` | Refresh the source delta and total, preserve the historic baseline. |
| A | `tests/remaster-audio.test.mjs` | Decode concurrency, eviction, restart and Classic load tests. |
| A | `tests/remaster.test.mjs` | Profile, contact, device input, stage, phase-load and presentation tests. |
| A | `tools/remaster/phone-check.mjs` | Optional live GL, resource and voice sampling. |
| A | `tools/remaster/verify-stages.mjs` | Reproducible nine-seed campaign logic sweep. |
