# 01   Urban model

[Recessed](recessed.png) · [Flush](flush.png) · [Dimensioned plan](dimensioned-plan.png) · [Overlay](overlay.png) · [Paired study](comparison.jpg) · [Adjustable comparison](compare.html)

The two Cycles studies share an orthographic camera, light, streets and neighboring parcels. They include neutral proxy panes, tree volumes and furniture. The threshold is (0, 0, 0), at pixel (576, 439) of 1280 × 720. The origin of the screen is top left. The projection uses a 45.255 m horizontal aperture, a 45° grid diagonal and a 35.26° depression. The site in the plan is an invented 120 m square near rue Laffitte. Its north orientation is a design choice.

The uploaded image was visible inline, without a file mounted in the workspace. The orange lines in these reviews are manually traced features from that fifth view. The paired studies use the trace on the left. To compare the original pixels directly, open the adjustable comparison and select the image locally. It stays in the review page. Neither the trace nor a reference image is an input to the scene or delivered simulation.

## Decision

Use the recessed fourth floor. The front terrace at 12.50 m lands at (602, 150.3). A flush fourth floor moves that silhouette to y = 84.2 and removes the terrace. The pavilion keeps four visible front and return bays. Height estimates use a 3.92 m retail floor with transoms, three 2.86 m rises and 2.82 m for the glazed upper storey. A 1.77 m double door projects to 50 pixels at the chamfer, a 1.73 m adult to 40 pixels of vertical rise. The 8.30 m avenue fits two 4.15 m lanes, with a central buffer represented by the marking. The side street is one-way towards the avenue. Its 5.40 m width permits a 2.08 m loading strip and 3.32 m passing lane.

## Independent check and changes

An independent architectural reviewer opened the Blender 4.3.2 recessed file, checked the camera and traced all 16 proposed lines of sight. They reached the correct storey mesh in the first massing. That test does not establish a clear view of finished rooms. Repeat it with glazing, planting and furniture.

- The original foreground tree hid the avenue stripes. Shifted it to the back of the promenade. Moved the café tree, lamp and frontage to free the other crossing. Repositioned the side crossing by 0.50 m.
- The upper chamfer was a blank 110-pixel stone face. Introduced a recessed bay across most of its width, keeping a narrow return pier. Separated the café pavilion from the bakery.
- Shifted the near mansards 2.62 m closer and the bench, lamp and nearest tree onto the measured positions. Both crossings and the approach to the café are now visible. The final ornament, roof garden and foliage need a second check.

## Residuals

See [measurements](landmarks.json) and [camera cross-check](projection.json). The two projected curb directions have absolute slope sin(35.26°) ≈ 0.577. Parts of the illustration have a much shallower slope. The east wall return projects 65.7 pixels above the traced corner. Moving the wall onto the exact ray would put the shops 1.75 m from the curb before displays, lamp or trees. The design keeps 4.72 m. The terrace rail at the east end also rises out of frame sooner. No anisotropic stretch, camera tilt or independent image shifts were used.
