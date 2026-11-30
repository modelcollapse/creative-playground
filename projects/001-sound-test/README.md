# 001 — RNBO sound test

This project includes the editable patch in `source/sound-test.maxpat` and its real RNBO 1.4.6 Web Export in `export/patch.export.json`. The browser plays the exported RNBO oscillator. Its 220 Hz output, Frequency and Level controls, Stop, restart, and navigation cleanup have been verified.

The steps below show how the patch was built and how to export it again. If the export is removed, the page shows **Waiting for Max export**.

## Build in Max

1. Make a new Max patch. Create an object named `rnbo~` and double-click it.
2. Inside that RNBO patcher, create these six objects:

```text
param frequency @min 50 @max 2000 @value 220
cycle~
param gain @min 0 @max 0.2 @value 0.05
*~
out~ 1
out~ 2
```

3. Connect the **left outlet** of the frequency param to the **left inlet** of `cycle~`.
4. Connect the **left outlet** of `cycle~` to the **left inlet** of `*~`.
5. Connect the **left outlet** of the gain param to the **right inlet** of `*~`.
6. Connect the output of `*~` to both `out~ 1` and `out~ 2`.

```text
[param frequency @min 50 @max 2000 @value 220]
                    |
                [cycle~]
                    |
                 [*~] <--- [param gain @min 0 @max 0.2 @value 0.05]
                  / \
          [out~ 1] [out~ 2]
```

`param` exposes the controls to the web page. Keep their exact names `frequency` and `gain`, at the top level inside RNBO. Use normal `param` for this first patch, not `param~`.

Save the parent Max patch as:

```text
/Users/bryanabdul/Documents/ChatGPT/Creative Playground/projects/001-sound-test/source/sound-test.maxpat
```

To audition in Max, return to the parent patcher and connect the two signal outlets of `rnbo~` to the left and right inlets of `ezdac~`. Lock the patch and click `ezdac~` to enable audio. The gain default is 0.05. Turn Max audio off after checking it, so you can tell which sound comes from the website.

## Export

Inside the RNBO patcher, open its **Export sidebar**. Under **Source Code**, select **Web Export**.

- **Output Directory:** `/Users/bryanabdul/Documents/ChatGPT/Creative Playground/projects/001-sound-test/export`
- **File Name:** `patch.export.json`
- No samples or polyphony are required; leave polyphony disabled for this mono voice.

Run the export and keep all generated files together. A normal Max Save or a `.maxpat` is not the web export. Export again whenever you change the RNBO patch.

## Play on the website

1. Double-click the root `Start.command` to serve the site on localhost. RNBO needs the server; opening `index.html` directly will not work for this project.
2. Select **001 — Sound test** in the left menu.
3. Click **Reload export**. The page loads the export and its matching RNBO runtime from Cycling ’74's CDN, so internet access is needed.
4. Click **Start sound**, then change Frequency and Level. Click **Stop** to silence it.

Leaving the project stops its audio. No microphone or audio input is used.

## References

- https://rnbo.cycling74.com/learn/using-parameters
- https://rnbo.cycling74.com/learn/exporting-to-the-web-export-target
- https://rnbo.cycling74.com/learn/loading-a-rnbo-device-in-the-browser-js
- https://github.com/Cycling74/rnbo.example.webpage
