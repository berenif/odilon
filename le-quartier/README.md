# Le Quartier

[Open the window in Paris](https://berenif.github.io/odilon/le-quartier/)

A window above a fictional street in Paris IXᵉ. A baker opens the shutters below a garden terrace. On the other side of the crossing, a few tables overlook the avenue.

![A June morning in the rain, rendered from the Blender scene](review/06-browser/rain/crossing.png)

The 120 m street model, furniture, vehicles and rigged characters are built in Blender 4.3.2. The browser combines precomputed architectural lighting with a WebGL 2 scene. Both use the same fixed camera, street geometry, routes, clock and daily schedules.

## Explore the work

* [The plan, two roof studies and projection comparison](review/01-model/README.md)
* [Warm daylight architecture](review/02-architecture/warm-daylight.png) and [sixteen homes](review/02-architecture/home-sightlines.jpg)
* [Lighting through the day](review/03-light/README.md)
* [Thomas on his bicycle](review/04-street/studio/ride-v8.png) and [Yvette at the crossing](review/04-street/studio/yvette-v9.png)
* [Street movement](review/04-street/README.md) and [neighborhood life](review/05-life/README.md)
* [One minute of the street in Blender](review/06-browser/integrated.png) and [the rainy take](review/06-browser/rain/reopen.json)
* [Rebuild guide](docs/build.md) and [credits and licences](docs/credits.md)

## Run locally

This directory contains authoring tools, tests and review material. The [browser source and assets](../docs/le-quartier/) live directly in the Pages tree. Both Paris views use the same [NPC movement, clothing and prop logic](../docs/shared/npc/). See the [architecture guide](../references/paris-partage.md) for coordinate conventions and cross-view tests.

From the repository root, `npm run dev` serves both windows. Open `/le-quartier/` or `/`. Run `npm test` and `npm run build` there to check both views. From this directory, the following commands build just Le Quartier and verify all 40 native detail tiles and their compact versions.

```bash
npm run build
node tests/pages.mjs .. dist/files.json
```

Node.js 22.12 or later can generate both web editions without invoking Blender. Follow the [production steps](docs/build.md) to regenerate a tile or build a partial study.

```bash
node scripts/serve.mjs dist/site
```

Open `dist/Le-Quartier.html` directly for the self-contained edition. The clock follows Europe/Paris. Press **G** to select a time, weather, rendering quality or reduced motion. Drag to pan, scroll or pinch to zoom and press **0** to return to the opening view. On a touchscreen, tap once to reveal the controls.

The hosted edition uses [weather data by Open-Meteo](https://open-meteo.com/) for 48.87323° N, 2.33745° E. The file edition uses local simulated conditions. The [visual research](docs/paris-reference.md) records the references and [comparison notes](review/01-model/README.md) explain the manual trace from the supplied image. The original Rue Laffitte and Central Park views link here from their settings.

