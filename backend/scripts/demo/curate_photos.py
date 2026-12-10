#!/usr/bin/env python3
"""Replace irrelevant search hits with individually reviewed Commons photographs."""
import hashlib
import html
import io
import json
import re
import urllib.parse
import urllib.request
from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parent
manifest_file = root / "photos.json"
photos = json.loads(manifest_file.read_text())
remove = {"leaks-02.jpg", "leaks-03.jpg", "supply-02.jpg", "supply-03.jpg", "infrastructure-02.jpg", "infrastructure-03.jpg"}
photos = [p for p in photos if p["file"] not in remove]
curated = [
    ("leaks", "leaks-02.jpg", "File:Burst pipe in Long Eaton.jpg"),
    ("leaks", "leaks-03.jpg", "File:Peacock Street water main break 984.jpg"),
    ("supply", "supply-02.jpg", "File:Water scarcity hit Mbale district.jpg"),
    ("infrastructure", "infrastructure-03.jpg", "File:A water damaged public house wall in Broadstairs Kent England.jpg")
]
for category, name, title in curated:
    params = {"action": "query", "titles": title, "prop": "imageinfo",
              "iiprop": "url|size|mime|extmetadata", "iiurlwidth": 1280, "format": "json"}
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": "BalaghMRU-demo-photographs/1.0"})
    with urllib.request.urlopen(req, timeout=30) as response:
        page = next(iter(json.load(response)["query"]["pages"].values()))
    info = page["imageinfo"][0]
    meta = info["extmetadata"]
    license_name = meta.get("LicenseShortName", {}).get("value", "")
    if info.get("mime") != "image/jpeg" or license_name not in {"CC0", "Public domain", "CC BY 4.0", "CC BY-SA 4.0", "CC BY 3.0", "CC BY-SA 3.0"}:
        raise RuntimeError(f"Unacceptable media or license for {title}")
    req = urllib.request.Request(info["thumburl"], headers={"User-Agent": "BalaghMRU-demo-photographs/1.0"})
    with urllib.request.urlopen(req, timeout=35) as response:
        image = ImageOps.exif_transpose(Image.open(io.BytesIO(response.read()))).convert("RGB")
    image.thumbnail((1280, 1280), Image.Resampling.LANCZOS)
    path = root / "photos" / name
    image.save(path, "JPEG", quality=85, optimize=True, progressive=True)
    artist = html.unescape(re.sub(r"<[^>]*>", "", meta.get("Artist", {}).get("value", ""))).strip()
    photos.append({"category": category, "file": name, "title": title, "source": info["descriptionurl"],
                   "artist": artist, "license": license_name,
                   "license_url": meta.get("LicenseUrl", {}).get("value", ""),
                   "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                   "width": image.width, "height": image.height})
    print(f"Reviewed: {name} — {title}")
for name in remove - {name for _, name, _ in curated}:
    (root / "photos" / name).unlink(missing_ok=True)
photos.sort(key=lambda item: item["file"])
manifest_file.write_text(json.dumps(photos, indent=2, ensure_ascii=False) + "\n")
print(f"Curated {len(photos)} distinct licensed photographs.")
