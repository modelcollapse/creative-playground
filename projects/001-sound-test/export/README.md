# RNBO Web Export goes here

Inside the RNBO patcher, open Export sidebar → Source Code → Web Export.

Set Output Directory to this folder and File Name to `patch.export.json`, then export. Keep any generated `dependencies.json` and license files here as well.

The test uses no samples. It requires the top-level parameters `frequency` and `gain` and stereo `out~ 1` / `out~ 2`. The website reads the RNBO version from the export and loads the matching official runtime.

There is intentionally no placeholder JSON: the page becomes playable after a real export is saved here. Click **Reload export** after exporting.
