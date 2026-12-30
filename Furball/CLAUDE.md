Unfinished work: more detail and own emblems on the models (branch furball-models). Not tested, not live.
- First run `node Furball/tools/make-jets.mjs` and `node Furball/tools/make-helis.mjs`: models are gzip-packed now (`unpacked` in core.js), the .jet and .heli files here are still the old raw kind and will not load.
- Jets: look finished (marks.js = the sheet of emblems, tools/fittings.mjs = small parts, planes.js paints them).
- Tanks: tank3d.js uses the new sheet; tools, cables, nets, flags and the places of the marks (J.marks) are in make-tanks.mjs. Never looked at yet: check that the shader compiles (WebGL and WebGPU) and where the marks sit.
- Still to do: small parts and marks for the helicopters, README rows for marks.js and fittings.mjs, tests, build, `node Furball/test.mjs`, push to main.
- After that: villages, roads, harbours, a lighthouse and wind turbines on the maps.
