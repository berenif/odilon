# 04   Crossing the street

[Character review](people-independent.md) · [Reproduction data](replays.json) · [Walking clearances](approaches.json) · [Junction plan](../02-architecture/junction.png)

The review links below open the same self-contained street as the live view. A bookmark restores the camera crop and sets the clock and weather. It leaves the simulation running unless the device has reduced motion enabled. In a hosted copy, append the query from the corresponding JSON entry to the site URL.

| Replay | What to follow |
| --- | --- |
| [12.42, whole corner](../../dist/Le-Quartier.html?review&take=reference) | Follow the shopper in the camel coat and the cyclist with the olive pack. This is the minute baked into the Blender timeline. |
| [Crossing](../../dist/Le-Quartier.html?review&take=crossing) | Watch the vehicles slow before the zebra, wait for people to clear it and resume. |
| [Bakery queue](../../dist/Le-Quartier.html?review&take=queue) | Watch the next visitor make room as someone leaves with bread. |
| [Junction in rain](../../dist/Le-Quartier.html?review&take=turns) | Two drivers turn from the one-way side street, one in each direction. |
| [Busy rain](../../dist/Le-Quartier.html?review&take=shower) | Nine pedestrians, six raised umbrellas and two vehicles yielding at the start of the take. |
| [Wet morning](../../dist/Le-Quartier.html?review&take=rain) | Traffic gives way at the main crossing and the side street. |
| [Parking](../../dist/Le-Quartier.html?review&take=parking) and [departure](../../dist/Le-Quartier.html?review&take=merge) | A driver reverses into the bay, gets out and later returns to the same car. |
| [Delivery](../../dist/Le-Quartier.html?review&take=loading) and [handover](../../dist/Le-Quartier.html?review&take=parcel) | Follow the van, the driver, the opening shutter, the tray, the parcel and the receiving assistant. |
| [Early delivery](../../dist/Le-Quartier.html?review&take=dawn) | A parcel for the bakery arrives before the public opening. |
| [Family](../../dist/Le-Quartier.html?review&take=family), [pram](../../dist/Le-Quartier.html?review&take=pram), [spaniel](../../dist/Le-Quartier.html?review&take=spaniel) and [scooter](../../dist/Le-Quartier.html?review&take=scooter) | Inspect group spacing, wheels, the lead and the rider's posture. |

## Physical checks

The route graph derives from the dimensions and thresholds in the Blender generator. Two lanes carry through traffic on the avenue. Drivers emerging from the side street wait for a gap in both the traffic and the pedestrian reservations. The departure scheduler checks swept body envelopes, including passengers, children, dogs and pushchairs. A second check follows the resulting world at every 100 ms physics step. The weekly fixtures include the actual booking and admission rules.

* [Wheel paths](wheels.json) integrate each tyre separately on the bends. The vehicle follows the rear axle. The front wheels steer at different angles. A car retracing a path reverses its wheel rotation.
* [Boarding](cabins.json), [body panels](bodywork.json) and [loading bay](loading-bay.json) follow the driver's joints and skinned outer surfaces. The step down from the kerb originally let a sole cross the granite. The revised legs bend before the step, with clearance measured independently on both feet.
* [Trouser and jacket fitting](tailoring.json) checks the fitted jackets over the bending legs. The original lining cut through the tops of the trousers. Both pieces now follow the same waist motion at the concealed seam.
* [Freight](deliveries.json), [hands](hands.json) and [box clearance](parcel-clearance.json) test the same moving parcel against the skinned hand surfaces, shutter, sliding tray, four shop entrances and fixed Blender triangles. The bakery case and the market door originally intersected the carton. See [the first test](parcel-before.json). The baker now turns before putting the box away and the market approach has more clearance.
* [Ground contact](ground.json) follows both shoes of the older shopper over the full crossing, including the tactile surfaces. [Stride and pedal checks](footfalls.json) distinguish the fixed stance of a planted foot from the circular path of a crank. These are geometric, sampled checks. Fabric, fingers, tyres and footwear do not deform under pressure.

* [Trench coat](drape.json) follows five stays pinned around the knees. [Earlier motion](drape-previous.json) showed the lightweight lining crossing the legs. The two current meshes preserve the fabric below the belt at the full stride.

## Looking closer

[Thomas on his bicycle](studio/ride-v8.png) · [Yvette walking](studio/yvette-v9.png) · [Pair](studio/pair-v8.png) · [Other walkers](studio/stride-v3.png) · [Pram](studio/marie-v5.png) · [Marcel on his scooter](studio/marcel-v3.png) · [Dog](studio/epagneul-b.png) · [Driver](studio/boarding-v8.png) · [Van](studio/cargo-v8.png)

The portrait and fitting sheets isolate the models under neutral studio light. Earlier versions are retained so the changes in the independent review can be inspected. In the street, the fixed camera sees far less of a face. Posture, dress, walking pace, handedness, turns of the head and the silhouette of a bag do much of the work.

```bash
source env.sh
bash scripts/check_cast.sh
node tests/approaches.mjs
python tests/approaches.py
node scripts/replay.mjs
```

The checks use the processed meshes. The geometry tests also need the intermediate static triangles exported by `scripts/prelight.sh`. The rehearsal data record the seed, calendar and scene digests, UTC instants, tracks, admission times and a digest over half-second samples. The browser playback runs between these observations at full simulation resolution.
