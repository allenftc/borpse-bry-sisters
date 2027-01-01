# World textures and models

Everything in `public/rpg/world/` is built by `tools/rpg-world/build_textures.py` from the sources below plus its own
procedural generators. Tree, rock and grass geometry, water, sky and weather are generated in code (`src/rpg/world/`).

| Source (npm package) | Licence | Used for |
| --- | --- | --- |
| `aframe-enviropacks` 0.10.0 (Poly Haven scans) | MIT package, CC0 scans | ground and building material sets |
| `@nice2dev/assets-2d` 1.2.0, `files/textures` (Poly Haven, ambientCG) | MIT package, CC0 scans | ground, concrete, stone and plank colour |
| `@dgreenheck/ez-tree` 1.1.0 | MIT (c) Dan Greenheck | bark, leaf, grass and flower images in `veg_c/veg_d` |
| `fitout-assets` 1.2.0 (per-model list in its LICENSES.md) | CC0-1.0 | some building material sets |
