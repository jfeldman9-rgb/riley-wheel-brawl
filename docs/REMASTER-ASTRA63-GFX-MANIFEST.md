# Riley’s Wheel Brawl · graphics pass

**Incremental Pass 2. Apply once over the delivered Pass 1 Remaster for rwb-w2 at 90b11f2.** This package requires Pass 1. The earlier MANIFEST.md describes the Pass 1 snapshot. This file supersedes its graphics, budget and test sections.

## Install

Use either the patch or the overlay on a clean Pass 1 checkout. The two payloads are equivalent. The patch includes this manifest. The ZIP uses repo-relative paths without a wrapper directory. There are 8 additions, 7 modifications and no deletions.

```sh
git apply --check rwb-remaster-astra63-gfx.patch
git apply rwb-remaster-astra63-gfx.patch
```

Alternatively, extract rwb-remaster-astra63-gfx-changed-files.zip over the repository root. Keep the existing media in place. There is no build, asset conversion, new dependency, new control or deployment step. For a reproducible starting point the Pass 1 changed-files ZIP has SHA-256 `a103391cd907fd1df5953bcf84c8b1114822a24c2d115c8cb303a8b648d15be1`.

Normal play uses Remaster. Use `?mode=classic` for the original profile. Use `?mode=remaster&shader=0` to check the sprite and vector path independently, or `?mode=remaster&motion=0` for reduced motion. The existing reduced-motion media preference also applies. No portrait, character art, facial detail, close-up, camera zoom or external binary has been added. Echoes use flat silhouettes of live frames only on WebGL with Phaser 4 FILL support.

## Visible changes

| Stage | Treatment |
|---|---|
| 1 · Emond’s Field | Cold snow and blue shadows against moving firelight. Embers rise at two depths. Nearby fires light the fighter edge, broken wood leaves chips and cart fires leave char. |
| 2 · Baerlon | Steel-blue rain, warm light pools and brief localized lightning. Guard plates lose teeth as the guard breaks. |
| 3 · Caemlyn | Rose sky, violet street shadows and drifting dust. Fade copies retain the missing-shadow clue. The boss halo recedes during a split. |
| 4 · Shadar Logoth | Silver-green mist. The lit floor follows the encounter’s moving moonshaft and expands with its actual safe radius. |
| 5 · The Blight | Ochre canopy, green bounce and swaying spores. A bright braided tether reads against the darker street. |
| 6 · Stone of Tear | Cold storm light, slanting rain, lightning and amber pools. Concealed Gray Men get no extra outlines. The fourth-hit opportunity uses a distinct fork. |
| 7 · Rhuidean | Hot sand streaks, cool glass glints and persistent shards from the musical strikes. Gold notes carry bright moving filaments. |
| 8 · Dumai’s Wells | Ash in violet light. Three ward segments show Sister protection. The linked pair has opposing strands, a grounded companion and a burst at the reply target. The clash carries two colored weaves into a moving knot, with the original duo art and boss timing. |

The player’s active attack frame starts a tapered arc matched to height and facing. A short fan of sparks points along the impact. Running, kicks, launches and casts use brief pose echoes. Landing flattens an extra contact shadow under the existing soft shadow. Chips, scorch and ground fractures are cached in world space. Decals are cosmetic and never indicate a damage timer.

The HUD shows current health immediately and delays only the lost segment. The boss frame retains 33% and 66% ticks and adds phase jewels. The combo badge uses D, C, B, A and S at 2, 5, 9, 15 and 24 hits. It changes no score or timing. Chapter banners yield to captions, cards, scripted beats and boss introductions. Armor brackets, guard teeth, counter forks, open rings and closing marks differ in shape as well as color.

## File inventory

| Change | Path | Purpose |
|---|---|---|
| Add | MANIFEST-GFX.md | Installation, coverage, validation and constraints. |
| Modify | docs/stage1/evidence/full-stage-simulation.json | Regenerated Classic evidence. Only the Stage1 source digest changed. |
| Modify | src/combat-hud.js | Bind new HUD drawing and lifecycle to the Remaster overlay. Retain cast costs and touch state. |
| Add | src/gfx-budget.js | Pool limits, texture headroom and cadence controller. |
| Add | src/gfx-fight.js | Pose silhouettes, rim and impact accents, height-aware shadows, pooled light selection, companion and clash handling. |
| Add | src/gfx-hud.js | Beveled meters, damage trails, phase marks, style badge and stage banner. |
| Add | src/gfx-local.js | One localized shader with four procedural modes, warmup, failure handling and cleanup for the pinned renderer. |
| Add | src/gfx-stage.js | Eight palettes, plate grading, lighting pools, weather and depth. |
| Add | src/gfx-strokes.js | Braided paths, tapered arcs, sparks and fixed-size ground decal ring. |
| Modify | src/remaster.js | Pass motion and shader preferences to the presentation layer. |
| Modify | src/stage1.js | Suppress the camera bloom path for Remaster. Preserve Classic. |
| Modify | src/threats.js | Enemy-anchored timing, guard, armor, counter and opening shapes. |
| Modify | src/weave-view.js | Connect the stage, impact and weave layers to existing combat and cutscene state. |
| Modify | tests/fixtures/stage8-bytes.json | Update the source delta from the existing audit partitions. No cap changed. |
| Add | tests/remaster-gfx.test.mjs | 24 graphics, lifecycle, accessibility and budget tests. |

## Verification

Node v24.24.0. The existing protection test compares tracked tests against HEAD, so full runs used a committed snapshot including the updated byte pin. No existing test or helper implementation was changed.

| Run | Total | Passed | Failed | Skipped |
|---|---:|---:|---:|---:|
| Original source ZIP | 1,883 | 1,784 | 96 | 3 |
| Pass 1 | 1,931 | 1,832 | 96 | 3 |
| Pass 2 · node --test tests/*.test.mjs | 1,955 | 1,856 | 96 | 3 |
| Focused Classic evidence, simulations and Remaster tests | 101 | 101 | 0 | 0 |
| New graphics file alone | 24 | 24 | 0 | 0 |

The complete suite exits 1. The failed-test name multisets match Pass 1 and the original ZIP. All previously passing checks still pass. Of the 96 inherited failures, 94 depend on omitted media, art, reference material or their audits. Two phone layout tests require a missing Chromium executable at /usr/lib/chromium/chromium. The three baseline skips remain. No cancellation.

- The 18 Classic records and aggregate results match both previous trees, including simulation timing. Regenerate with `RWB_BASE_GIT_COMMIT=90b11f2 node tests/helpers/run-full-stage-simulations.mjs`. The eight seeded Remaster stage tests clear with finite graphics coordinates, including the Stage 8 final clash.
- Focused command · `node --test tests/full-stage-evidence.test.mjs tests/full-stage-simulation.test.mjs tests/remaster*.test.mjs`.
- The bundled Phaser 4.2.1 Graphics and Shader classes were smoke-tested in a Node VM with stub display and renderer services. Inspected isolated vector primitives from the Phaser Canvas command path. Independently compiled and linked the fragment code against the bundled default vertex source on Mesa OpenGL ES 3.2 llvmpipe. All four modes drew nonzero pixels on a 192-square surface, with transparent borders and valid premultiplied color. The shader warps its own filaments. It never samples the scene or creates a camera target.
- Both package formats were checked against independent extractions of the supplied archive plus the delivered Pass 1 overlay. The installed contents match each other and the tracked Pass 2 tree. Reverse application restores Pass 1. src/input.js, src/hud.js, index.html, main.js and lib/phaser.min.js remain byte-identical to Pass 1.

## Performance and release gates

- Source accounting gives **+30,108 bytes** over Pass 1. With all omitted assets held constant, the repository’s historical non-video pre-fight inventory projects **20,879,848 bytes**, leaving 120,152 below Stage 8’s 21,000,000 ceiling and 4,120,152 below the 25,000,000 general ceiling. The inventory baseline is 20,675,453 and total delta is 204,395. This projection excludes streamed video. It does not measure network transfer on a cold visit. The full audit stops at missing assets/ui and the Stage 8 memory tool stops at missing assets/stage8/chars/s8allies.webp.
- No new combat textures, camera filters, render targets, normal maps or external assets. The new HUD has two bounded text canvases, 468 × 43 and 148 × 28 at resolution one, about 95 KiB of base RGBA if both are present. A 512 KiB guard suppresses optional labels near 120 MiB. The original upload adapter still targets 94 MiB for large static uploads. The existing small vignette sprite remains. Remaster ignores the full-screen bloom switch.
- At most one 192 × 192 logical shader quad, 42 atmospheric strokes, 12 persistent decals, 4 echoes, 3 rim images and 7 contact cores. The shader program is shared. A scene releases its own quad buffer and vertex array at teardown. The local shader uses no texture sampler. The sprite glow and path renderer remain available on unsupported hardware or after shader failure.
- Every 120 valid active samples, six or more frames above 16.7 ms trip the repository’s conservative p95 threshold. The controller sheds shader, particle and silhouette work by tier, then requires four clean windows per recovery step. Existing quality and memory pressure can force a lower tier immediately. Gameplay, guard information, threat footprints and clock rates remain independent of these decisions.
- Historical sizing checks are estimates only. Replaying the static upload scaling against archived WebKit peak lists for Stages 4, 5 and 6, retaining non-image overhead and adding the full 512 KiB reserve, gives 90.20, 77.02 and 66.64 MiB respectively. These use docs/stage5/texture-dump.json and docs/stage6/texture-hardening-final.json, without additional pressure scaling. Existing source projections in docs/stage7/texture-estimate.json and docs/stage8/texture-estimate.json plus that reserve give 103.35 and 96.36 MiB. All 58 Stage 8 ART_STATUS dimensions match its historical estimate, which includes another nine reused keys. For Stages 1 to 3 the Pass 1 manifest lists character-only estimates. These methods cover different allocations and cannot certify total GL residency.
- **Physical iPhone Safari remains unverified.** On the media-complete branch, check all eight stages, the largest encounters, stage transitions, restart and background/resume. Record a clean run using the existing performance report for fight p95 ≤ 16.7 ms. Separately use tools/remaster/phone-check.mjs and Web Inspector for estimated GL peak below 120 MiB and cold requests. Verify the stage-specific byte gates, touch and subtitle clearance, face concealment, stream handoffs and the final clash with shaders enabled and disabled. The source archive cannot establish those device or visual results.
