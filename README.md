# Creative Playground

One home for experiments in image, sound, and interaction.

**Permanent folder:** `/Users/bryanabdul/Documents/ChatGPT/Creative Playground`

**Private GitHub:** https://github.com/modelcollapse/creative-playground

## Open it

Double-click **Start.command** in this folder. It starts a local web server and opens the site in your browser. Keep that Terminal window open while using the site; press Control-C to stop it.

Or run:

```sh
cd "/Users/bryanabdul/Documents/ChatGPT/Creative Playground"
python3 scripts/serve.py
```

The default address is http://127.0.0.1:8000/. If that port is busy, use `python3 scripts/serve.py --port 8001`.

For the current test you can also double-click **index.html**. Use the local server for future RNBO exports and projects that load files. Python 3 is required for the server; no npm install or build is needed.

## Projects

| ID | Project | Status |
| --- | --- | --- |
| 000 | Test | Interactive p5.js line sculpture. Move to bend it, click/tap to change colour, pause/play, and reset. |

RNBO is a future integration. No RNBO patch has been exported or connected yet. Processing (Java) sketches can be adapted for the browser with p5.js.

## Where things go

```text
index.html              Main page, with the left project menu
styles.css              Main page styles
app.js                  Numbered project registry and selection
projects/
  000-test/
    index.html          Self-contained experiment
    sketch.js           p5.js drawing and interactions
    style.css           Project styles
vendor/                 Local p5.js library, version notes, and license
scripts/serve.py         Local server
Start.command           Double-click to launch
AGENTS.md               Instructions that keep future work in this folder
```

All future project source, patch files, assets, and exports belong here. There are no runtime CDN dependencies. Generated previews and logs are ignored by Git.

## Add project 001

1. Create `projects/001-name/index.html` and keep that project's code and assets in its folder.
2. Add an entry to the `projects` array in `app.js`, using `id: "001"` and its page path.
3. Select it from the left menu. Its direct link will be `#001`.

Each experiment runs in its own iframe. Switching projects unloads the previous page, keeping p5 globals and audio isolated. Use p5 instance mode inside each project. Future RNBO projects should keep both the editable patch and web export inside their project folder and require a click to start audio.

## Save work to GitHub

```sh
git add .
git commit -m "Describe the change"
git push
```

The repository is private. A public website has not been deployed.
