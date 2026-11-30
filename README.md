# Creative Playground

- Folder: `/Users/bryanabdul/Documents/ChatGPT/Creative Playground`
- GitHub: https://github.com/modelcollapse/creative-playground (private)
- Website: https://bryan-creative-playground.bryanabdul.chatgpt.site (private)

Double-click `Start.command` to run locally. Select a project from the left menu.

- `000-test`: p5.js sketch.
- `001-sound-test`: RNBO tone. Editable Max patch: `projects/001-sound-test/source/sound-test.maxpat`.

After editing the Max patch, use **RNBO → Web Export** into `projects/001-sound-test/export`, with filename `patch.export.json`. Refresh the website after publishing the updated export.

Add future numbered projects under `projects/` and register them in `app.js`.

`python3 scripts/build-site.py` prepares the browser assets for Sites publishing. Hosting configuration is in `.openai/hosting.json`. Keep build outputs out of Git; push source updates to GitHub and publish through the existing Sites project.

p5.js 1.11.11 is vendored unmodified from npm. Keep its LGPL license and the generated RNBO export license.
