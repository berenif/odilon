# Character and movement recheck

I reviewed the isolated Cycles studies as an independent character artist against the supplied street and close-up. Coordinates are pixels from the top left. This supplementary check precedes integrated screen review.

The [pair](studio/pair-v9.png) captures Thomas’s forward gaze, navy sleeves, olive pack and pale trainers. Yvette’s silver hair, belted trench and orange bag read immediately. Her lead shoe hides behind the bag at (495, 933). Check the adjacent steps against the reference before adjusting the stride. In [ride v8](studio/ride-v8.png) both hands look planted. The pinched trouser fold at (358, 1128) merits a look through a full crank turn.

## Priorities

1. **Cup grip.** Lou’s elbow now clears her chest visually in [orders v10](studio/orders-v10.png). In the [café detail](../05-life/atelier/cafe.png) her fingers fan across her cheek at (488, 256). I found no hand-to-face cuts. Nearest hand-to-cup vertices are 0.73 mm apart, yet the thumb stays 54.4 mm away. Oppose the thumb to the handle and check both hands through the lift, tilt and return.
2. **Wrist contours.** Both [market](../05-life/atelier/market.png) forearms end in abrupt steps at (435, 173) and (530, 237). The skin meshes overlap. Blend the last forearm ring into the wrist through rotation. The [bread bag](../05-life/atelier/bakery.png) and [bouquet](../05-life/atelier/florist.png) grips now read clearly. No hand-to-prop cuts appeared in the four sampled poses.
3. **Support.** Paul ducks and steps convincingly in [boarding v10](studio/boarding-v10.png). Separately, the [van check](loading-bay.json) shows positive sole clearances across 1,258 poses. On return at +0.7604 s the closer sole is 24.7 mm above the kerb. Inspect +0.70 to +0.83 s with the seat visible to verify weight transfer.
4. **Drape.** [Current measurements](drape.json) show no leg intersections in 1,249 poses per mesh. Peak hem width fell from 202.2 to 154.6 pixels. The [front placket](studio/yvette-v9.png) still projects below the hem at (259, 720) and (1243, 718). End the piping on the deformed hem.

I used the packed meshes with the recorded atelier pose matrices and the edge tests in `tests/serving.py`. The thumb distance uses the separating axis through the nearest cup and thumb vertices, restricted to skin weighted primarily to `Thumb.R`. I matched the placket tips by projecting the packed trim vertices with the studio camera.
