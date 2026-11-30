# Creative Playground

Canonical project folder: `/Users/bryanabdul/Documents/ChatGPT/Creative Playground`.
Private GitHub repository: `https://github.com/modelcollapse/creative-playground`.

Keep all source files, future p5.js/Processing/RNBO projects, assets, notes, and exports inside this folder. Work in this checkout directly. Do not create parallel copies, worktrees, project folders, or artifacts elsewhere unless Bryan explicitly asks. Temporary verification output belongs in `.preview/` (ignored) or the operating system temporary directory.

This is intentionally a plain HTML/CSS/JavaScript website. Keep it simple. No build step or framework is needed. `index.html` is the main entry point, `app.js` is the project registry/menu, and each numbered experiment lives in `projects/NNN-name/` with its own `index.html`. The shell loads projects in an iframe so sketches and audio are isolated.

Start with `python3 scripts/serve.py --no-open` or double-click `Start.command` to open the browser. Project 000 also works by opening the root `index.html` directly. Keep the locally vendored p5.js library and its license together; see `vendor/README.md` for the exact version.

Future RNBO projects must use a real RNBO web export. Keep original Max/RNBO patch source and export files inside that project's folder. Start audio with an explicit user gesture; dispose audio resources when leaving the project. Processing (Java) sketches will need a browser-compatible port, usually p5.js, rather than running unmodified in a browser.

Verify desktop/mobile layout, navigation, project interaction, and browser errors after meaningful changes. Close temporary test tabs and stop test servers when verification is finished. Never close the user's own active sessions.
