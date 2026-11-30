# RNBO Web Export

This folder contains the real RNBO 1.4.6 export: `patch.export.json`, `patch.export.license`, and `dependencies.json`. Keep these files together.

To update it, open `../source/sound-test.maxpat` in Max, then open its RNBO patcher and choose Export sidebar → Source Code → Web Export. Set Output Directory to this folder and File Name to `patch.export.json`, then export. Click **Reload export** on the website afterward.

The patch exposes the top-level parameters `frequency` and `gain`, with stereo `out~ 1` / `out~ 2`. It uses no samples or microphone. The website loads the matching official RNBO runtime version.
