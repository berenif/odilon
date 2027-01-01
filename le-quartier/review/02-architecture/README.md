# 02   Architecture

[Daylight · 3840 × 2160](warm-daylight.png) · [Paired study](comparison.jpg) · [Overlay](overlay.png) · [Adjustable comparison](compare.html) · [Measurements](landmarks.json)

[16 sightlines](home-sightlines.jpg) · [Individual rooms](home-details.jpg) · [Junction](junction.png) · [Independent inspection](independent.md)

## Reading the details

The four 3× crops use the native pixels of this 3840-pixel-wide Cycles render relative to the 1280-pixel reference width. These are the [bakery](bakery-3x.png), [apartment windows](windows-3x.png), [roof](roof-3x.png) and [crossings](crossings-3x.png). The web camera has its own closer sampling pass.

The camera and scale are unchanged from phase 1. Paris daylight is set to 17 June 2026 at 12:42 CEST. This architectural plate shows the active frontage without pedestrians or vehicles. Modelled display furniture, hinged leaves, shutters, curtains and flowers are present. They move to a separate geometry pass in the browser. The supplied fifth image was available inline. The comparison uses its manually measured outlines. The adjustable version accepts a local copy of the original on the reviewer's computer.

## What changed after inspection

* A shallow amber entrance lost the route through the shop. The new door has two glazed leaves, brass pulls and a transom, with the chequered floor visible between jambs. The relief lettering, canvas, individual loaves, racks and shop lights are separate Blender geometry or lights.
* The early upper floor had a missing wall, a fixed pane across the terrace entrance and eight difficult routes through furniture. The wall is enclosed, one 1.091 m panel slides and the routes in all 16 dwellings were retested at 0.21 m body radius. Added a layered planted edge, taller shrubs, dining furniture and individual balcony pots.
* Broke up the dark openings in the adjoining shops, adjusted lantern height, brought the foreground chimney back into view and removed cropped lamp tops. The exterior stone uses scanned surface variation, individually placed joints and small drainage stains.
* The new plate incorporates the service clearances at the florist, produce stand, café, mail route, bakery mat and hinges. The yield sign sits clear of the tactile paving. The sofa on the terrace supports the cushions. Folded linden leaves give the trees a finer silhouette. See [matched details before and after the review](revisions.jpg). The sightline check and swept paths were rerun on this model.

## Character studies

The [independent character inspection](character-study.md) covers the early [portraits](studies/heads.png), [bicycle](studies/cycle.png), [fitting corrections](fittings.jpg) and [full group](studies/cast-first.jpg). These studies use a separate neutral stage to check anatomy, tailoring and silhouette. They do not change the comparison camera. The reviewed models remain fully three-dimensional at every zoom level.

## Measurements

Each point in [rays.json](rays.json) is a ray from the fixed orthographic view through a window of one dwelling to a second, identified surface inside that dwelling. The 16 second hits range from 0.57 to 2.93 m beyond the glass. The lowest west window is seen through a gap in the foliage. This check is for the comparison state. A blind, person or wind-blown branch can later obscure a room.

The [swept paths](clearance.json) give at least 1.513 m of clear width along the continuous pedestrian routes with café seats, displays and the queue in place. The van retains 0.103 m to the kerb during reverse loading. [Visibility tests](visibility.json) check the two approaches at each crossing. A van in the bay can hide the eastern ramp from a driver at 6.4 m/s. The loading approach therefore uses 3.2 m/s, giving 4.8 m reaction and braking distance. These are geometric simulation checks on the estimated layout, with no claim of surveyed street dimensions or regulatory certification.

## Remaining differences

The east end climbs faster than in the illustration under the fixed projection. The front garden is visible and the top of the pavilion is cropped. Pan up to see the service roof. The paving and metalwork are cleaner than the reference and the deep reveals keep some interiors quite dark at noon. The detailed junction includes a yield line, loading paint and bicycle stands. Evaluate how the first two attract attention once the moving figures and vehicles are present.
