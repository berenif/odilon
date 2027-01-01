# 06   One corner, two views

[Blender comparison](integrated.png) · [Browser comparison](../07-release/01-framing/corner.png) · [Open the window in Paris time](../../dist/Le-Quartier.html) · [June daylight](../../dist/Le-Quartier.html?review&take=reference)

## At the window

The first frame of [the Blender scene](../../build/Le-Quartier.blend) is Wednesday 17 June 2026 at 12.42 CEST. The browser uses that instant when you choose **G → Manual → June daylight**. With reduced motion off, the scene starts to move. The [street replays](../04-street/README.md) and [home and shop replays](../05-life/README.md) are starting points in that same simulation.

* Drag or use the arrow keys to look around. The camera moves parallel to the image plane. Scroll or pinch to zoom from 1× to 3×. Use **0** for the opening framing.
* Press **G** for date, time, weather, detail and motion. A brief tap reveals the two corner buttons on a touch screen. Tap the reset arrow to return to the bakery or the sliders for settings.
* Live mode follows Paris time. Manual times are interpreted in Europe/Paris. For a clock reading during the repeated hour in autumn the menu distinguishes the two instants. On a device preferring reduced motion the view is stationary. You can still change its date, weather and crop.
* The standalone document contains the scripts, worker, compressed meshes and lighting assets. Open it from disk without a server. It uses local weather. Over HTTP or HTTPS, the static site checks [Open-Meteo](https://open-meteo.com/) at 48.87323° N, 2.33745° E, independent of the viewer's location.

The weather cache retains eight hours of observation history. A new observation blends in over 110 seconds. A report more than 78 minutes old fades back to locally computed conditions by 126 minutes. The surface wetness responds over time. Changes to live demand use reports available 28 minutes before departure. A walker already on a crossing keeps their journey. The shop calendar and resident timetables are editable in [calendar.json](../../assets/calendar.json).

## At the workbench

The [assembly log](assembly.json) identifies the source calendar, cast and geometry. Open the file with Blender 4.3.2 and switch to camera view. Use the timeline markers to inspect the cyclist approaching the crossing, coming to a stop and setting off. **07 · Vie quotidienne** contains the people, vehicles and props in the minute. Enable a rig in the Outliner before editing its bones. **09 · Atelier des habitants** holds the rest meshes and rigs. **09 · Circulations (hors rendu)** holds the world-space route splines.

The timeline stores 24 poses a second. Individual transforms, lights, cloth shape keys, branch motion and weather nodes remain editable in Blender. The Text Editor contains the manifest, calendar and a short guide. To create another time of day or change the weather, generate a fresh take with [the production commands](../../docs/build.md). The browser continues to calculate trips and activities as time advances.

[Reopening checks](reopen.json) load the saved file into a fresh Blender process with script execution disabled. They compare actor and prop matrices, doors, shutters, canopies, curtains, lights, selected leaf and fabric vertices, camera landmarks and route splines to the shared time samples. The script checks embedded image and font data. It flags external libraries and missing files.

[Rain on the crossing](rain/crossing.png) uses Tuesday 16 June 2026 at 10.25.30 CEST. In [this take](rain/assembly.json), the survey of roofs, awnings and tree crowns clips moving streaks. Polished wet areas and darker diffuse materials respond to the estimated water on the paving. [Nine independent frame evaluations](rain/reopen.json) verify the moving rain geometry, lighting cues and articulated poses.

## Comparing the pictures

The Blender renders trace rays through the modeled street with the cast present. The browser combines separately lit architectural passes with articulated geometry and a fitted set of light and visibility textures. Soft shadows near a person, reflections, partially transparent surfaces, small areas of mixed sun and shade, and light bounced by a moving object can differ. The projected coordinates are shared. [The registered comparison](../07-release/01-framing/compare.html) can show the supplied image locally over the result.

The [earlier integration](before/integrated.png) records the first plate before adjustments to the bakery entrance and active light circuits. Its [saved poses](before/reopen.json) remain as a record of what was tested in that revision.

