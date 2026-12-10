#!/usr/bin/env python3
"""Download and optimize licensed *illustrative* civic photos from Wikimedia Commons.

Requires Pillow (`python3 -m pip install Pillow`). Never treats an illustrative
photograph as evidence of the fictional Mauritanian location.
"""
import hashlib
import html
import io
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "photos"
OUT.mkdir(exist_ok=True)
SEARCHES = {
    "roads": ["pothole road street", "damaged asphalt road"],
    "waste": ["garbage dumped street", "roadside litter trash"],
    "leaks": ["water pipe leaking street", "burst water pipe road"],
    "supply": ["dry water tap", "water supply jerrycans"],
    "lighting": ["streetlight lamp road night", "street lamp unlit"],
    "drainage": ["flooded road rain", "storm drain blockage"],
    "sidewalks": ["broken sidewalk pavement", "damaged footpath sidewalk"],
    "infrastructure": ["damaged public building facade", "broken street infrastructure"]
}
LICENSES = {"CC0", "Public domain", "CC BY 4.0", "CC BY-SA 4.0", "CC BY 3.0", "CC BY-SA 3.0"}
SKIP = re.compile(r"logo|diagram|icon|illustration|cartoon|map|signage|screenshot|vector|drawing|before.after", re.I)
HEADERS = {"User-Agent": "BalaghMRU-demo-photographs/1.0 (Wikimedia Commons licensed civic demo)"}
manifest = []
seen = set()

def request(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=35) as response:
        return response.read()

def plain(value):
    return html.unescape(re.sub(r"<[^>]*>", "", value or "")).strip()

for category, queries in SEARCHES.items():
    selected = 0
    for query in queries:
        params = {"action": "query", "generator": "search", "gsrsearch": query, "gsrnamespace": 6,
                  "gsrlimit": 35, "prop": "imageinfo", "iiprop": "url|size|mime|extmetadata",
                  "iiurlwidth": 1280, "format": "json"}
        endpoint = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
        try:
            result = json.loads(request(endpoint))
        except Exception as error:
            print(f"Search failed for {query}: {error}")
            continue
        pages = sorted(result.get("query", {}).get("pages", {}).values(), key=lambda page: page.get("index", 999))
        for page in pages:
            if selected >= 3:
                break
            info = (page.get("imageinfo") or [{}])[0]
            metadata = info.get("extmetadata") or {}
            title = page["title"]
            license_name = metadata.get("LicenseShortName", {}).get("value", "")
            if (page["pageid"] in seen or SKIP.search(title) or info.get("mime") != "image/jpeg"
                    or info.get("width", 0) < 1100 or info.get("height", 0) < 650
                    or license_name not in LICENSES or not info.get("thumburl")):
                continue
            try:
                raw = request(info["thumburl"])
                image = Image.open(io.BytesIO(raw))
                image.load()
                if image.width < 900 or image.height < 600:
                    continue
                # Preserve the scene: contain within a card-friendly maximum, no fabricated content.
                image = ImageOps.exif_transpose(image).convert("RGB")
                image.thumbnail((1280, 1280), Image.Resampling.LANCZOS)
                name = f"{category}-{selected + 1:02}.jpg"
                target = OUT / name
                image.save(target, "JPEG", quality=85, optimize=True, progressive=True)
                if target.stat().st_size > 5 * 1024 * 1024:
                    target.unlink()
                    continue
                seen.add(page["pageid"])
                manifest.append({"category": category, "file": name, "title": title,
                                 "source": info["descriptionurl"], "artist": plain(metadata.get("Artist", {}).get("value", "")),
                                 "license": license_name, "license_url": metadata.get("LicenseUrl", {}).get("value", ""),
                                 "sha256": hashlib.sha256(target.read_bytes()).hexdigest(),
                                 "width": image.width, "height": image.height})
                selected += 1
                print(f"{name}: {title} ({license_name}, {target.stat().st_size // 1024} KB)")
            except Exception as error:
                print(f"Image skipped {title}: {error}")
        if selected >= 3:
            break
        time.sleep(.5)
    if selected == 0:
        print(f"WARNING: no licensed image obtained for {category}")
manifest_path = ROOT / "photos.json"
manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
print(f"Saved {len(manifest)} verified and optimized photographs to {OUT}")
