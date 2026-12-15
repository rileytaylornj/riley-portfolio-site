# Third-party asset licenses

All models were taken from the Khronos glTF-Sample-Assets repository (glTF-Binary variants),
then optimized with glTF-Transform 4.5 (textures resized to max 1024px and re-encoded as WebP q85,
geometry quantized with KHR_mesh_quantization; skull also simplified to ~25% triangles).
Optimization does not change the license. CC-BY-4.0 assets REQUIRE attribution (credit line on the site, e.g. in a footer/credits panel).

## Environment maps (assets/env/)

| File | Source | Author | License |
|---|---|---|---|
| apartment.exr | npm @pmndrs/assets@1.7.0 `hdri/apartment.exr` (512px DWAB EXR of Poly Haven "lebombo") | Greg Zaal / Poly Haven, packaged by pmndrs | CC0-1.0 |
| night.exr | npm @pmndrs/assets@1.7.0 `hdri/night.exr` (512px EXR of Poly Haven "dikhololo_night") | Poly Haven, packaged by pmndrs | CC0-1.0 |
| studio.exr | npm @pmndrs/assets@1.7.0 `hdri/studio.exr` (512px EXR of Poly Haven "studio_small_03") | Poly Haven, packaged by pmndrs | CC0-1.0 |
| moonless_golf_1k.hdr | https://github.com/mrdoob/three.js/blob/r170/examples/textures/equirectangular/moonless_golf_1k.hdr (Poly Haven "moonless_golf") | Greg Zaal / Poly Haven | CC0-1.0 |

(Poly Haven source names for the pmndrs files follow the drei Environment preset mapping; the package itself is CC0 — see its LICENSE.)

## Models (assets/models/)

| File | Source | Author / owner | License |
|---|---|---|---|
| sheen-chair.glb | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/SheenChair | Eric Chadwick, Wayfair LLC | CC0-1.0 |
| chair-damask.glb | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ChairDamaskPurplegold | Eric Chadwick, Wayfair | CC-BY-4.0 |
| velvet-sofa.glb | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/GlamVelvetSofa | Eric Chadwick, Wayfair LLC | CC-BY-4.0 |
| wood-leather-sofa.glb | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/SheenWoodLeatherSofa | Original asset: Fran Calvente (CC0-1.0); improvements: Eric Chadwick, Darmstadt Graphics Group GmbH (CC-BY-4.0) | CC-BY-4.0 (+CC0 base) |
| floor-lamp.glb | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/LightsPunctualLamp | DGG (Darmstadt Graphics Group GmbH) | CC-BY-4.0 |
| iridescence-lamp.glb | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/IridescenceLamp | Eric Chadwick, Wayfair LLC | CC-BY-4.0 |
| barn-lamp.glb | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/AnisotropyBarnLamp | Eric Chadwick, Wayfair LLC (Copyright 2023) | CC-BY-4.0 |
| hurricane-candle.glb | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/GlassHurricaneCandleHolder | Eric Chadwick, Wayfair LLC (contains Khronos/glTF logo marks on the candle texture — trademarks, not licensed for reuse as branding) | CC-BY-4.0 |
| vase-flowers.glb | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/GlassVaseFlowers | Glass vase: Eric Chadwick; flowers: Rico Cilliers | CC0-1.0 |
| potted-plant.glb | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/DiffuseTransmissionPlant | Original asset: Rico Cilliers (CC0-1.0); materials & animation: Eric Chadwick, Darmstadt Graphics Group GmbH (CC-BY-4.0) | CC-BY-4.0 (+CC0 base) |
| teacup.glb | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/DiffuseTransmissionTeacup | Poly Haven and Eric Chadwick | CC0-1.0 |
| skull.glb | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ScatteringSkull | Vladimir Petkovic | CC0-1.0 |
| antique-camera.glb | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/AntiqueCamera | Maximillan Kamps, UX3D (UX3D logo is a non-copyrightable mark) | CC0-1.0 |

## Suggested credit line (covers all CC-BY items)

3D models: "Glam Velvet Sofa", "Chair Damask Purplegold", "Iridescence Lamp", "Anisotropy Barn Lamp", "Glass Hurricane Candle Holder" by Eric Chadwick / Wayfair LLC;
"Sheen Wood Leather Sofa" and "Diffuse Transmission Plant" by Eric Chadwick / Darmstadt Graphics Group (based on CC0 originals by Fran Calvente and Rico Cilliers);
"Lights Punctual Lamp" by DGG — all CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), via KhronosGroup/glTF-Sample-Assets, resized/recompressed.
HDRIs: Poly Haven (CC0).

## Audio (assets/audio/)

| File | Source | Author | License |
|---|---|---|---|
| rain-window.mp3 | https://freesound.org/people/nicoproson/sounds/648529/ ("RAIN on glass window.wav", light rain on a glass window, recorded indoors) | nicoproson | CC0-1.0 |

Edited for the site: a steady 56 s section (1:04 to 2:00) was high-passed at 90 Hz, low-passed at 12.5 kHz, given a 4 s equal-power crossfade at the loop point, padded with 0.25 s of wrap-around audio at each end, normalized to -1 dBFS and encoded as 96 kbps stereo MP3 (~660 KB). It is fetched only when the visitor turns sound on.
