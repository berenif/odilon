# Independent review of the street characters

**Role.** Senior character artist and biomechanics reviewer, separate from the people, animation and rendering work. I did not edit the implementation or render new pictures.

**Brief.** Compare the close-up of the cyclist and shopper and the supplied fifth street view with the new Blender cast. Check whether anatomy, clothing and contact hold up in the modeled geometry and at the size seen from the window. Trace actual vehicle transfers and parcel handling. Record the measurements, identify visible defects and retest the delivery approach.

**Verdict.** The two principal silhouettes work well. Thomas’s navy jacket, tan trousers, olive pack, bent elbows and forward gaze read immediately. Yvette’s light hair, tied camel coat, dark loafers and orange bag remain distinct in the opposite direction. The revised van approach and curb step passed the extended check below. The priorities for the next cast review are the worker’s hand contact with the shutter and carton, then the driver’s jacket. At studio scale the repeated clothing folds, smooth skin and sculpted hair still give some figures a stylized appearance.

## What I inspected

I examined the PNGs under `studio/` and opened the corresponding scenes in Blender 4.3.2 with automatic scripts disabled. The table uses SHA-256 prefixes to distinguish similar studies.

| Study | PNG | Blender | Pose JSON |
| --- | --- | --- | --- |
| [Pair](studio/pair-v4.png) | `176fd326f037` | `f53fa4d6e28a` | `9bc1d1bb9180` |
| [Thomas](studio/ride-v5.png) | `0c894c17a645` | `49f48b045e39` | `5aa6510b0216` |
| [Marie](studio/marie-v5.png) | `6e52b41fd60b` | `181437c0de73` | `529c16456d13` |
| [Walkers](studio/stride-v3.png) | `057ed31a0309` | `69b3086a9f58` | `e17188765081` |
| [Yvette](studio/yvette-v4.png) | `305303485dbc` | `19325831dc9d` | `156953068b8d` |
| [Marcel](studio/marcel-v3.png) | `73b11987d931` | `05a4b6f90618` | `50eda8211819` |
| [Van](studio/cargo-v6.png) | `145f16370fc6` | `7dd482f38d14` | `5b792f3218b0` |
| [Driver](studio/boarding-v6.png) | `fd5f91d68eb0` | `bbd506720417` | `c5617f070ee2` |
| [Shop transfers](studio/handover-v6.png) | `3ccc2a7f7d79` | `090c924f8284` | `688a1e32f4d1` |

Across 71 posed meshes I compared 1,804,418 evaluated vertex positions with the results of applying the pose matrices to the original vertices and weights. The largest difference was 0.0024 mm. In `build/Population.blend` (`51ec64b7fcec`), all 63 rig definitions matched `assets/actors.json` (`07b5a2233e1e`). I decompressed `actors.gz` (`1aea0676f3ac`, 22,631,727 bytes) and checked its internal digest. For each high-detail triangle I compared its ordered corners, with position rounded to 1/4096 m, two joint indices and a weight rounded to 1/255. I sorted the four cars’ triangles for the comparison because export groups their glazing separately. All 2,122,837 triangles matched. The largest rounding difference among 1,174,570 source vertices was 0.211 mm.

Some images show earlier meshes. Thomas has 38,940 vertices in the pair, compared with 44,406 in the riding sheet and export. The latter shows the new shoulder and knee treatment. The export adds shoe wear to Nino, Iris and Léa after their walking sheet. The grouped [mobility study](studio/mobility.png) crops the stroller handle. Its 4,175-vertex dog looks toy-like. The [spaniel study](studio/epagneul-b.png) shows improved anatomy, ears and muzzle, with 20,531 vertices. The export has 22,259. Neither is an exact image of the exported dog. The carriage wheels and crossed supports read well. The scooter’s helmet, grips and footboard are clearest in Marcel’s study.

## What reads at the window

For seed 173618 at 12:42:00 in Paris on 17 June 2026, I projected the high-detail vertices in the simulation’s actual street poses through the fixed camera. At 1280 × 720 and 3×, Thomas and his bicycle span about 105 × 145 pixels and Yvette 50 × 122. At reset these heights are about 48 and 41 pixels. The foreground poses and clothing colours carry most of the comparison. The close-up reference shows larger figures than the browser at that display size. The following judgments concern geometry and the studio studies. Current browser lighting, transparency, reduced meshes and temporal antialiasing require their own inspection.

- **Cyclists.** The lower-right view of Thomas is the closest comparison. The shoulder transitions more naturally into the upper arm. Fabric now gathers inside the elbow and behind the raised knee. The folds repeat in near-horizontal bands on both riders, especially below the upper arm. The two packs and trainers still have nearly identical outlines. Break up one strap layout and vary the creases if both riders regularly share a shot.
- **Walking.** In the third pose across the top of Yvette’s sheet, the calf now emerges through the back vent without breaking the adjacent cloth. The handle follows the right hand. The belt, cuffs and stitching withstand enlargement. The hem lifts a little stiffly at the forward knee. Nino has a small skin-coloured patch on the back of his head around (938–950, 419–435) in the walking sheet. Six visible skin triangle centres in that area lay up to 3.2 mm in front of the hair along the viewing direction. Fill the base hair layer under the strands.
- **Parked driver.** In the bottom right of the driver sheet, two dark trouser patches interrupt the light coat around (1453, 1174) and (1484, 1167). At +1.449 s, 13 exposed coat triangle centres in that area had trousers in front of them, by up to 14 mm along the studio view. Ease the front panels over the upper thighs. The larger apparent gap below the shoes comes from omitting the raised sidewalk in the studio.

## Motion and contact

**Route evidence.** I read all nine JSON reports in this phase. The centre-path check in `approaches.json` reports zero obstacle and stock shortfalls over 344 paths and 1,044,906 samples. Its horizontal circles exclude moving limbs and do not test shoe height. The 11 runs in `wheels.json` cover 250,404 samples, with maximum integration error below 1.4 mm and zero recorded spin error. I used those results as context for the direct checks below.

**Walkers and riders.** Sampling 96 points on a level stride for each of the 35 people, I found the lowest point of each of the 70 shoes between 0.38 and 0.58 mm above grade. On the flat part of stance, comparing phases 10/96 and 35/96 for the left foot and 58/96 and 83/96 for the right gave less than 0.01 mm of planar drift. I tested Yvette’s lower panels, turned edges and stitching against both lower legs, shoes and bag using Blender triangle intersection tests. There were zero intersections in 288 ordinary and 96 slow poses and in the 1,249-frame crossing replay at 48 Hz. These are discrete tests. The published ground check records 1.14 and 1.12 mm minimum clearances over hard surfaces, with separate contacts against loose leaves.

At 24 crank angles per cyclist, both hands met the bars and both shoes met their respective pedals. Intersecting the projected tread and sole footprints in pedal coordinates gave 0.52–0.71 mm of overlap, consistent with light compression. Shoes and trousers avoided the crank, chain and tyres. The jacket and trousers still meet the saddle and portions of the seat tube. I see no exposed slit at the saddle in the rear views. All three riders’ grip vertices entered the rubber by less than 0.68 mm. Sampling between vertices on a 24-division triangular grid found local folds in the web between finger and thumb up to 2.74 mm on Thomas, 3.13 mm on Marie and 3.79 mm on Marcel. These project to less than one pixel at the stated 3× size.

**Cars.** I reproduced `cabins.json` and `footfalls.json` byte for byte. The six vehicle transfers contained 2,202 joint samples. Each had one active operator. The spare driver mesh inside the seat had a bounding diagonal below 0.29 mm. I reran the hard-shell test with a 2 mm edge cutoff across 480 poses of the van, estate and compact. There were zero intersections with the selected roof, wing and door surfaces. This excludes deformable seats and minor interior controls. The wheel-well liners now clear the road. The compact and estate drivers’ soles cleared the modeled paving by at least 0.74 mm.

**Van approach.** Times below are seconds after the start of the exit and seconds before the end of the return, following `tests/cabins.mjs`. I projected unique packed outsole vertices onto the actual paving with downward Embree rays. The first path put the right foot 21.19 mm into the tree grate at exit +1.917 s and the left foot 10.40 mm into it on return at 1.583 s. The revised path in `scene.json` (`6cbba61873e8`) cleared the grate in both directions. Minimum clearance was 0.86 mm through the first 3.9 s.

Extending the check to five seconds each way exposed another issue where the route steps down behind the van. With `gait.js` at `7b6d197b1562` and `support.js` at `7dcc36fa590a`, there were 1,232 poses at 96 Hz and 1,403,248 ray tests against 136,905 low triangles around the bay. I excluded loose litter outside the grates, following `tests/ground.py`. No ray missed.

| Movement | Foot | Affected samples below −0.18 mm | Worst time | Ground overlap | Location in metres |
| --- | --- | ---: | ---: | ---: | --- |
| Exit | Left | 1 | 4.500 s | 7.52 mm | −5.542, 14.509 |
| Return | Right | 7 | 4.208 s | 46.07 mm | −5.522, 14.473 |
| Return | Left | 10 | 4.625 s | 44.24 mm | −5.434, 14.690 |

At exit +4.490 s the right shin joint moved 66.97 mm in one frame, exceeding the cabin check’s 54 mm threshold when extended to this turn. The largest overlap could project to 3.2 vertical pixels at the stated zoom.

**Curb recheck passed.** The revised `gait.js` (`af98dfd4265c`) and `support.js` (`69348f462232`) account for both sides of each sole and ease the descent. I regenerated all 1,232 poses and repeated the same 1,403,248 ray tests against the same geometry. The minimum clearances on exit were 0.97 mm left and 0.86 mm right. On return they were 1.09 mm left and 0.88 mm right. The maximum movement of any joint in one frame fell to 47.19 mm exiting and 43.26 mm returning. After +0.65 s, at least one foot was within 25 mm of the surface at every sample.

**Delivery.** In the van study the opening shutter, sliding tray and worker’s weight shift make the action legible. The bakery transfer at the top left of the handover sheet omits the counter that supports the carton. The other three exchanges show two pairs of hands converging on opposite ends. The carton’s route improved from 159,288 ray hits in `parcel-before.json` to zero in `parcel-clearance.json` across 7,163 poses. The 14,325 samples in `deliveries.json` check grip targets. I also tested the visible fingers.

On the v6 motion (`acting.js` at `31199450149b`, `cargo.js` at `8ab8398d56b7`), I tested both hands against the 12 shutter sections and tray on the bakery load at 24 Hz. The left hand crossed the shutter from +0.292 to +0.583 s. The hands crossed the tray from +1.542 to +1.833 s. At +2.777 s, left and right hand surfaces extended 31.0 and 27.0 mm into the carton. At +4.027 s this was 25.0 and 32.8 mm. Packed receiving hands entered by about 20–31 mm across the four shops. Move the initial reach back, approach above the tray and fit the palm to the side wall. These findings predate the revised hand targets and need retesting against the corrected cast.

## Reproduction

From the project root, after building the cast and the Blender receiver geometry, these commands regenerate the production probes without rendering. They keep the review evidence intact.

```bash
source ./env.sh
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
out=work/people-recheck
mkdir -p "$out"
node tests/cabins.mjs --packets="$out/cabins-frames.json" --out="$out/cabins.json"
python tests/bodywork.py "$out/cabins-frames.json" --minimum .002 --out "$out/bodywork.json"
node tests/footfalls.mjs --fps=48 --packets="$out/soles.json" --out="$out/footfalls.json"
python tests/ground.py --packets "$out/soles.json" --out "$out/ground.json"
node tests/delivery.mjs --fps=48 --packets="$out/parcel.json" --out="$out/deliveries.json"
python tests/parcel_clearance.py "$out/parcel.json" --out "$out/parcel-clearance.json"
```

For the extended step test, duplicate the cabin fixture in a scratch directory. Keep only the van, retain every frame instead of every fourth and replace the upper bound 2.404 with 5.000 seconds. Use `body.pose` for the packed foot matrices. Follow the outsole selection and 0.681 m grate half-width in `tests/ground.py`. The expanded cabin fixture writes the pose packet before checking the joint-step threshold. For the carton check, transform posed hand vertices into box coordinates with the inverse of `box.matrix`. For each point, take its smallest signed inward distance to the six kraft faces at x ±0.1845 m, y ±0.254 m and z −0.240 and +0.008 m. The greatest positive value gives the deepest sampled vertex. Compare separately with the moving shutter and tray triangles. This detects surface overlap even when grip targets coincide.

The local working probes and logs are under `work/character-review/`. This is a sampled character review. It does not certify continuous collisions, the seven-day replay, browser frame rate or final image quality.

## Independent recheck of the v7 cast

I reopened `Population.blend` (`2b112b4b99d7`, identical to `Fitting5.blend`). Across 17 selected high-detail meshes, all 880,066 triangles matched the packed positions and weights in `actors.gz` (`7e1c3c575b39`) after quantization. Rounding stayed below 0.211 mm. Thomas, his bicycle and Yvette retain the reference silhouettes and unchanged mesh data. I checked the [driver](studio/boarding-v7.png) and [van](studio/cargo-v7.png) images and Blender files. The 609,388 evaluated positions in those studies agreed with the pose matrices within 0.0024 mm.

**Hair and clothes.** Nino’s exposed patch is covered. At 35.26° over 24 azimuths, none of 40 rear scalp triangle centres were visible on either source or quantized geometry, down from four. The driver’s hem is continuous in the bottom right and the raised pavement now meets his shoes. Blender triangle checks found no trouser intersections with the jacket panels or edging in 430 walking, sitting and car poses across four characters.

**Remaining issue.** At +0.417 s during Paul’s compact exit, a trouser edge stretches to 5.28 times its initial length where the thigh switches to the jacket weights. Just three of 80 affected triangle centres were visible through the car at that instant. At +0.750 s, an edge on a visible triangle projected to 14 pixels at 3× on 1280 × 720. Check the moving silhouette and graduate those weights over more rings if the thigh visibly pulls.

**Handling.** Both hands cleared the moving shutter and tray in 101 bakery poses at 24 Hz and four studio poses. At +2.777 and +4.027 s the nearest left and right hand vertices lay about 0.174 and 0.112 mm outside the carton. All 1,880 packed hand samples across four businesses cleared the kraft walls. I also checked the handover pose JSON. The new handover and stride pictures were pending.

**Powered shutter.** At 240 Hz the nearest sampled left-hand vertex remained 6.36 mm from the lower trim of `Roll.03` at +0.383 s. The closest point in the van’s rest frame was (−0.977, 0.19304, 1.0185) m. A 220 × 6 mm sensor face centred at (−0.978, 0.123, 1.0225) m would detect the hand at +0.266 s with a 48 mm range and retain 5.48 mm clearance. This is a placement test on the existing motion. The proposed sensor is absent from the reviewed cast.

To reproduce the production checks after the preceding commands, run

```bash
node tests/fittings.mjs "$out/fits.json"
python tests/tailoring.py --frames "$out/cabins-frames.json" --controls "$out/fits.json" --out "$out/tailoring.json"
python tests/palms.py "$out/parcel.json" --out "$out/hands.json"
```

## Supplemental appearance study

I compared the supplied street and close-up with three portrait revisions, the v7 studio sheets and eight compact WebGL frames. This study precedes the release review. The street captures use the older v5 cast at 960 × 540. The subsequent lens and ear changes and the next packed cast remain unreviewed.

**At the window.** In the crossing at 1.96×, Thomas’s white shoes, olive pack, navy sleeves and tan trousers read distinctly. At 12:42:01.625 the rims break into bright dots. Keep a continuous dark tyre contour and subdue thin spoke highlights. Yvette’s bag shows clearly on approach but almost disappears behind her coat mid-crossing. Check the right arm swing with the handle in hand. At 2.93× in the queue, Blanche and Léon have similar speckled grey crowns. Give them different hair volumes. Jun’s bread bag and the change of light through the doors read well.

**[Portrait](studio/portraits-v7.png).** The v7 beard loses the v6 streak beneath Thomas’s eye. Yvette’s red scarf covers the gaps visible in v5. A dark patch of skin near (326, 488) still needs a softer transition into the short beard. The sharp ribbon edges in both haircuts are clearest in this portrait, which shows roughly 23 times as many pixels per metre as 3× at 1280 × 720.

**[Walkers](studio/stride-v7.png) and [handover](studio/handover-v7.png).** Nino’s crown now reads as continuous. In both the florist and grocer panels the receiving hands support the carton convincingly. The bakery pose would be clearer with the counter in frame. Above Manuel’s ear, 34 of 437 rays through pixels x 518–540 and y 670–688 hit skin before hair. The maximum separation was 3.91 mm along the studio view at (531, 681). Fill the hair base locally.

## Supplemental v8 character and costume check

I opened `build/Fitting8.blend` read-only in Blender 4.3.2. All 39 named human meshes had armature modifiers and head, hip, hand and foot groups. Thomas has 59,368 vertices, Yvette 48,099 and the bicycle 10,337. Passing cars have simpler seated upper bodies. This inventory covers the whole cast. The visual check focused on the [pair](studio/pair-v8.png), [portrait](studio/portraits-v8.png), [riding](studio/ride-v8.png) and [walking](studio/yvette-v8.png) studies. The driver and delivery studies await separate review.

The beard now follows the jaw, the glasses show the eyes and the two customers outside the bakery have distinct silhouettes. Thomas’s navy jacket, bent elbows and pack read well even at 960 × 540. The [crossing detail](street/crosswalk-v8.png) catches his left foot leaving the pedal while braking at 0.48 m/s. At the full stop a small shadow under the planted toe would help it meet the road.

**Main remaining issue.** In the 3840 × 2160 views at 3×, Yvette’s lower panels swing into a stiff angular flare. At 12:42:01.792 they span 191 pixels and partly conceal the orange bag. At 12:42:02.231 they span 77 pixels. Ease the flare while preserving calf clearance. For comparison with the supplied close-up, the projected pose at 12:42:01.325 separates the shoe centres by 72 pixels and leaves 64 pixels of bag beyond the lower panels. I measured the horizontal span of the packed coat vertices below 0.69 m in the rest pose, after applying each frame’s joint matrices. Times are local to Paris on 17 June 2026.

## Supplemental v8 shop gestures and driver review

I reviewed the three posed Blender studies independently as a character artist. In Blender 4.3.2 I compared evaluated meshes with their pose matrices, then tested triangles for intersections and measured hand vertices against prop surfaces. Maximum position difference was 0.0024 mm. These checks cover the sampled poses only.

**[Orders](studio/orders-v8.png), ranked by impact.** Times precede collection in the studio sequence.

1. At 3.63 seconds before collection Lou’s forearm disappears into her chest. The right lower sleeve intersects the torso in 148 triangle pairs. From the studio camera only 3 of 466 sleeve triangle centres are visible. Bring the elbow down and forward, turn the wrist and keep the cup near her lips. The nearest facial vertex clears it by 3.6 mm.
2. At 3.769 seconds both hands pierce the bouquet wrapper and intersect each other in 144 triangle pairs. Stagger the grips, letting Nora take the ribbon and the florist support the stems.
3. At 4.37 seconds the baker’s fingertips pass through the bag. Moving the left hand 49 mm back toward the baker brings it to the outer kraft surface. Show the glass case in the next study to explain the height.
4. At 3.92 seconds Inès and Manuel keep their hands apart. Their fingers cut through the thin basket handles. Curl them around the handles for a stronger grip in close views.

**Isolated correction trial.** Holding the cup fixed, I moved Lou’s right grip 28 mm outwards, set wrist yaw, pitch and roll to (1.32, −3.07, −0.08) radians and the elbow pole to (−0.20, −1, −1) in body space. The sleeve cleared the torso. Her hand cleared the cup by 0.175 mm. This single pose test leaves the transition and opposite hand unverified.

**[Handover](studio/handover-v8.png) and [boarding](studio/boarding-v8.png).** All 14 active hands clear the carton by 0.11–0.45 mm without intersections. Manuel’s hair now covers all 437 prior scalp samples. Paul’s lower jacket clears the trousers in all four poses. The glasses, duck under the roof and separate foot placements read convincingly. These samples miss the instant of unlatching.

**Street images only.** In the early 960 × 540 compact queue at 2.93×, Jun’s bag is legible as he exits at 12:42:05.292. His raised arm merges with the transom earlier. Recheck through the revised doors. The wet crossing preserves clean silhouettes and reflections. A 1.70 m vertical projects to 39 pixels at 1280 × 720, smaller than the roughly 50–60 pixel adults by the reference bakery. Preserve the measured proportions and prioritize clear hand gestures over finer facial detail at this distance.
