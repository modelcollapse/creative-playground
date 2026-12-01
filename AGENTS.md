# Creative Playground

Canonical folder: `/Users/bryanabdul/Documents/ChatGPT/Creative Playground`.
Public GitHub: `https://github.com/modelcollapse/creative-playground`.

Keep all work here. Do not create copies or worktrees elsewhere. Temporary checks belong in ignored `.preview/`; deployment archives belong in ignored `outputs/`.

Keep the site minimal: plain HTML/CSS/JavaScript, a left project menu, and one iframe per numbered project. Register projects in `app.js`. Keep editable Max source and real RNBO exports beside their project. Audio starts on click and stops when leaving a project.

Keep one short README and required library licenses. Avoid tutorial panels, decorative copy, and extra documentation. Use `Start.command` locally and `scripts/build-site.py` for static deployment. GitHub Pages publishes on pushes to `main` via `.github/workflows/pages.yml`. The old private preview is recorded in `.openai/hosting.json`; leave it unchanged unless requested.

Verify changed behavior. Close owned test tabs/windows and stop test servers; leave the user's active Max documents open.
