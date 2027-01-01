# Independent character review · Riding and walking

**Role** — Character art and biomechanics reviewer, independent of production. I examined the supplied fifth street view and the close-up of the cyclist and shopper. I made no model, animation or renderer changes.

**Review prompt** — Evaluate the posed Blender characters against the reference at street size and in detail. Inspect the cyclist’s grip, pedals, saddle and clothing, then the shopper’s heel strike, stride, coat, bag and hand. Check the same motions numerically between the rendered samples. Identify the corrections that will matter in the moving street view.

This review covers the first posed studies, before integration. The studio backgrounds and lights isolate the subjects. They do not establish lighting, shadows or occlusion on the street.

## Evidence

I opened the armatures in Blender 4.3.2 and evaluated all 19 posed meshes across the three files. For every vertex I compared its evaluated world position with the result of applying the JSON transforms and original Blender weights. Maximum disagreement was about 0.001 mm. I also checked surface intersections with Blender’s bounding volume trees. Surface contacts alone can represent a deliberate seam.

| Study | PNG | Blender | Pose packet |
| --- | --- | --- | --- |
| `pair-v1` | `efcd0307b965` | `6840902f4a5b` | `3b70943f4907` |
| `ride-v1` | `31bcc5f3a3a3` | `e69084fd5cb8` | `c83eeeb7ea66` |
| `yvette-v1` | `5d0a84452e38` | `fb2f8fe78205` | `b86a845df6a0` |

Identifiers are SHA-256 prefixes. I sampled the production solvers at 96 intervals per cycle for three level strides and three crank turns. Inputs were seed 4231, no turn, 1.112 m/s walking and 3.719 m/s cycling. Additional tests used one slow stride at 0.552 m/s and one nearly stationary set at 0.006 m/s. I used the high-detail vertices in `actors.gz` (`37d4165bafe6`) with `actors.json` (`f286fc8867d6`). The first measurements used `gait.js` (`f8d1723a95a8`) and `rides.js` (`08fd099359df`).

## Appearance at the window

The pair study has the correct opposing directions. At approximately 3× on a 1280 × 720 display, Thomas and his bicycle occupy about 144 px vertically and Yvette about 123 px. Brown hair, navy jacket, tan trousers, pale trainers and olive backpack read clearly. Yvette’s ivory bob, shoulder cape, rear belt and orange leather shopper carry the silhouette. Her hem opens over the leading knee. The upright neck and distinct elbow bends keep the cyclist’s gaze ahead. The hands, shoes and fabrics look sculpted at high magnification. Correcting movement and contact will carry farther than adding facial detail.

## Thomas · City bicycle

- **Hands and legs.** The curled fingers contact both rubber grips in all four quarter-turn views. The two palm targets stay on the grips to within 0.01 mm through three turns. Elbow flexion varies from 46° to 54° and knee flexion from 36° to 109°. Neither lower leg stretches. Marie’s corresponding knee range is 30°–107°.
- **Left sleeve.** The lower left view in the cycling sheet shows a light patch above the cuff. It is also visible around x 986, y 438 in the pair. The forearm breaks through the left sleeve at all four crank angles. The opposite wrist clears. Weight the hidden upper wrist to the forearm and keep it inside the cuff.
- **Shoes and chain.** The forefeet track the pedals, with about 3.2–3.5 mm of clearance above the tread in the sampled meshes. The more visible problem is the inner shoe intersecting the crank when the pedal is low. A lateral clearance test needed up to 29–30 mm per foot. The right cuff also intersects the chain near 270°. Move the pedal and foot outward together, check the trouser cuff and repeat at the bottom of both strokes.
- **Saddle.** A dark slit cuts into the tan seat beneath the jacket in both rear views. A vertical section at x 0.243 m and y 0.001 m in bicycle coordinates places the saddle top about 66 mm above the lowest trouser panel at all four angles. This measures overlapping geometry. The hidden inner thighs account for part of it. Shape the underside of the riding trousers around the saddle and retain the current hip height.
- **Stopped riders.** The bracing left toe sinks about 14 mm below the plane on both bicycles and 16 mm on Marcel’s scooter. Offset the target for the shoe pitch and vehicle lean.

## Yvette · Crossing

- **Heel strike, highest priority.** A 1.103 m stride has a discontinuity just before heel strike. The sole descends 20.7 mm below grade during late swing and the hip rises 30.9 mm in a single 1/96-cycle interval at the phase boundary. This occurs between the eight rendered poses. The foot still rotates around its forefoot as the toe comes up, then changes to its heel at phase zero. Blend the pivot back to the heel before the leg reaches full extension.
- **Planted shoe.** Over phases 0.104–0.365 the flat shoe drifts 11.8 mm across the pavement at normal speed and 60.9 mm overall in the slower trial. Apply the same toe-out angle to the planted point and the shoe. At lower speeds preserve the distance travelled during support. The free foot reaches about 82 mm above grade.
- **Coat, hand and bag.** The direction of the rear vent and trailing belt ends changes naturally with stride. The loaded hand travels about 152 mm fore and aft relative to the body, compared with about 288 mm at the free hand. The grip remains attached. The leather pouch cuts into the right coat panel in seven of the eight poses. A separate translation test needed up to 47 mm of outward space at phases 0.625 and 0.750. Allow more room at the right elbow while keeping the grip attached. Check the left fingertips where they enter the skirt.
- **Close-up fit.** In the top right of the walking sheet, the knee pushes a stiff bulge into the front panel. A horizontal ridge crosses each stocking above the loafer. The shoe opening has a pale, irregular rim. Soften the panel bend, carry a single stocking surface down to the heel and darken the shoe facing. The current sheet clips some heads and the lower row’s shoes. The two upper right bags overlap in projection. Back out the studio camera and space the columns farther apart for the next comparison.

## Independent recheck of the revised motion

I repeated the same trials with `gait.js` (`e5b9db44d333`) and `rides.js` (`e62d3a21af98`) against the original high-detail assets. These are numerical results. The three historical PNGs above still show the first pass.

| Test | First pass | Recheck |
| --- | ---: | ---: |
| Yvette, lowest shoe vertex over 288 walking samples | −20.7 mm | +0.5 mm |
| Largest hip displacement in one 1/96-stride interval | 30.9 mm | 4.0 mm |
| Flat support drift, normal speed | 11.8 mm | <0.01 mm |
| Flat support drift, slower trial | 60.9 mm | <0.01 mm |
| Bracing toe, Thomas / Marie / Marcel | −14.0 / −13.9 / −15.7 mm | −0.03 / +0.12 / +0.24 mm |
| Largest gap or overlap between the low sole and the pedal plane, moving cyclists | 2.7 mm | 0.82 mm |

The pedal plane is a height comparison in pedal coordinates. The earlier surface test also accounts for the tread shape. Palm targets still coincide with the grips. Over 48 evenly spaced poses in three strides, both hands clear the skirt and Yvette’s fingers retain the handle. The pouch clears in 45 poses. Three residual touches need 1–2 mm of lateral clearance on this mesh. The largest motion defects have cleared. Sleeve, saddle, cuff, chain and stocking geometry still need a new rendered study after the model changes.

## Repeat the views

Run from the project directory with the Blender population library and processed actor assets available. Change the label to preserve previous shots.

```sh
LABEL=character-review THREADS=2 SPP=7 bash scripts/studies.sh pair ride yvette
```

These studies use the current runtime solvers. Check the fixed-camera street view after correction, including the moment the cyclist stops and the transition between the last swing sample and the next heel strike. The integrated browser animation and final lighting remain outside this study.

## Second independent posed review · v2

**Brief** — Compare the replacement Blender and WebGL actors to the supplied close-up and the first street preview. Recheck the new weight boundaries, the walking coat and bag, both bicycles and the scooter. Include the movement between riding and standing. I used the same independent reviewer role and kept the test code outside production.

### What reads from the window

The reference’s visual cues survive the change to 3D. Thomas’s navy and olive upper body stands apart from the light trousers. Yvette’s rear cape, pale hair, belted waist and cognac bag remain legible. In the first integrated capture, `first-cross.png` (`1b97b389ac6b`), particularly sharp spokes and stippling along the hair, hems and car trim contrast with softer paving and road paint. The capture records 1280 × 720, 3×, compact quality on SwiftShader with zero close-view tiles. This limits conclusions about the finished browser view.

The crossing capture was taken at 12:42:03.600 Paris time on 17 June 2026. A clear-weather simulation replay puts Thomas at a standstill giving priority to walkers. His left foot belongs on the road in that frame. The first 0.8 seconds after 12:42:00 are better for comparing the riding silhouette. The rider waits from +2.81 s to +60.26 s as successive pedestrians use the crossing. A subtle change in posture or gaze would help the long hold feel natural.

### Asset and pose checks

- I opened `Population.blend` (`5dcb183f974a`) in Blender 4.3.2 and checked 12 people, the bicycle and the scooter. The 329,542 original vertices have normalized weights. The dominant left and right limb groups are on the correct sides. All 601,446 high-detail triangles in the checked meshes matched `actors.gz` (`94d65bc32fc5`) and `actors.json` (`dc3246b57c94`) after applying the export position and two-weight precision. The maximum position rounding was below 0.210 mm. This comparison excludes the reduced meshes.
- I reran the three-cycle motion tests with `gait.js` (`8ca0faceda60`) and `rides.js` (`e62d3a21af98`). I compared transformed vertices with the Blender armature evaluated in the pair, Thomas and Yvette studies. The largest disagreement across those 19 posed meshes was under 0.002 mm.
- Both cyclists maintained hand and foot contact at all 24 sampled crank angles per rider. Neither shoe nor trouser touched the moving crank, chain or tyres in these trials. I projected the lower sole and tread triangles into pedal coordinates and tested the plane separation at every common footprint corner, including triangle edge crossings. The sole overlapped the tread by 0.52–0.71 mm, consistent with light compression. This test did not simulate rubber elasticity.
- The visible forearm patch and dark slit through Thomas’s trousers disappeared. Both rear angles now show the leather saddle clearly. At the same centre section measured in v1, the signed difference ranges from 2 mm of clearance to 31 mm of overlap, down from 66 mm of overlap. Some internal contact with the saddle and frame remains.

### Stop and restart · Rechecked after correction

I used the production `mainRoad` approach and departure curves with the avenue crossing reserved. I tested Thomas, Marie and Marcel in both directions. The original left foot travelled through the pedal or running board as the rider braced. The revised solver (`rides.js` at `59b239bee523`) lifts the foot and moves it laterally before lowering it.

| Mesh contact during the transfer | Earlier solver | Revised solver |
| --- | ---: | ---: |
| Bicycle test samples with contact above the lower 20 mm of the shoe | 51 of 196 | 0 of 196 |
| Scooter test samples with contact above the lower 20 mm of the boot | 42 of 90 | 0 of 90 |

I checked the meshes at 24 Hz, retaining the transition range of 0.06–1.22 m/s and the stationary endpoints. I flagged intersecting shoe triangles with any vertex above 20 mm in the rest pose. This screens for supports reaching the upper. At 96 Hz over 1.5 s before stopping and 1.5 s after release, and in a separate sweep of 48 crank positions and 41 brace speeds per rider, I found no arm or leg overextension. Marie had the smallest leg reach margin at about 27 mm in bind coordinates. Knee flexion reached 120° on the sampled routes and 131° in the unrestricted angle sweep. The bracing shoes reached the road within 0.3 mm at standstill. A small amount of internal thigh overlap with the bicycle top tube or scooter body persists near the seat.

### Remaining corrections in order of visual impact

1. **Open the trench vent.** The calf visibly cuts through the rear hem in Yvette’s second upper and last lower poses. The wrist and stocking transitions look smoother. In 48 samples, her right hand kept contact with the bag and both hands and the bag cleared the coat. The bag also cleared her shoes. For the hem, I passed horizontal rays through the calf vertices, edge midpoints and triangle centres, retaining front and rear coat hits at least 73 mm apart. The calf extended through the back at 14 of 24 phases, by up to 57 mm at phase 0.083 and 371 mm above grade. The front stayed clear. A diagnostic 70 mm increase in rear clearance tapering away by 723 mm in the rest mesh cleared those samples. The actual vent needs its own check.
2. **Curl the thumbs around the grips.** The palm targets agree with the handlebar centres within 0.01 mm. I also measured hand vertices against the supporting planes of each straight polygonal grip at 24 phases. Deepest thumb penetration reached 16.8 mm for Thomas, 16.9 mm for Marie and 15.5 mm for Marcel. This matters mainly under magnification. In an additional sweep of 96 stationary poses per cyclist, Thomas’s right trouser cuff grazed the crank at 240° and 243.75°. A diagnostic 1 mm lateral displacement cleared both contacts. Neither crossing replay reproduced them.
3. **Calibrate each sole.** In nine walkers at 96 samples per stride, the flat support positions at phases 10/96 and 35/96 agreed within 0.01 mm for both feet. Yvette’s soles reached 0.6 mm above the floor and lifted 80 mm. Léa’s shoe sank 5 mm below grade. Inspect the centre back of Paul’s and Émile’s coats during long strides. The most stretched triangle edges over 2 mm at rest reached 2.18× and 2.02× their original length after scale compensation. These ratios measure mesh deformation.

The v2 pair projects to approximately 105 × 145 px for Thomas with the bicycle and 58 × 123 px for Yvette at 1280 × 720 and 3×. The street silhouettes are convincing. The smooth cloth and rigid hair masses still look sculpted at studio scale. Widen the walking sheet slightly to keep the last handbag in frame.

| Study | PNG | Blender | Pose packet |
| --- | --- | --- | --- |
| `pair-v2` | `1a935d0cc19c` | `2d972d387c64` | `03d582d305cc` |
| `ride-v2` | `0a468202db63` | `a1a0bf49db8c` | `4e5ca8af0758` |
| `yvette-v2` | `2480bba6fdbb` | `07b12ba1900b` | `66f1f6b9bf34` |
| `marie-v2` | `e58aa5181dc4` | `e2cca9012f6c` | `d512cbb5c891` |
| `marcel-v2` | Pending | `cf75aaba33df` | `1dd2fcfe09f3` |

Marie’s eight posed meshes and Marcel’s four agreed with the pose packets within 0.002 mm. Marie’s rear views show a supported rider, with intact cuffs and trouser legs. Extend the lower framing slightly to show the full tyres. Marcel’s lowest boot vertex reached 0.2 mm above grade in the stopped pose. The scooter and group walking findings come from mesh tests. Their v2 Cycles sheets were pending at this checkpoint. The next cast revision, the lower-detail web meshes and moving street footage still need a separate review.

## Third independent posed review · v3

**Brief** — Recheck the v2 corrections in the Blender source and production poses. Review the cyclist and trench-coat shopper against the close reference, including their appearance in the earlier compact street view. Treat each later render as separate evidence.

I examined `Fitting3.blend` (`8b5e48075d2b`) in Blender 4.3.2. All 35 human rigs and both two-wheelers matched the export index (`05c2cc7be8b9`). I evaluated the same seed and speeds as before, using `gait.js` (`42bf4b82b4db`), `rides.js` (`62cd259bc8fc`) and `skeleton.js` (`c3f7af0cf7c6`).

### Walking and stopping

- I drove each of the 35 people through 96 positions in one level stride. Every shoe reached within 0.38–0.58 mm above grade. Léa’s lowest toe now clears the floor by 0.51 mm. The two flat-phase samples per foot agreed within 0.01 mm for all 70 shoes. This test includes a walking pose for each rider. It excludes slopes, turning and stair contact.
- At 96 stationary crank positions per cyclist, neither trouser cuff touched the chain or crank. Both bicycles supported the shoes with 0.52–0.71 mm of apparent compression in the 24 moving positions per rider. Neither a full approach and release in both directions for each rider nor the 5,904 synthetic low-speed poses showed arm or leg overextension.
- At the stopped position the left shoes met the road within 0.22 mm. Initially the shoe travelled up to 27 mm on a bicycle and 15 mm on the scooter while still within 1 mm of grade at push-off. The revised solver (`41750bcc6c77`) compensates for the actual wheel travel until lift. Across the six approaches and departures at 96 Hz, the lowest rest contact point moved at most 0.148 mm while braking and 0.053 mm during release within the same 1 mm band. Reach remained within the rig limits. Repeating the 286 transfer checks with this solver found zero intersections between a support and the upper part of a shoe.

### Grip and export

The thumb surfaces now oppose the fingers. At 24 sampled phases, the largest finger or palm vertex imprint on the grips was below 0.68 mm. The previous thumb penetration of roughly 16 mm has cleared. To check between vertices, I subdivided the near-grip triangles into 24 intervals per side and measured the samples against the planes of the polygonal rubber grips, both rolling and stationary. The web between thumb and forefinger still folds locally, with maximum sampled imprints of 2.7 mm for Thomas, 3.1 mm for Marie and 3.8 mm for Marcel. Smooth this region before using the hands for an extreme close-up. It is smaller than one pixel on the 1280 × 720 comparison display at 3×.

I compared the 37 source meshes with the finished high-detail export, `actors.gz` (`7a6e091c55a9`) and `actors.json` (`37b004b9bfd7`). The 877,887 original vertices had normalized weights. The packed positions and two-joint weights agreed at all 1,603,338 triangle faces after export rounding, with maximum position error below 0.211 mm. This check excludes the reduced meshes.

### The rear vent and the limits of the first measurement

The split is real. Two turned edges and a pair of sewn returns follow the centre back. The lower opening measures about 32–34 mm across in the first stride. In the new pair view, the calf appears through the opening and the belt and bag retain their shapes. In the walking sheet I can still see the trailing calf cut into the cloth on the left of the vent in the third top pose. The last bag is partly cropped.

My initial 96-phase check reported clear sections. That test sampled leg triangles centred above 327 mm in the unposed mesh, and it required a front and rear hit on the same ray. A raised heel can put the lower calf against the back hem below the front edge. The test excluded those contacts. Comparing the complete shin triangles and the rear panel independently revealed contacts in 49 of 96 poses. The lower calf at 194–314 mm in the unposed mesh protruded up to 66 mm along the forward axis, peaking at phase 0.26. This measures the geometry in the walking direction. The visible area depends on camera angle.

I tested additional rotation of each hanging side of the coat in disposable pose data. The first correction cleared the initial stride. I then repeated the entire test with the production gait solver (`d33bee1051ba`) alone, without adding the correction again. Including the stitching, contact with the lower leg remained in 19 of 288 poses across three strides at 1.112 m/s and 4 of 96 poses at 0.552 m/s. The bag and shoes cleared in all 384. Small breathing and hip variations mean a single stride cannot verify all the poses.

### Crossing replay

I sampled the clear-weather simulation and the actual actor transforms at 24 Hz, from 12:41:54 to 12:42:20 Paris time on 17 June 2026. Seed 173618 produced 625 samples of Yvette and the midday bicycle. On this route the left foot swung over the tactile strips. The right sole stayed about 4–5 mm above the near strip and 3 mm above the far strip during flat support. At push-off it dipped approximately 3 mm into the top of the far strip. I sampled sole vertices against the authored ramp heights, nominal paver planes, paint and circular approximations of the truncated warning studs. Tile bevels, grout and slight variations in paver height limit precision.

The bicycle waited as she crossed. I bounded each joint’s influenced vertices in bind space and projected the transformed boxes using the production camera. The two sets of boxes stayed separated by at least 40 px at 1280 × 720, 3×. This replay cannot establish behind-bicycle occlusion. At +9.67 to +10.00 seconds from 12:42:00, Yvette briefly doubled back 19 cm on the far pavement and turned about 150° in 0.29 s. The 260 mm walking offset exceeded the last 194 mm profile segment.

The corrected crossing (`network.js` at `e7ff0cc27dc9`, `scene.json` at `3566eb3a3749`) follows a single arc. Across the same 625 samples, reverse travel fell from 187 mm to zero. Peak yaw rate fell from 1,120°/s to 100°/s. Minimum planar speed rose from 0.389 m/s to 1.022 m/s. The lowest sampled right sole clearance over the near and far tactile strips was now 0.57 and 3.57 mm respectively. There was still a roughly 3 mm overlap with the nominal paving plane 3.54 s before 12:42:00. On flat pavement, the authored 12 mm route offset leaves the shoes about 12.5 mm above the nominal surface, just under a pixel at this zoom and display size.

### Retest with the revised gait

The next version of the gait (`74e1a2123c4b`) cleared all four level strides. I found one remaining calf contact at 12:41:58.67 on the approach. Repeating the ramp sections at 96 Hz caught a second contact at the opposite knee at 12:42:09.36. Increasing the delay of the trailing panel alone shifted the problem to the leading knee for three consecutive samples. The subsequent change rotated the leading panel forward slightly as the other side trailed.

I regenerated the motion directly from `gait.js` (`0db4602b20fe`), `network.js` (`4ae5c8d994f4`) and `scene.json` (`b3571e3dc5f5`). I used the production pedestrian solver for the level strides and the simulation and ensemble frame functions for the crossing. I applied the resulting transforms directly to the Blender vertices with their original weights. The route still had zero reverse travel and a peak turn rate of 99.99°/s.

Each entry counts poses with at least one intersection between the lower coat and the named surface. I used Blender triangle intersection tests on the panels, turned edges and stitching below 1.035 m in the rest pose. I included both legs below 0.785 m, both shoes and the handbag.

| Motion | Poses | Legs | Shoes | Bag |
| --- | ---: | ---: | ---: | ---: |
| Three strides at 1.112 m/s | 288 | 0 | 0 | 0 |
| One stride at 0.552 m/s | 96 | 0 | 0 | 0 |
| Full crossing replay at 24 Hz | 625 | 0 | 0 | 0 |
| Ramp sections rechecked at 96 Hz | 702 | 0 | 0 | 0 |

The first three rows total 1,009 poses. The last row resamples two sections, from −4 to 0 s and from +7.21 to +10.5 s relative to 12:42:00. It shares 177 instants with the 24 Hz replay. These are discrete checks of specific garment contacts. They cannot rule out every intersection between samples or folds of the fabric against itself.

I also decoded the high-detail positions and joint weights directly from the packed browser geometry. All 67 samples around the previous calf and knee contacts remained clear with the export rounding applied. This checks geometry in the browser asset. The final shader and reduced meshes still need a separate check.

### Appearance in the compact browser view

In `edges-cross.png` (`2b84fe1ba4c4`), at 1280 × 720 and 3× on SwiftShader with four samples and zero close tiles, the pale hair and navy jacket read clearly. Check the dotted coat seams around (500, 324), bright spokes around (485, 174) and the stepped outline of the foreground lamp against the car near (346, 540). The lamp is the largest mismatch. Compare again with the high-resolution pavement and coverage before thinning the stitching or spokes. This is earlier compact web evidence, separate from the v3 Blender studies.

| Study | PNG | Blender | Pose packet |
| --- | --- | --- | --- |
| `pair-v3` | `1a156f57d748` | `ec3f7ddf2214` | `251d47ee9d40` |
| `yvette-v3` | `2f44141029b9` | `04c492c28ead` | `52c5af716a84` |
| `ride-v3` | `fba7a2fe2d4d` | `92277983bd45` | `5aa6510b0216` |

I compared the evaluated armature vertices in all 19 posed meshes with the pose packets. Maximum error was below 0.002 mm. The lower right view of Thomas is closest to the supplied cyclist. His gaze, bent elbows, dark navy jacket, beige trousers, white shoes and olive pack read clearly. Both hands wrap the grips, the seat supports him and I see no open sleeve seams. The studio views still show a round shoulder cap, smooth fabric at the raised knee and unusually clean white shoes. Add a few directional compression folds inside the elbow and behind the knee and slight variation on the rubber soles for closer shots.

### Vehicle geometry in the driver study

The four cars in `alight-v3.blend` (`7dcd7d2fd9db`) agreed with their pose packet (`a411d94ae380`) within 0.0007 mm. The tyres dipped about 1.2 mm below grade. The opaque wheel-well liners extend 39.4 mm below grade on all four vehicles, with 32 vertices below −2 mm per vehicle. The full circular liner in `Car.interior` has a radius 40 mm larger than the tyre radius. Trim its lower section at the sill and retain the upper arch. Inspect the contact shadow and the inner edge of the tyre during a turn. This test covers the four vehicle meshes alone. The driver transfer and later change to the seated driver still need a separate test.

The pair and walking sheets predate the change to the coat swing. A corrected walking sheet, the remaining v3 images and the current browser rendering still need a separate visual check.
