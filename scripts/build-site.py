#!/usr/bin/env python3
"""Copy only the browser runtime assets into dist for static hosting."""
from pathlib import Path
import shutil
import hashlib
import re

root = Path(__file__).resolve().parent.parent
output = root / "dist"
assets = [
    "index.html", "styles.css", "app.js", "favicon.svg",
    "vendor/p5.min.js", "vendor/p5-LICENSE.txt",
    "projects/000-test/index.html", "projects/000-test/style.css", "projects/000-test/sketch.js",
    "projects/001-sound-test/index.html", "projects/001-sound-test/style.css", "projects/001-sound-test/audio.js",
    "projects/001-sound-test/export/patch.export.json",
    "projects/001-sound-test/export/patch.export.license",
    "projects/002-sound-lines/index.html", "projects/002-sound-lines/style.css", "projects/002-sound-lines/sketch.js",
    "projects/002-sound-lines/patch.export.json",
    "projects/002-sound-lines/patch.export.license",
    "projects/003-relationships/index.html", "projects/003-relationships/style.css",
    "projects/003-relationships/audio.js", "projects/003-relationships/analysis-worklet.js",
    "projects/003-relationships/sketch.js", "projects/003-relationships/patch.export.json",
    "projects/003-relationships/patch.export.license",
    "projects/004-resonance/index.html", "projects/004-resonance/style.css",
    "projects/004-resonance/audio.js", "projects/004-resonance/field.js", "projects/004-resonance/sketch.js",
    "projects/004-resonance/sand.js", "projects/004-resonance/sand-worker.js",
    "projects/004-resonance/patch.export.json", "projects/004-resonance/patch.export.license",
]
for asset in assets:
    if not (root / asset).is_file():
        raise SystemExit(f"Missing site asset: {asset}")
if output.exists():
    shutil.rmtree(output)
for asset in assets:
    target = output / asset
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(root / asset, target)
# A shared content version also reaches the audio worklet through audio.js.
version = hashlib.sha256(b"".join((root / asset).read_bytes() for asset in assets)).hexdigest()[:12]
for page in output.rglob("*.html"):
    text = re.sub(r'\b(src|href)="([^"?]+\.(?:js|css))"', lambda match: f'{match[1]}="{match[2]}?v={version}"', page.read_text())
    page.write_text(text)
print(f"Prepared {len(assets)} browser assets in {output}")
