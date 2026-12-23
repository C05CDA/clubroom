# Acoustic data credits

All recordings are distributed separately from the program code. Each adaptation retains its respective license.

## Directional filters

D1.pcm and D2.pcm are adaptations of SADIE II, copyright 2018 University of York, [Apache License 2.0](Apache-2.0.txt). See [the project](https://www.york.ac.uk/sadie-project/database.html) and [Armstrong et al., 2018](https://doi.org/10.3390/app8112029). The [SOFA source files](https://sofacoustics.org/data/database/sadie/) are D1_48K_24bit_256tap_FIR_SOFA.sofa and D2_48K_24bit_256tap_FIR_SOFA.sofa. Changes include subsampling to a 5° × 15° grid, changing the azimuth convention, gain scaling and conversion to signed 16-bit little-endian PCM.

## Headphones

The filters in profiles.json are reformatted from the [AutoEq parametric EQ results](https://github.com/jaakkopasanen/AutoEq/tree/master/results/oratory1990/over-ear) based on measurements by oratory1990. Copyright 2018–2022 Jaakko Pasanen, [MIT license](AutoEq-LICENSE). No raw headphone measurements are included.

## Optional camera tracking

[MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker/web_js) is loaded on demand from jsDelivr and Google. It runs locally in the browser.
