# BuildGen Anime – web demo

Build Victorian houses and streets in a painted anime look, then fill a whole city with them, right in the browser.
The generator core is C++ compiled to WebAssembly; the city is drawn with three.js on WebGPU (WebGL 2 where WebGPU is missing).

**Open it: https://siven-samuel.github.io/buildgen-anime/**
(sample city only: https://siven-samuel.github.io/buildgen-anime/city.html?sample=1)

The code and models of BuildGen in this repository are published only to run this demo. All rights reserved; they may not be copied, extracted or reused. Third-party libraries and fonts in `lib/` keep their own licenses (see the `LICENSE` files there).

The walk of the townspeople is derived from the [100STYLE dataset](https://zenodo.org/records/8127870) by Ian Mason, Sebastian Starke and Taku Komura, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); changes are listed in `data/gait_LICENSE.txt`.
