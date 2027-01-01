# Café handoff study

This is an isolated animation experiment. The website uses the original cup transfer in `app/counter.js`. An [independent character review](../../review/04-street/character-recheck.md) found Lou’s thumb about 54 mm from the handle as she drinks. The experiment turns the ceramic loop into the hand and brings the thumb and index finger closer. It is still unsuitable for the main scene.

The three historical reports below came from the earlier character fitting. Regenerate them against the current mesh before comparing changes.

* [Distances at the grip](c-tips.json) measure the thumb, finger and supporting palm.
* [Motion check](c-p.json) includes a discontinuity in Paul’s reach.
* [Contact sweep](c-grip.json) shows problems at the transfer and while putting the cup down. Check Oscar and Inès in the rain near −0.25 s. A half-chord along an intersecting edge is an error indicator, not penetration depth.

## Try it in an isolated checkout

From the Le Quartier source directory, with the working copy clean and the [Python dependencies](../../docs/build.md) installed, run the following. The motion check currently returns a failure after writing the samples. Continue with the contact and grip measurements to investigate it.

```bash
source env.sh
patch --dry-run -p1 < studies/espresso/pinch.patch
patch -p1 < studies/espresso/pinch.patch
node tests/orders.mjs --filter=cafe --mode=both --count=5 --span=2450 --contact=work/espresso.json --out=work/espresso-metrics.json
python tests/grip_motion.py --frames=work/espresso.json --filter=cafe --cuff --count=5 --out=work/espresso-sweep.json
python tests/holding.py --frames=work/espresso.json --out=work/espresso-tips.json
```

Check the server’s reach and palm orientation until the buyer is clear, then inspect the buyer’s approach from the side. Test mirrored hands at the counter and seated sips. Keep the existing velocity and surface checks. To remove an unmodified experiment, run `patch -R -p1 < studies/espresso/pinch.patch`.
