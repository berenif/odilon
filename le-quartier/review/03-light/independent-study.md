# Independent lighting study · Paris street and façade review

I reviewed the imagery as a Paris streetscape and photographic lighting critic. I did no modelling, rendering or implementation. This is a pre-integration study. The five release rounds remain separate.

I used the supplied fifth image, [Odilon’s Paris twilight view](https://github.com/berenif/odilon/blob/main/docs/balcon.jpg), [its source photograph](https://github.com/berenif/odilon/blob/main/references/rue-laffitte.jpg), and the [shop and roof references](../../docs/paris-reference.md). I inspected the phase 2 detail crops, the midday and dawn views at reset and in native 4K crops, and the other four conditions at reset.

**Keep the framing and the quiet windows.** The chamfer catches the eye even at dawn. The thin balcony edges, folded roof lines, warm bread against burgundy and sparse pools of window light are convincing. The shaded side street is especially effective at noon. Some surfaces still look freshly laid, and at close range a few objects lose contact with the ground.

## Five priorities before the next bake

1. **Bakery-side ramp across the avenue.** The ends of the first warning panel disappear into the pavers. I cast paired vertical Embree rays against the evaluated paving and warning meshes on a 5 mm grid. Of 47,713 valid hits, 3,951 were under the paving by more than 0.1 mm, reaching 5.65 mm. All 451 stud centres remain visible, some by only 0.02 mm. The three other panels cleared. Split the pavers at the ramp slope breaks. Slightly greyer bedding would separate the studs from their bases and distinguish all four strips from zebra paint.
2. **Florist and grocer.** At the exported rest positions the four front pail bases sit 27–28 mm above their local paving, the two supports 17–18 mm and the cart feet 8–9 mm. These are downward ray distances from the authored base centres. Seat the props and give each front bucket a narrow contact shadow. Varying the fill level of adjacent fruit bins would help break the checkerboard.
3. **Glazing above the bakery.** The second-storey centre pane loses its edge against the dark room. In the 4K rectangle x 1635–1755, y 696–745, median display luma is 32/255 at noon, 8 at blue hour and 0 at midnight. Preserve the unlit rooms. Let reflected pale stone, branches and a few cooler highlights catch selected panes. Check the fine bright fringe where the florist door meets leaves at sunrise.
4. **Foreground tree by the bench.** The reference has a broad, sunlit mature crown. Here a few angular, separated tufts sit on a straight reddish trunk with evenly spaced roots. Add an asymmetric lower crown above head height, a more continuous high canopy and a muted grey-brown, irregular root flare. Keep gaps over the florist and the marked home sightlines.
5. **Threshold, gutters and rain.** At noon the pavement immediately beyond the bakery has median display luma 190/255, close to the adjacent limestone at 195. A narrow, irregular traffic stain, darker drainage joints and slight wear at sill ends would separate the materials. In rain, break the nearly continuous façade reflection across the avenue with rougher aggregate between darker wheel tracks and shallow gutter puddles.

The reviewed PNG SHA-256 prefixes were `114273ce7868` dawn, `cc125d9693b3` midday, `63ca1fc05b51` sunset, `e3cb9163881f` blue hour, `433650b39412` midnight and `19818ca8faad` rain. Geometry checks used the 7,294,775-triangle phase 3 export. Luma is calculated on the display values with weights 0.213, 0.715 and 0.072. These observations describe that revision only.

## Physical recheck · Street revision

I repeated the grounding tests on the 7,793,593-triangle street export from `Street.blend` (`69f1bbcccca6`). The associated manifest and packed-mesh metadata were `44c3ffd325d5` and `bd8a47a38387`.

- **All four warning panels clear the paving.** No buried samples among 190,888 valid grid hits. The minimum clearances on panels 1–4 are 3.63, 3.74, 3.76 and 3.67 mm. I also checked all 1,804 stud centres. The nearest one is 8.68 mm above the paving.
- **The displays now rest on wheels.** I decoded the packed browser triangles and checked all 16 caster treads at their manifest anchors. The nearest tread samples sit 0.49–2.07 mm above the paving, within the variation of the stones and faceted tyre mesh. The flower pails sit on a wheeled deck.
- **At the doors, the first version of the rolling animation needed correction.** I sampled both directions at up to 10 mm of travel along each worker path. The market display floated up to 44.37 mm at one axle while the other later sank by 43.27 mm. The florist showed a smaller version of the same error. A straight sweep against the open florist leaf also caught the left side of the loaded tray. I recommended matching each axle to the threshold independently and moving the asymmetric load towards the clear jamb.

I opened the street scene in Blender 4.3.2 and compared the 245,440 evaluated warning-panel triangles against the Embree export. Their coordinates matched exactly at float32 precision. Independent Blender rays from the caster bases gave 0.49–2.14 mm of separation. Vertex quantization accounts for the small difference from the browser mesh.

**Motion recheck.** The corrected manifest (`b0c0e4a4bf85`) provides wheelbase and sill dimensions. I sampled the revised browser transforms on all eight routes, in and out, at 5,288 poses. I traced 640 samples per faceted rubber tread against the paving, ramps, sills and floors. The closest tread samples per wheel stayed 0.05–3.84 mm above the surface. The 99th percentile was at most 2.10 mm per route. On all four outbound passes, no sampled display vertex crossed its fully open door leaf. This checks the loaded cart against a fixed open leaf, excluding hand contact and door motion.

### Rue revision and daylight recheck

I opened `Rue.blend` (`8bde3ce78c17`) in Blender 4.3.2 and measured the end rings on the four new handles. All eight centres match their intended positions to 0.001 mm in Blender and 0.09 mm in the packed meshes (`3a1a76499235`). The 0.964 m high grips face the worker side of the stands. The revised paving and warning meshes match the Street revision exactly. Repeating the 5,288 poses against the Rue geometry gave the same wheel clearances. The manifest update to `777f9680bbf1` left these transforms unchanged.

I sampled the staff and door timings for Wednesday 17 June 2026 at 120 Hz. Both hinged doors were at least 99.65% open when each display began to roll and fully open after 34 ms. I checked the initial opening against the display triangle bounds. Sweeping the display vertices past the fully open doors, jambs, shop furniture and the other parked displays found no rigid contact above the flooring. A single pink petal on the florist’s nearer stand overlaps the adjacent handle by about 9 mm at rest. A real stem could deflect here. Moving that bouquet inward by 12–15 mm would avoid the overlap. This is a sampled clearance check. It excludes the worker’s finger positions.

I compared the 1,984 × 1,116 static daylight test (`f754651cf12e`) at the same framing as the first midday render. The tree by the bench now has more weight and a grey-brown trunk. The bread sizes and untidy produce bins help the shops look stocked by hand. At the second-storey centre pane the corresponding median display luma rose from 32 to 42, making the reflections easier to distinguish while retaining a dark room. The small apron just outside the bakery has a more convincing worn edge. The florist sign is partly screened by the crown, and the pale warning bands still resemble road paint at this resolution. Check the texture of the strips in the final 3× crops and the streetlamp intensity with the daylight circuit applied. The test excluded moving actors and updated rain reflections.

### Six matched 4K plates · pre-integration recheck

The revised canopy by the bench and warm bread behind burgundy canvas read closer to the fifth image. The forecourt is distinct from the limestone at noon (median luma 175 and 201). The broken reflections in rain leave the asphalt visible between tyre paths. On the [earlier](before/hours.jpg) and [revised](hours.jpg) sheets, the road patch at x 540–644, y 551–606 within the rain frame drops from 72 to 61. The packed flower cart now clears the next handle by at least 6.38 mm along X.

**Correct the dawn fringe at the florist.** In the two plates at −0.83° solar altitude, the florist is closed. The bakery is lit only at dawn. In x 2440–2539, y 805–934, 345 pixels are over 50 luma levels brighter at dawn than sunset. All coincide with a leaf or twig boundary. At (2450, 892), RGB rises from (93, 71, 45) to (223, 200, 162). The unobstructed pane changes by under two levels. In the compositor, use the storefront behind the tree to select the shop circuit. Check by toggling the bakery alone.

**Two finishing details.** The centre pane improved to 43 at noon and 13 at blue hour. At midnight 98% of that patch falls below 5. Try a faint reflected streetlight on selected panes, retaining Balcon’s sparse lit rooms. On three sunlit warning bands, the bed and zebra both measure 224, with stud tops at 226. Darken the bedding slightly in close views.

Reviewed PNG prefixes in plate order were `17cc36d1160e`, `be7b45dfdc39`, `d43643b5c9de`, `f01e76058aef`, `fbfa8a78ba85` and `95e889f12e93`.

### v9 lighting decision · proceed to integration

The florist seam is resolved. At 05:46, toggling only the bakery circuit in [dawn](glazing/dawn.png) and [unlit](glazing/unlit.png) changed none of the 13,000 pixels in the florist patch above. The adjacent bakery display changed by 92 median luma levels. The [old fringe](glazing/previous-dawn.png) has disappeared.

In [midnight](midnight.png), the centre pane at x 1635–1754, y 696–744 retains a faint reflection. Median luma rose from 0.22 to 6.79 and the fraction below five fell from 98% to 8%. The room still looks unlit. At [midday](midday.png), the three sunlit warning bands now read as studded paving, closer to the fifth image. Bedding, crowns and zebra paint measure 216, 221–222 and 224. Across all four panels, median absolute stud-to-bed contrast rose from 3–4 to 11–15 levels over 351 pairs per panel.

Sunset and blue hour preserve the quiet windows. One minor issue remains at 3×. In the midnight rooftop olive at x 1966–2087, y 65–161, 39 amber flecks exceed the local 5 × 5 median by over 100 levels. Check the hall-light fallback on foliage against the dark L4C glazing. The [eight reflection sources](reflections.jpg) look coherent. Verify their effect on parked bodywork during integration.

Reviewed PNG prefixes in the same order were `f6f49b054fc0`, `6f6f5fe5c7e8`, `612edf89f839`, `26a8c54c5df7`, `be1129cb01e8` and `c6c5991199b2`.

### Populated noon diagnostic before release review

I inspected the 3840 × 2160 browser capture at 12:42 on 17 June (`glass8/01-framing/corner.png`, SHA-256 prefix `ef47d1710e41`) and the queue and crossing sequences. The [paired crops](glazing/paired.jpg) also show the earlier rooftop glints resolved. The warm stone, cool shade on the side street, roof planting and terrace furniture work together. Keep the grade. Pedestrian shadows agree with the bollards’ direction, though softer. At close range the shoes at the open bakery threshold and inside the rooftop pavilion could use a tighter contact shadow.

**Prioritise the bakery glass.** At reset the counter, mat and door merge into dark brown panels. At y 1153–1239 the left and right panes (x 1658–1709 and 1745–1794) both measure 42 median luma. The mat measures 52. The side displays reach 118–127. Let the moving panes reflect a faint, broken pattern of the forecourt, then check whether the customer reads through the closed door as well as during its swing. Keep the checker tiles visible. A slightly dimmer bay on one side would distinguish the two displays.

### Revised entrance and winter street · supplementary art direction

I checked all six updated 4K plates, the populated June views in `work/odilon9` and the [published winter frame](../07-release/pages/published.png). The June grade, crown sizes, forecourt shadows and interrupted reflections on the [wet road](rain.png) work well together. The earlier bright points on the rooftop olive remain subdued.

**Preserve the clearer entrance.** In [midday](midday.png) the same two pane samples now measure 95 and 85, up from 42. The mat rose from 52 to 91 and the checker tiles from 134 to 146. At reset, each etched emblem still coincides with a pale counter panel. Both panes nearly match the adjoining wood in brightness. A little more cool variation in the reflected paving and a narrow brass highlight would help separate the doors from the counter. Leave the overall exposure alone.

**Prioritise the leafless crowns.** At x 799–1003, y 288–477 in the 1008 × 650 winter frame, 507 green specks remain over the road (G − R > 1, G − B > 14). All lie within one texel of a summer leaf tag. The corresponding winter source has none. The side-street crop at x 60–264, y 54–243 has another 74. Try extending the winter background blend one texel around the foliage mask while preserving branch depth and the room circuits. Recheck the cool asphalt through the crown.

At this display size, fine roof rails and window pillars sometimes break into dots. The strongest highlights on people coincided with shoes, bicycle rims or bright paving between limbs. These stills cannot establish whether the points flicker in motion.

Plate SHA-256 prefixes in the same order were `05f5ca3473a6`, `0e44460a6aad`, `0731b8b9f220`, `3df34a339897`, `b839e4b01c6e` and `ccb1c6defcc1`.

**Locations for the matched recheck** (pixel coordinates from top left)

| Frame · SHA-256 prefix | Area | Finding |
|---|---|---|
| June detail · `ab432a114884` | Moving doors x 439–561, y 232–364 | Check the two emblems against the tiled counter and the handles against the mat. At (150, 516) the bright spot between the walker’s legs is the zebra stripe. |
| June reset · `8abd2b2a6968` | Blue car x 880–989, y 145–239 | One point on the bumper at (896, 219) exceeds its 3 × 3 median by 100 luma levels. The white points near (729, 305) trace the bicycle rim. |
| Winter Pages · `f03d42554e5f` | Dark car x 550–675, y 513–601 | Of three points above the same threshold, two belong to the foreground lamp. Keep the car’s soft reflections. |
| Winter Pages · `f03d42554e5f` | Road under the near linden, including (879, 370) | This pixel is RGB (93, 99, 55). Across 545 pairs on smooth asphalt three pixels apart, leaf-tagged pixels were a median four levels brighter than nearby untagged pixels outside the leaf fringe. |

I checked `lighting/solstice.py`. Below −10° declination the solar atlas retraces the bare geometry and recovers the exposed surface normals. The January comparison calls for checking colour compositing at the edges of the summer mask. Retain the existing winter visibility.

### 1 January 2027 · matched winter and bakery recheck

**Keep both changes.** I independently sampled the [matched captures](glazing/season/paired.png) at 1008 × 650 in Chromium’s compact preset.

- [Winter at 12:37](glazing/season/after/winter.png), SHA-256 prefixes `1b8627d26ecb` → `1e241fc0d990`. The two fresh control crops fell from 450 green pixels to zero by the bench and from 77 to zero across the side street. In the same 545 asphalt pairs the median signed brightness step fell from +2.9 to −0.7 levels. Bare branches read clearly. Slight softness beneath the side-street crown and a broken pattern on the shutters above the florist (x 612–693, y 161–204) persist in both frames.
- [June at 12:42, 3×](glazing/season/after/bakery.png), `68c04720ffae` → `5aacdadf3257`. The pulls at x 491–495 and 512–516, y 332–369, rose from median luma 81 and 82 to 157 each against adjacent glass at 103 and 101. The wheat emblems clear the counter inlays. Cooler reflections, visible floor tiles and the shopper behind the doors bring the entrance closer to the fifth image. No new distracting highlights appeared.
