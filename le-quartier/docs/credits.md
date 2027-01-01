# Provenance and third-party rights

## Scene and comparisons

The street, buildings, interiors, roof, plants, food, personal effects, costumes, vehicles, poses and rendering programs were authored for Le Quartier. The street is fictional. The dimensions are estimates for this model. The real-world photographs linked in [Paris field references](paris-reference.md) were studied for construction and material details. No photographs of these buildings were mapped onto the model.

The user's fifth reviewed street image and cyclist detail informed visual comparison. The line drawing in the review materials records manually observed positions in the inline street image. The comparison pages allow local alignment against a file supplied by the viewer. Those pages are separate from the simulation. [Odilon](https://github.com/berenif/odilon) informed the fixed camera and precomputed light approach. Its code, art and sounds are outside this distribution.

## Texture sources

[Poly Haven](https://polyhaven.com/license) distributes these surface scans under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The source images are included in the Blender project. The [texture record](../model/textures/sources.json) gives the individual source URLs, authors, metric sample dimensions, file sizes and checksums. The scan detail is blended into authored stone, pavement, timber and bark shaders.

| Scan | Artist |
| --- | --- |
| [Clean asphalt](https://polyhaven.com/a/clean_asphalt) | Dimitrios Savva |
| [Asphalt 02](https://polyhaven.com/a/asphalt_02) | Rob Tuytel |
| [Bark platanus](https://polyhaven.com/a/bark_platanus) | Dimitrios Savva |
| [Plastered wall](https://polyhaven.com/a/plastered_wall) | Amal Kumar |
| [Grey plaster 02](https://polyhaven.com/a/grey_plaster_02) | Rob Tuytel |
| [White plaster 02](https://polyhaven.com/a/white_plaster_02) | Rob Tuytel |
| [Smooth concrete floor](https://polyhaven.com/a/smooth_concrete_floor) | Dimitrios Savva |
| [Concrete floor](https://polyhaven.com/a/concrete_floor) | eye-candy.xyz |
| [Rosewood veneer 02](https://polyhaven.com/a/rosewood_veneer_02) | Jenelle van Heerden |

## Figure anatomy

The base topology of the head and hand comes from **Dan Ulrich**, Blender Studio, [Human Base Meshes](https://studio.blender.org/characters/human-base-meshes-v1/), CC0 1.0. Both the individual assets and the bundle README identify the meshes as CC0. The archive's separate Rain rig is not included. The two data blocks are `GEO-head_animation_realistic` (3,242 vertices) and `Hand  - Realistic` (831 vertices). [anatomy.py](../scripts/anatomy.py) reads only those meshes to create the supplied [base data](../model/anatomy.npz). The model scripts reshape faces, curl hands, paint skin and build eyes, hair, hats, clothing, accessories and the remaining anatomy.

[Source archive v1.4.1](https://mirrors.ocf.berkeley.edu/blender/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip) has SHA-256 `811f43accbb31a88266d932f8f5563b2d13586fca0ba2693aad1f5fe582b3515`. It is only needed to repeat extraction.

## Typography

Editable shop lettering uses the Liberation family. Digitized data © 2010 Google Corporation. © 2012 Red Hat, Inc. Reserved font names include Liberation. The [full SIL Open Font License 1.1 and notices](Liberation-OFL.txt) accompany packed fonts. The web controls use system fonts.

## Weather

Weather data by [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Observations are reduced to local temperature, clouds, wind, precipitation and related conditions, cached, blended and used to drive a visual interpretation. The offline simulation uses local synthetic conditions. Consult the [provider's terms](https://open-meteo.com/en/terms) when choosing a service plan for a public installation.

