#!/usr/bin/env python3
"""Produce small local WebP previews of the already-attributed demo photographs."""
import json
from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parent
target = root.parent.parent.parent / "frontend" / "public" / "demo-thumbs"
target.mkdir(parents=True, exist_ok=True)
for photo in json.loads((root / "photos.json").read_text()):
    source = Image.open(root / "photos" / photo["file"])
    image = ImageOps.exif_transpose(source).convert("RGB")
    image.thumbnail((560, 420), Image.Resampling.LANCZOS)
    image.save(target / photo["file"].replace(".jpg", ".webp"), "WEBP", quality=74, method=6)
print(f"Prepared {len(list(target.glob('*.webp')))} licensed demo thumbnails.")
