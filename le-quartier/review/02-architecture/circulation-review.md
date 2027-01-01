# Interim circulation review

I reviewed apartment circulation as an independent architectural visualization agent. The evidence covers Blender 4.3.2 `Circulation.blend` (`6a8a9a67529a`), its evaluated triangles and [the matching manifest snapshot](../../work/stair-review/circulation-scene.json) (`83fb760ee81a`). This predates the subsequent refit and the integrated review.

## Verified

* The [route audit](../../work/stair-review/fixed.json) joined 174 nodes across 161 routes with no coordinate mismatches. I sampled paths at 2 cm or finer. All 86 standing stops cleared a 0.21 m body radius against fixed furniture. The tightest was 0.212 m beside the L4D sofa.
* The four stairs have 70 risers in total. The least axial headroom along the stair routes was 2.429 m. The ground-floor flights are steep, with a 178 mm rise over a 193 mm going. Allow for foot placement at each tread.
* The [five upper-floor seating transfers](../../work/stair-review/transfers.json) cleared an approximate 147 mm torso and 110 mm head radius. L2B’s sofa cushion and the L2C and L3C chair backs warrant pose checks.

## Corrections requested

* The 19 [hinge origins](../../work/stair-review/hinges.json) match their openings. The leaves scrape the jambs and floor. Eight strike furniture and the [four open D entrance doors](../../work/stair-review/paths.json) cut across residents’ routes. Move pivots to the swing-side faces, raise the bottoms and reverse the D hinges. [Bath trials](../../work/stair-review/baths.json) support full-width pods in L1B–L3B and a narrower pod with a shifted entrance in L4C.
* On flight 4, [moving the return](../../work/stair-review/landing.json) to y = 8.490 m increases minimum clearance from 229 to 239 mm. Raise the L4D path over the 111 mm threshold and check the sliding pull against the fixed glass.

The existing daylight study retains the bakery framing. I did not render this revision. [Methods and limitations](../../work/stair-review/README.md) describe the geometric tests. Recheck the rebuilt doors and moving figures before sign-off.

## Reinspection of the fitted doors

I reopened `Doors.blend` (`d0db96aa3cff`) in Blender 4.3.2 and checked it against its [manifest](../../work/stair-review/refit/doors-scene.json) (`d0835537303e`). This model predates the next street-portal and slider revisions.

* **Apartment doors.** All 19 cleared the fixed mesh at 46 sampled angles each. The eight furniture conflicts and the jamb and floor clashes are resolved. [Open-door measurements](../../work/stair-review/refit/passages.json) show at least 339 mm from each D entrance leaf to its entry path. Close L4D’s door before walking to the bed and L3C’s before walking to the kitchen.
* **Circulation.** All 174 nodes still connect. The [19,763 samples](../../work/stair-review/refit/paths.json) covered 161 routes with the traversed doors open. The 86 standing stops retain at least 212 mm of radial clearance. The fourth stair return now gives 240 mm, up from 229 mm. The terrace passage gives 398 mm to the nearest side obstruction and 2.204 m overhead. Interpolation still clips the inside riser by up to 75 mm.
* **Seating.** L2B’s minimum torso clearance increased from 64 to 166 mm. All five upper-floor transfers cleared the same test. A [40 mm forward arc](../../work/stair-review/refit/seat-trials.json) improved L2C and L3C chair transfers in a separate trial.
* **Remaining hardware.** Both timber street leaves intersect the paving by 9 mm and touch their jambs. The terrace pull clears fixed glass. The sliding sash still intersects the mullions and overlaps the step vertically by 90 mm. In [separate trials](../../work/stair-review/refit/fit.json), repositioned hinges, raised timber rails and an exterior slider track cleared 91 poses per leaf. These were [in-memory adjustments](../../work/stair-review/refit/README.md). Check the subsequent build and actor timing separately.

## Street and terrace reinspection

As independent architectural visualization reviewer, I reopened `Street.blend` (`69f1bbcccca6`) in Blender 4.3.2 and checked the [matching inputs](../../work/stair-review/street/input-sha256.txt). This interim review covers geometry and a limited door-motion test. It predates the next corrections and the integrated review.

* **Door geometry.** All 19 apartment doors, the terrace slider, both timber leaves, both bakery leaves and the florist cleared their fixed surroundings at [91 positions apiece](../../work/stair-review/street/hinges.json). Neither synchronized pair hit its opposite leaf. The [27 compressed leaves](../../work/stair-review/street/web.json) matched evaluated vertex positions to within 0.21 mm at full opening.
* **Stairs and terrace.** The [28,553 samples](../../work/stair-review/street/paths.json) covered 208 routes including 161 residential routes with 174 connected nodes. The fourth stair return retains 240 mm radial clearance and 2.429 m axial headroom. Riser heights still require stepped foot placement. The revised terrace route clears both step edges. The [rail crest](../../work/stair-review/street/threshold.json) exceeds the interpolated foot path by 8 mm. Add a point at (10.690, 0.410, 12.667) m.
* **Café and market.** The café leaf dips 2 mm into its floor and touches the side-gallery pendant around 31–43°. Both market posts intrude on the panel or hinge. In a [half-degree trial](../../work/stair-review/street/shops.json) the 28 mm café pivot, a 50 mm lift to the pendant and market posts at x 20.414 and 21.942 m cleared 181 positions per door.
* **Bakery staff.** Public access clears the held-open leaves by 731 mm. The right leaf cuts across `shiftBakery` and passes 20 mm from `staffBakery`. A [trial](../../work/stair-review/street/detour.json) moved the right baguette stand 200 mm inward and redirected both paths via (1.150, 0.776) and (1.764, 0.162) m. The revised section gave 295 mm radial clearance with the leaf held open and at least 270 mm to the moving panel in the timed staff probe.
* **Timing.** The three single-leaf shop doors can strike people even where a held-open leaf clears. In a [10 ms timing test](../../work/stair-review/street/timing.json), extending each opening interval one second on the interior side gave at least 414 mm to the leaf across the sampled staff and ordinary customer profiles. A slower 0.85 m/s trial gave 306 mm. Recheck booking and movement with the changed intervals.

These are [in-memory fit trials and geometric screens](../../work/stair-review/street/README.md). Check the regenerated build, animated bodies and shop carts separately.

## Verification of the corrected build

I reopened `Static.blend` (`18d61aceb1e0`) in Blender 4.3.2 and checked the [matching export](../../work/stair-review/rebuilt/input-sha256.txt) with scene manifest `777f9680bbf1`. The requested physical and timing fixes are present.

* **Door and fixture fit.** Seven evaluated Blender meshes matched the exported triangles exactly. All 27 moving leaves cleared fixed surfaces in [2,637 sampled positions](../../work/stair-review/rebuilt/hinges.json), including 181 each at the café and market. [Compressed vertex positions](../../work/stair-review/rebuilt/web.json) agreed to within 0.21 mm.
* **Bakery.** The [right stand, planter and loaves](../../work/stair-review/rebuilt/fixtures.json) moved 200 mm inward. The left group stayed put. Both exported staff paths match the previous trial. At 4 mm sample spacing or finer, [both revised sections](../../work/stair-review/rebuilt/detour.json) gave 295 mm radial clearance with the doors fully open.
* **Terrace and stairs.** The added [waypoint at the rail crest](../../work/stair-review/rebuilt/threshold.json) changes 8 mm of overlap to 4 mm of clearance. The [28,564 route samples](../../work/stair-review/rebuilt/paths.json) retain 2.429 m minimum stair headroom and 2.196 m over the terrace passage. All 174 residential nodes remain connected.
* **Door motion.** The corrected application intervals were used in [70 isolated traces](../../work/stair-review/rebuilt/timing.json). The bakery staff centre passed at least 270 mm from a moving leaf. The three single-leaf shops retained at least 414 mm for scheduled staff and ordinary visitor probes, and 306 mm in the slower stress case. The [market carts](../../work/stair-review/rebuilt/display.json) and [flower trolleys](../../work/stair-review/rebuilt/flower.json) cleared their moving doors by at least 57 and 33 mm respectively. The flower test separates heights because the widest blooms pass below the handle.

No blocking issue remained in these [targeted checks](../../work/stair-review/rebuilt/README.md). Integrated review still needs to assess foot placement, clothing, simultaneous traffic and rendered occlusion.
