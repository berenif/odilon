# Independent character study · Early fitting

**Role** — Character art and anatomy reviewer, separate from the modeler. I researched anatomy references and inspected the submitted meshes and renders. I made no model changes. This study covers the pre-animation fitting. It precedes the five integrated release reviews.

**Review brief** — Compare the two featured figures with the supplied fifth street view and the close-up of the cyclist and woman crossing. Inspect the Blender geometry, silhouette, fit, hand joins, bicycle proportions and what survives at the actual 3× viewing size. Distinguish faults in a macro portrait from defects that will distract at street scale. Recheck the posed characters separately.

## Evidence

I opened the fitting and bicycle files with Blender 4.3.2 in background mode. I checked the vertex-group weights, bounds, edges and surface contacts. I also inspected the neutral Cycles renders at full resolution and reduced the fitting to approximately 120 and 155 pixels per person. File identifiers are SHA-256 prefixes of the studies I inspected.

| Early study | Render | Blender file |
| --- | --- | --- |
| Wardrobe, front and rear | `c31e1448f169` | `effa673cfbb2` |
| Portraits | `1c892d49ee4d` | — |
| Vélo de ville | `f905a8b2a0de` | `8001b00c167b` |
| First fitting revision | `8b5b233f4fd7` | `c0ac9f42d584` |

At 35.26° depression a vertical metre occupies 23.10 pixels in the reference-size frame. The silhouettes extend beyond a vertical centreline because the camera sees the tops of the head and shoes. I reprojected the measured vertices using the camera axes in `model/plan.py`, with Thomas and the bicycle facing −X and Yvette facing +Y. These are standing bounds ahead of posing.

| Silhouette | 1280 × 720 reset | 1280 × 720 at 3× |
| --- | ---: | ---: |
| Thomas | 17 × 45 px | 50 × 136 px |
| Yvette with bag | 16 × 41 px | 47 × 122 px |
| Bag and handles | 9 × 12 px | 26 × 37 px |
| Bicycle | 35 × 35 px | 105 × 105 px |
| One wheel | 14 × 18 px | 42 × 53 px |

## Read at street scale

- **Thomas, cyclist.** The short brown hair and beard, navy jacket, warm trousers, olive backpack and white shoes match the requested cues. Shoulder straps, a separate bottle and pale soles give the rear view a strong identity. The broad upper sleeves made him look rigid in the early fitting. His shoulders sit lower in the revision. The neck and spine still need checking in the cycling pose.
- **Yvette, crossing.** The ivory bob, belted camel coat, rear cape, loafers and cognac bag remain legible. The opening under the bag handle and the contrast between the bag and coat are more useful at this distance than additional buckles. The hem in the supplied image opens around a walking stride. A split rear vent and trailing belt ends should react to the step.
- **Faces.** Separate lids, ears, frames and hair locks are visible in the studies. In the portraits the fringe is spiky, the beard ends abruptly, the ivory bob has dark gaps and the neck joins are hard. The portrait reads as a stylized sculpt at this magnification. Street-scale priorities are a natural head angle, irregular hair silhouette and softly shaded cheeks. The glasses and nose profile carry more than iris detail.
- **Bicycle.** The slim steel triangles, curved fork, chain, brake cables, saddle and open rims match the type in the reference. The mesh has 9,209 vertices, 680 mm wheels, a 1.051 m wheelbase, a 636 mm handlebar span and opposing 170 mm cranks. Both tyres touch the floor. The crossed spokes are less than a quarter pixel wide at common 3× sizes. Check temporal aliasing as the wheels rotate.

## Issues found and first recheck

1. **Both lower bodies.** In the original fitting both legs were predominantly attached to the left thigh and shin. The right thigh group was missing. This would prevent alternating steps. In the revision I counted majority-weighted thigh vertices of 264 left and 263 right on Thomas, 72 on each side on Yvette. Their corresponding shin counts are 724/725 and 224/224. No unweighted vertices appeared in either figure.
2. **Finger deformation.** The original clenched hands had stretched spikes. The longest edges reached 84.4 mm on Thomas and 71.6 mm at Yvette’s bag hand. After the thumb masking correction they measured 26.4 and 20.9 mm. The wrist meshes overlap their cuffs and the hand meets the bag handles. A small area of the thumb web still stretches to about three times its original edge length. A pose check must establish that the handles sit inside the curled fingers.
3. **Jacket hem.** Tan fabric broke through the navy hem in angular patches, especially at the left of the rear view. The contour remained conspicuous at 120 pixels. A Blender BVH check found 83 intersecting exterior face pairs between jacket and trousers. The revised fitting had zero after excluding the internal closing caps from both checks.
4. **Headlamp.** In the original bicycle study the lamp housing floated about 20 mm ahead of the frame. The revised generator adds a short metal bracket. Check it in the posed export.

The second neutral render confirms clean, level jacket edges front and back and removes the finger spikes. At about 125 pixels tall the ivory hair, gold glasses, red scarf, yoke and bag remain distinct. The hand still looks rigid in the macro study.

### Additional wardrobe check

I opened the first 21-person wardrobe file, `cast.blend` (`7b126d2ae60e`). Standing heights including hair and hats range from 1.66 to 1.87 m for the adults and 1.28 m for Nino. The lowest sole vertices are 1–2 mm above the floor. A mesh test found a few waist contacts between upper and lower garments on nine additional costumes. Mariam had 14 intersecting exterior face pairs at belt height. Alban, Antoine and Manuel had six each. Anna, Inès, Judith, Léa and Samira had three each. Check for fabric showing through under motion. A geometric overlap hidden inside the outfit may be harmless.

## Repeat with the current character library

Run from the project directory. The study commands use independent studio cameras and create files under `work/`. They reproduce the views with current character geometry. The hashes above identify the historical checks.

```sh
NAME=portraits-review W=1152 H=683 bash scripts/studio.sh heads
NAME=fitting-review W=1560 H=949 SPP=9 bash scripts/studio.sh fitting
NAME=cycle-review W=1080 H=638 bash scripts/studio.sh cycle
```

## Checks reserved for the posed study

Compare the cyclist at four crank positions with both palms over their grips, elbows unlocked and forefeet over pedal spindles. Check clearance at the knee, jacket, saddle, backpack and bar ends. On the crossing, verify the planted shoe stays still between heel strike and toe-off. Look for an independent left arm swing, restrained movement at the loaded wrist and a small delayed swing of the bag. Repeat at street scale under directional daylight and at the edge of a tree shadow.

## Second independent review · Revised cast and spaniel

**Role and prompt** — As the independent lead character art reviewer, compare the revised cyclist and shopper to the supplied street and close-up references. Inspect all 21 people and the spaniel in Blender. Assess anatomy, silhouette, garment fit and visible detail at street scale and in close-up. Identify the corrections with the largest visual impact. Reserve posed figures and motion for a later review.

I inspected these neutral Cycles studies and their meshes in Blender 4.3.2. The identifiers follow the convention above. I used the scaled cast for physical measurements. The portrait setup enlarges Yvette relative to the street model.

| Study | Render | Blender file |
| --- | --- | --- |
| `portraits-v4` | `1fd4f58dd55a` | `ddf5ee9ed429` |
| `cast-v4` | `1b52cb765b4d` | `740080bd9500` |
| `epagneul-b` | `1185840b4fc4` | `f7731affaa20` |
| `shoes-v5` recheck | `208ce3ed6f20` | `909c3cc54d43` |

### Street view and portraits

- At 1280 × 720 and 3×, the projected standing figures span 122–143 px for adults and 96 px for Nino. Thomas and Yvette have head silhouettes about 18 × 25 and 19 × 24 px. The muted navy, khaki and olive combination, light shoes, ivory bob, belted coat and orange leather shopper read clearly in reduced studies. Their proportions and wardrobe fit the references.
- The revised hairlines, eyelids and age creases distinguish the portraits. Thomas still has a sharply bounded beard and a separate bar of moustache. Yvette’s scarf looks inflated and her forehead creases look drawn. Soften the beard edge and break up the scarf folds first. At portrait scale the skin and hair still read as sculpted.
- The child, helmeted rider, baker and delivery driver stand out. Samira and Manuel, fourth and fifth in the back row, have near-identical olive apron silhouettes. A shorter apron with a visible tied waist or a side pocket of cut stems would distinguish the florist at a glance.

### Mesh checks and corrections

All 21 people have normalized weights, correctly sided limb groups, hand-to-sleeve contacts and soles within 2 mm of the floor. The nine previous waist intersections cleared in the exterior panel test.

1. **Alban and Samira.** Skin pierced both white socks and green trousers broke through brown boot shafts. In `cast-v4`, rays sampled every degree and every millimetre of unscaled height measured up to 4.34 mm of exposed shin. The new cuffs in `shoes-v5` cleared both shins in the same test. The Samira and Lise boot checks both returned zero intersecting exterior panel pairs. Oscar retained five contacts near the right rear boot loop, with no conspicuous breakthrough in the new close-up. Judith and Marcel were outside the four-person recheck.
2. **Yvette’s right side.** The bag met her hand but clipped the coat near the hem. A virtual 10 mm outward shift cleared all 59 intersecting side-face pairs. Allow 15 mm at both wrist and grip for margin. This was a clearance calculation on the original mesh. The amended fit still needs verification.

### Gaspard

The 0.92 m nose-to-tail span and 0.66 m overall height project to about 57 × 61 px at 3× facing −X. All four paws reach grade within 1.5 mm. The chestnut patches, white blaze, pendant ears and dark collar remain clear at this size. In close-up the tapered tail looks stiff, the ears have sharply defined edges and the paws are uniformly round. Prioritize a softer feathered outline below the tail and ears, then broaden the transition into the paws and vary the toes. The canine study is plausible at street scale and remains stylized under magnification.

The next review should verify the revised bag clearance, bicycle contact points, stride and paw placement in the actual street lighting. The neutral studies establish fit only.
