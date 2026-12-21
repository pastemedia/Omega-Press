"""Check a Folio raster folder with Pillow. Optional dimensions are sheet inches."""
import json
from pathlib import Path
import sys

from PIL import Image

folder = Path(sys.argv[1])
manifest = json.loads((folder / "manifest.json").read_text(encoding="utf8"))
dpi = manifest["dpi"]
size = tuple(round(float(v) * dpi) for v in sys.argv[2:])
separated = manifest["device"] == "tiffsep1"
files = set(manifest["files"])
if manifest["device"] not in {"tiffsep1", "tiff32nc"} or manifest["count"] < 1:
    raise ValueError("Unknown device or empty job")
if files != {f.name for f in folder.glob("*.tif")}:
    raise ValueError("Folder and manifest disagree")
inks = ["(Cyan)", "(Magenta)", "(Yellow)", "(Black)"] if separated else [""]
for i in range(1, manifest["count"] + 1):
    for ink in inks:
        if f"sheet-{i:03d}{ink}.tif" not in files:
            raise ValueError(f"Missing sheet {i} {ink}")
# Read headers only. Permit large sheets for an explicitly supplied physical size.
if size and len(size) == 2 and min(size) > 0:
    Image.MAX_IMAGE_PIXELS = max(Image.MAX_IMAGE_PIXELS, size[0]*size[1])
for name in sorted(files):
    with Image.open(folder / name) as im:
        if im.format != "TIFF" or im.mode != ("1" if separated else "CMYK"):
            raise ValueError(f"Unexpected format or channels in {name}")
        if tuple(im.info.get("dpi", ())) != (dpi, dpi) or (size and im.size != size):
            raise ValueError(f"Unexpected resolution or dimensions in {name}")
        size = im.size
        print("PASS", name, im.mode, size, dpi, "dpi")
print("Header checks only. Confirm screening, dot shape, polarity and orientation with the press.")
