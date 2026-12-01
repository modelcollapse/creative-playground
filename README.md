# Creative Playground

- Folder: `/Users/bryanabdul/Documents/ChatGPT/Creative Playground`
- GitHub: https://github.com/modelcollapse/creative-playground (public)
- Website: https://modelcollapse.github.io/creative-playground/

Double-click `Start.command` to run locally. Select a project from the left menu.

- `000-test`: p5.js sketch.
- `001-sound-test`: RNBO tone. Editable Max patch: `projects/001-sound-test/source/sound-test.maxpat`.
- `002-sound-lines`: the line sketch reacts to the same RNBO tone, using its real waveform, level, and pitch. Its export is `projects/002-sound-lines/patch.export.json`.
- `003-relationships`: two RNBO tones reveal frequency ratios, phase, and beats. Editable Max patch: `projects/003-relationships/source/relationships.maxpat`.
- `004-resonance`: a pure RNBO tone excites an idealized square plate, with contour lines and grains. Frequency covers 22–1,408 Hz on a logarithmic slider; the Hz field tunes in 0.1 Hz steps, and Snap selects the 34 modeled resonances. Editing the Hz field turns Snap off. Drag the exciter or use arrow keys; Shift + arrows moves further. The Grains slider sets up to 20,000 particles without resetting the existing pattern. Grain size scales the drawn and physical radius from 0.5× to 4×; larger grains reduce the maximum count to keep contacts stable and mobile performance smooth. Grains use gravity, ballistic hops, friction, and inelastic grain contacts, driven by averaged vibration energy rather than a nodal attraction. This reduced model does not resolve each audio-rate plate impact or grain shape. Physics runs in a worker; the contours stay fixed at unchanged settings. Retuning while stopped does not rearrange grains. Editable Max tone source: `projects/004-resonance/source/resonance.maxpat`.

After editing the Max patch, use **RNBO → Web Export** where that project’s `patch.export.json` is stored, with filename `patch.export.json`. Refresh the website after publishing the updated export.

Add future numbered projects under `projects/` and register them in `app.js`.

`python3 scripts/build-site.py` prepares the browser assets. GitHub Pages publishes them automatically on each push to `main`, using `.github/workflows/pages.yml`. Keep build outputs out of Git.

p5.js 1.11.11 is vendored unmodified from npm. Keep its LGPL license and the generated RNBO export license.
