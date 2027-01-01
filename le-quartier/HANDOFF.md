# Le Quartier — handoff prompt

Continue Le Quartier in [berenif/odilon](https://github.com/berenif/odilon/tree/main/le-quartier). Fetch main first and preserve unrelated changes. Work in `le-quartier/` and publish its generated site to `docs/le-quartier/`. Keep the links from the Paris and New York settings. Do not publish to CityCenter. The [live scene](https://berenif.github.io/odilon/le-quartier/) opens in Paris time.

Read the original brief, the source README, docs/build.md, docs/test.md, docs/credits.md and the phase reviews. Aim for photographic realism at an upstairs window. Use the fifth reviewed Paris street image and cyclist crop for comparison only. Reattach them if unavailable. The comparison trace approximates the original. Model everything in Blender 4.3.2. Preserve 1 m units, the fixed 35.26° downward orthographic view, 45° street grid, bakery threshold at (576,439) and terrace at (602,150) in 1280×720. Preserve the recessed fourth floor and 16 distinct homes.

## Resume

From the repository root, with Node 22.12 or newer, run

```bash
cd le-quartier
npm test
STUDY=1 node scripts/build.mjs
node tests/pages.mjs .. dist/files.json
node scripts/serve.mjs dist/site
```

The build reuses processed lighting from Pages and produces dist/site and dist/Le-Quartier.html without Blender. This snapshot includes 35 of 40 native detail tiles. Finish tiles 24, 31, 32, 33 and 39 and verify the higher-sample retail replacements. Use the full build without STUDY when complete. Do not overwrite newer assets with older local renders.

1. Recheck the character models, van boarding, coat hem, wrist transitions and handoffs at 3×. See review/04-street/character-recheck.md. The café trial in studies/espresso is deliberately inactive due to intersections. Repair the transfer and test the grip throughout. Recheck Jules's rainy bakery exchange. Run bash scripts/check_cast.sh.
2. Follow docs/build.md to regenerate the editable scene and EXR. The saved integrated studies predate the current cast. Rebuild and reopen the daytime and rainy takes with scripts/take.sh. Verify the camera, poses and geometry before rendering. Keep large generated outputs out of ordinary Git blobs.
3. Run the independent integrated reviews in order for framing, 3× architectural detail, accessibility and traffic, daily activity and occlusion, then corrected weather and screen sizes. Supply renders and original references. Record locations and recheck fixes. Earlier independent feature studies do not count as final reviews.
4. Repeat scripts/safety.sh and the Playwright controls, occlusion, offline and performance tests in docs/test.md. Earlier week and Paris DST reports show zero incidents. Record hardware separately from software rendering. No physical mobile or desktop FPS target has been verified.
5. Produce both web editions, editable Blender files, lighting master, manifests, scripts, tests and review archive. Verify file hashes, offline startup, both Pages links and deployment. Disclose all remaining issues. Keep changes scoped to Le Quartier.
