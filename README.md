# Creative Playground

One home for experiments in image, sound, and interaction.

**Permanent folder:** `/Users/bryanabdul/Documents/ChatGPT/Creative Playground`

**Private GitHub:** https://github.com/modelcollapse/creative-playground

**Online Site address:** https://bryan-creative-playground.bryanabdul.chatgpt.site (restricted to your ChatGPT account).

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
| 001 | Sound test | Working RNBO 1.4.6 tone with frequency and level controls. See [build/export instructions](projects/001-sound-test/README.md). |

Project 001 includes a real RNBO Web Export at `projects/001-sound-test/export/patch.export.json` and its editable Max patch at `projects/001-sound-test/source/sound-test.maxpat`. Its 220 Hz tone, frequency/level controls, and Stop/navigation cleanup have been verified in the browser. Processing (Java) sketches can be adapted for the browser with p5.js.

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
  001-sound-test/
    index.html          RNBO controls and Max walkthrough
    audio.js            RNBO export loader and audio controls
    source/             Editable Max patch
    export/             RNBO Web Export and generated files
vendor/                 Local p5.js library, version notes, and license
scripts/serve.py         Local server
Start.command           Double-click to launch
AGENTS.md               Instructions that keep future work in this folder
```

All future project source, patch files, assets, and exports belong here. Project 000 works offline with the local p5.js library. Project 001 loads the RNBO runtime matching your export from Cycling ’74’s CDN and requires internet access. Generated previews and logs are ignored by Git.

## Add the next project

1. Create `projects/002-name/index.html` and keep that project's code and assets in its folder.
2. Add an entry to the `projects` array in `app.js`, using `id: "002"` and its page path.
3. Select it from the left menu. Its direct link will be `#002`.

Each experiment runs in its own iframe. Switching projects unloads the previous page, keeping p5 globals and audio isolated. Use p5 instance mode inside each project. RNBO projects should keep both the editable patch and web export inside their project folder and require a click to start audio.

## Save work to GitHub

```sh
git add .
git commit -m "Describe the change"
git push
```

The repository is private. The hosted Site is also restricted to your ChatGPT account.

## Online publishing

Hosting identity lives in `.openai/hosting.json`. Run `python3 scripts/build-site.py` to prepare `dist/` with only browser assets. Editable Max patches, notes, preview tools, and Git files are excluded from the hosted output. Publish through the Sites workflow using this same checkout. Deployment archives stay in the ignored `outputs/` folder.

After a new Max export, publish the updated site as well as saving the source to GitHub; GitHub pushes alone do not update the online Site.
