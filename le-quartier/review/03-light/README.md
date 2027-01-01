# 03   Light, weather and occlusion

[Six views](hours.jpg) · [Paired study](comparison.jpg) · [Measured outline](overlay.png) · [Adjustable comparison](compare.html) · [Independent inspection](independent-study.md)

The plates show a single fixed camera on 17 June 2026 in Paris. Each one uses the interactive compositor at 3840 × 2160 before the street is populated. The solar altitude at dawn and sunset is −0.83°. The [frame records](lighting-review.json) include UTC instants and local conditions. Midnight refers to the following local day when applicable.

[Sunrise](sunrise.png) · [Midday](midday.png) · [Sunset](sunset.png) · [Blue hour](blue-hour.png) · [Midnight](midnight.png) · [Rain](rain.png)

The camera and offset from the fifth image are unchanged since the massing study. The source image arrived inline. The paired view uses the manually traced landmarks. The HTML comparison accepts the original locally for a pixel overlay.

## Lighting check

Cycles produces separate scene-linear EXR passes with an albedo and normal guide for Open Image Denoise. [Export records](lighting-export.json) document the channels and processed assets. The runtime samples [directional visibility](solar-samples.json) by interpolating between four Embree solutions in solar declination and hour angle. Low-frequency indirect light, lamp response, reflected detail and the colours in the shadow remain in separate textures. Window light varies by apartment and by room. Reflections outside the rendered film are approximated with the colour of the sky.

## Before rigging

The [moving marker sheet](probes/contacts.jpg) and [raw counts](probes/depth-test.json) cover five instants at each of four locations. An orange marker travels behind the L2B window jamb, passes through the bakery entrance, goes behind the promenade tree and traverses the avenue crossing. The identifier pass uses the same depth and glass decisions as the shaded pass. The tree leaves gaps between branches. The closed door hides some of the marker while its glazing still lets the interior show. The counts distinguish an unobstructed fragment from one seen through a pane. All seven checks passed on the first complete version.

## Corrections

The first set of frames exposed a warning strip partly obscured by the ramp, gaps beneath the flower buckets, a thin lower canopy by the bench and a continuous reflection on the wet road. The revision splits paving at the grade changes, adds rolling frames for the displays, varies the panes, thickens the crown and localises road reflections around the gutter and tyre paths. The detailed bakery counter now has stacked bread, pastries and small price tickets. Subsequent integrated captures should be used to judge those changes and the effect of moving residents. The glossy layer represents a fixed viewpoint. Very oblique viewing through multiple panes and the reflected colours of passing vehicles remain approximations.


## Corrections after the independent inspection

The [earlier six views](before/hours.jpg) and [earlier probe sheet](before/probes/contacts.jpg) are preserved for comparison. The replacement bakes include the revised curb, sill, canopy, planting and shop geometry and revised apartment layouts. The current [glazing study](glazing/paired.jpg) compares equal times and camera crops. In the first dawn view, the illuminated bakery affected 345 pixels by over 50 code values in the florist test strip. The second version follows the occluded surface behind the leaves when choosing the light circuit. At 05.46 Paris time, switching the bakery off now changes the brightest test pixel in the closed shop by [zero code values](glazing/readings.json). The glass still returns a dim reflection at midnight. A second correction checks neighbouring panes before adding ambient hall light to a mixed leaf sample. Over the rooftop olive this cut the number of isolated high-contrast bright points from [39 to zero](glazing/roof.json).

The [vertical survey](shelter.json) casts two sets of 1536 × 1536 Embree rays into the Blender geometry. The first stops at solid or glazed cover. The second records the canopy and controls how much rain reaches the street. The browser samples both in metres and the Blender timeline uses a packed two-channel height field. A vertical survey cannot model rain blowing sideways under an awning.

```bash
source env.sh
python tests/optics.py
python tests/light_study.py
python tests/glazing.py
python tests/lighting_corrections.py
```

These studies use the local lighting laboratory on port 4183. The root build guide describes its inputs and startup. The static light tests precede actor integration. See the [release review](../07-release/) for the populated street.


## Winter edges and the glazed bakery doors

The [supplementary inspection](independent-study.md) identified a fringe where the antialiasing of the summer crowns met the road surface in the winter composite. The paired [winter and bakery captures](glazing/season/paired.png) come from the live site's 1008 × 650 test size at identical times, weather, crops and detail settings in both builds. A one-texel guard samples the dormant colour over the fringe. It leaves the actual foliage coverage, sun, normals and depth intact. In the two inspected crops the count of green fringe pixels changed from 450 and 77 to zero in both. The [mask comparison](glazing/winter-masks.json) tracks the change at each resolution.

The corner bakery has two hinged glass leaves. The etched wheat moves with them. Lowering its placement and replacing the handle material with polished brass separates both details from the joinery visible through the glass. The [case relighting](glazing/counter.png) and [sampling record](glazing/regional-lighting.json) cover only the fitted interior. In the registered June view the brass now catches the light in front of the mat. The [six views](hours.jpg) and [test objects](probes/contacts.jpg) above use the corrected geometry.

