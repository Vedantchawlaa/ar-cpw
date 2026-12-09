#!/usr/bin/env python3
"""Extract clean fabric swatches + specs from supplier e-catalogue PDFs.

Three catalogue layouts are recognised automatically:

  spec-text  One fabric per page: pinked-edge swatch on top, a real-text spec block
             below (Serial No, Collection, Comp, Width, Shade). The embedded photo is a
             raw phone shot with labels and watermarks, so we render only the clean
             visible swatch area of the page.
  flat-ocr   Each page is one flat image: swatch on top, label baked into the picture
             (DN.NO, Width, Composition, Serial No, Shade No). Read with macOS Vision OCR.
             Pages that are full-bleed room photos are kept as "room" images for the
             swatch pages that follow them.
  circles    Collage pages with round swatch photos in white rings. A square is cut
             from inside each circle using the original photo (so overlapping logos
             are never included). Full-page photos without circles become room images.

Usage (needs: pip install pymupdf pillow; flat-ocr needs macOS + swift):
    python3 scripts/extract-fabric-catalogue.py "Volume 3=path/to/vol3.pdf" "Husk=path/to/Textured-HUSK.pdf"

The label before "=" names the catalogue; for circle collages without printed names it
is also used as the collection name. Writes images to public/fabrics/catalogue/ and merges
entries into src/data/fabric-catalogue.json (re-running a catalogue replaces its entries).
"""
import io
import json
import os
import re
import subprocess
import sys
import tempfile

import fitz  # PyMuPDF
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
IMG_DIR = os.path.join(ROOT, "public", "fabrics", "catalogue")
MANIFEST = os.path.join(ROOT, "src", "data", "fabric-catalogue.json")
OCR_SWIFT = os.path.join(os.path.dirname(__file__), "ocr.swift")

# spec-text layout: outer search area and safe fallback inside the pinked edge (PDF points, 576x756 page).
SEARCH_RECT = fitz.Rect(0, 0, 576, 660)
FALLBACK_RECT = fitz.Rect(30, 40, 545, 595)
EDGE_INSET = 4  # pt past the last row/column that still touches page white (pinking teeth)
MAX_EDGE = 820  # px; the source photos carry little real detail beyond this
ROOM_EDGE = 1400  # px, long edge of room photos

# Catalogue typos fixed on the way in.
NAME_FIXES = {r"\bVERRTEX\b": "VERTEX"}


def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def nice_name(s: str) -> str:
    s = s.strip(" :")
    for pat, rep in NAME_FIXES.items():
        s = re.sub(pat, rep, s, flags=re.I)
    s = s.title() if s.isupper() else s
    return re.sub(r"\b(I{1,3}|Iv|Vi{0,3}|Ix|X)\b", lambda m: m.group(1).upper(), s, flags=re.I)


# ---------------------------------------------------------------- shared helpers


def clean_box(gray: Image.Image, x_range=None, y_seed=None, inset=4, white=252):
    """Largest box around the centre with no pure white showing (i.e. inside a pinked edge)."""
    w, h = gray.size
    px = gray.load()
    x0, x1 = x_range or (int(w * 0.05), int(w * 0.95))

    def row_clean(y):
        return sum(1 for x in range(x0, x1, 2) if px[x, y] >= white) < max(1, (x1 - x0) // 2 * 0.002)

    rows = {y for y in range(h) if row_clean(y)}
    if not rows:
        return None
    seed = min(rows, key=lambda y: abs(y - (y_seed if y_seed is not None else h // 2)))
    top = bottom = seed
    while top - 1 in rows:
        top -= 1
    while bottom + 1 in rows:
        bottom += 1

    def col_clean(x):
        return sum(1 for y in range(top, bottom, 2) if px[x, y] >= white) < max(1, (bottom - top) // 2 * 0.002)

    cols = {x for x in range(w) if col_clean(x)}
    if not cols:
        return None
    left = right = min(cols, key=lambda x: abs(x - w // 2))
    while left - 1 in cols:
        left -= 1
    while right + 1 in cols:
        right += 1
    return (left + inset, top + inset, right - inset, bottom - inset)


def save_swatch(im: Image.Image, fid: str) -> dict:
    im = im.convert("RGB")
    if max(im.size) > MAX_EDGE:
        im.thumbnail((MAX_EDGE, MAX_EDGE), Image.LANCZOS)
    thumb = im.copy()
    thumb.thumbnail((480, 480))
    im.save(os.path.join(IMG_DIR, f"{fid}.webp"), "WEBP", quality=76, method=6)
    thumb.save(os.path.join(IMG_DIR, f"{fid}-sm.webp"), "WEBP", quality=78, method=6)
    r, g, b = im.resize((1, 1), Image.LANCZOS).getpixel((0, 0))
    return {
        "tone": f"#{r:02x}{g:02x}{b:02x}",
        "image": f"/fabrics/catalogue/{fid}.webp",
        "thumb": f"/fabrics/catalogue/{fid}-sm.webp",
        "size": [im.width, im.height],
    }


def save_room(doc: fitz.Document, xref: int, fid: str) -> str:
    """Saves a room photo from the original embedded image, so marks and logos drawn over it are left out."""
    im = raw_image(doc, xref)
    im.thumbnail((ROOM_EDGE, ROOM_EDGE), Image.LANCZOS)
    im.save(os.path.join(IMG_DIR, f"{fid}.webp"), "WEBP", quality=74, method=6)
    return f"/fabrics/catalogue/{fid}.webp"


def top_full_page_image(page: fitz.Page):
    """xref of the last-painted image covering most of the page (what a reader actually sees)."""
    area = page.rect.width * page.rect.height
    covering = {}
    for img in page.get_images(full=True):
        for r in page.get_image_rects(img[0]):
            if (r & page.rect).width * (r & page.rect).height > 0.8 * area:
                covering[tuple(round(v) for v in r)] = img[0]
    for t, r in reversed(page.get_bboxlog()):
        key = tuple(round(v) for v in r)
        if t == "fill-image" and key in covering:
            return covering[key]
    return next(iter(covering.values()), None)


def raw_image(doc: fitz.Document, xref: int) -> Image.Image:
    return Image.open(io.BytesIO(doc.extract_image(xref)["image"])).convert("RGB")


def biggest_image(page: fitz.Page):
    imgs = page.get_images(full=True)
    return max(imgs, key=lambda x: x[2] * x[3]) if imgs else None


def detect_layout(doc: fitz.Document) -> str:
    sample = [doc[i] for i in range(min(doc.page_count, 6))]
    if any(re.search(r"\bCollection\b", p.get_text()) for p in sample):
        return "spec-text"
    for p in doc:
        if len(circle_rects(p)) >= 3:
            return "circles"
    return "flat-ocr"


# ---------------------------------------------------------------- layout: spec-text


def parse_specs(text: str) -> dict:
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    serial = ""
    for i, l in enumerate(lines):
        if l.lower().startswith("serial no"):
            rest = l[len("serial no"):].strip(" :.")
            serial = rest or (lines[i + 1] if i + 1 < len(lines) else "")
            break
    shade_m = re.search(r"Shade\s*:\s*([^|]+?)(?:\s{2,}|$)", "\n".join(lines), re.M)
    shade = shade_m.group(1).strip() if shade_m else ""

    # Values follow the three ":" separator lines, in Collection/Comp/Width order.
    values = []
    colon_idx = [i for i, l in enumerate(lines) if l == ":"]
    if colon_idx:
        j = colon_idx[-1] + 1
        while j < len(lines) and len(values) < 3:
            l = lines[j]
            if l.lower().startswith(("disclaimer", "shade", "serial")):
                break
            values.append(l)
            j += 1
    collection, comp, width = (values + ["", "", ""])[:3]
    collection = re.sub(r"\s*Shade\s*:.*$", "", collection).strip()  # "BLACKOUT PLAIN Shade : 10"
    return {
        "serial": serial.strip(),
        "collection": nice_name(collection),
        "composition": comp,
        "width": width.replace("''", '"'),
        "shade": shade,
    }


def source_scale(page: fitz.Page) -> float:
    """Pixels per point of the biggest embedded photo, as placed on the page."""
    best = 1.0
    for img in page.get_images(full=True):
        xref, w = img[0], img[2]
        for r in page.get_image_rects(xref):
            if r.width > 200:
                best = max(best, w / r.width)
    return best


def swatch_rect(page: fitz.Page) -> fitz.Rect:
    pix = page.get_pixmap(dpi=72, clip=SEARCH_RECT, colorspace=fitz.csGRAY)
    gray = Image.frombytes("L", (pix.width, pix.height), pix.samples)
    box = clean_box(gray, x_range=(30, 545), y_seed=300, inset=EDGE_INSET)
    if not box:
        return FALLBACK_RECT
    r = fitz.Rect(*box)
    return r if r.width >= 400 and r.height >= 400 else FALLBACK_RECT


def extract_spec_text(volume: str, doc: fitz.Document) -> list:
    vslug = slugify(volume)
    entries = []
    for i, page in enumerate(doc):
        specs = parse_specs(page.get_text())
        if not specs["collection"]:
            print(f"  ! {volume} p{i+1}: no spec block, skipped", file=sys.stderr)
            continue
        serial = specs["serial"] or f"{i+1:02d}"
        fid = f"{vslug}-{slugify(specs['collection'])}-{slugify(serial)}"
        rect = swatch_rect(page)
        zoom = min(max(source_scale(page), 1.0) * 1.15, MAX_EDGE / rect.width)
        pix = page.get_pixmap(matrix=fitz.Matrix(zoom, zoom), clip=rect)
        im = Image.open(io.BytesIO(pix.tobytes("png")))
        entries.append({
            "id": fid, "volume": volume, "page": i + 1, "serial": serial,
            "collection": specs["collection"], "shade": specs["shade"],
            "composition": specs["composition"], "width": specs["width"],
            **save_swatch(im, fid),
        })
    return entries


# ---------------------------------------------------------------- layout: flat-ocr


def ocr(images: list) -> dict:
    """Runs macOS Vision OCR over PIL images; returns {index: [text lines]}."""
    with tempfile.TemporaryDirectory() as tmp:
        paths = []
        for k, im in enumerate(images):
            p = os.path.join(tmp, f"{k:04d}.png")
            im.save(p)
            paths.append(p)
        binary = os.path.join(tmp, "ocr")
        subprocess.run(["swiftc", "-O", OCR_SWIFT, "-o", binary], check=True, capture_output=True)
        out = subprocess.run([binary, *paths], check=True, capture_output=True, text=True).stdout
    result, cur = {}, None
    for line in out.splitlines():
        if line.startswith("== "):
            cur = int(os.path.basename(line[3:]).split(".")[0])
            result[cur] = []
        elif cur is not None and "\t" in line:
            result[cur].append(line.split("\t", 1)[1])
    return result


def parse_label(lines: list) -> dict:
    t = " | ".join(lines)
    get = lambda pat: (re.search(pat, t, re.I) or [None, ""])[1].strip()
    width = get(r"WIDTH\s*\|?\s*:?\s*([^|]+)")
    width = re.sub(r"\s+", "", width).replace("|", "1").replace("/", " / ").replace("CMS", " cm")
    return {
        "collection": nice_name(get(r"DN\.?\s*NO\.?\s*\|?\s*:?\s*([^|]+)")),
        "serial": get(r"SERIAL\s*NO\s*:?\s*(\d+)"),
        "shade": get(r"SHADE\s*NO[^0-9|]*\|?\s*:?\s*(\d+)"),
        "width": width,
        "composition": nice_name(get(r"COMPOSITION\s*:?\s*([^|]+)")),
        "series": nice_name(lines[0]) if lines else "",
    }


def is_room_photo(im: Image.Image) -> bool:
    """Swatch pages have a white label band at the bottom; room photos don't."""
    w, h = im.size
    band = im.convert("L").crop((0, int(h * 0.86), w, h)).resize((120, 20))
    whites = sum(1 for v in band.getdata() if v >= 235)
    return whites < 0.4 * 120 * 20


def extract_flat_ocr(volume: str, doc: fitz.Document) -> list:
    vslug = slugify(volume)
    pages = []  # (index, kind, PIL image)
    for i, page in enumerate(doc):
        big = biggest_image(page)
        if not big:
            continue
        im = raw_image(doc, big[0])
        pages.append((i, "room" if is_room_photo(im) else "swatch", im))

    swatches = [(i, im) for i, kind, im in pages if kind == "swatch"]
    labels = ocr([im.crop((int(im.width * 0.24), int(im.height * 0.835), im.width, im.height)) for _, im in swatches])
    label_by_page = {i: parse_label(labels.get(k, [])) for k, (i, _) in enumerate(swatches)}

    # Pages share one layout, so use the typical (median) clean box, as fractions of the image,
    # for every page: a single page's detection can be thrown off by pale or speckled fabric.
    fracs = []
    for _, im in swatches:
        box = clean_box(im.convert("L"), x_range=(int(im.width * 0.1), int(im.width * 0.9)), y_seed=int(im.height * 0.4), inset=0)
        if box and box[2] - box[0] > im.width * 0.6 and box[3] - box[1] > im.height * 0.5 and box[3] < im.height * 0.86:
            fracs.append((box[0] / im.width, box[1] / im.height, box[2] / im.width, box[3] / im.height))
    if fracs:
        med = [sorted(f[k] for f in fracs)[len(fracs) // 2] for k in range(4)]
        frac = (med[0] + 0.012, med[1] + 0.01, med[2] - 0.012, med[3] - 0.01)
    else:
        frac = (0.06, 0.045, 0.94, 0.79)

    entries, room_url, room_n = [], None, 0
    for i, kind, im in pages:
        if kind == "room":
            room_n += 1
            room_url = save_room(doc, biggest_image(doc[i])[0], f"{vslug}-room-{room_n:02d}")
            continue
        spec = label_by_page[i]
        if not spec["collection"]:
            print(f"  ! {volume} p{i+1}: label not readable, skipped", file=sys.stderr)
            continue
        box = (int(frac[0] * im.width), int(frac[1] * im.height), int(frac[2] * im.width), int(frac[3] * im.height))
        serial = spec["serial"] or f"{i+1:02d}"
        fid = f"{vslug}-{slugify(spec['collection'])}-{slugify(serial)}"
        entry = {
            "id": fid, "volume": spec["series"] or volume, "page": i + 1, "serial": serial,
            "collection": spec["collection"], "shade": spec["shade"],
            "composition": spec["composition"], "width": spec["width"],
            **save_swatch(im.crop(box), fid),
        }
        if room_url:
            entry["room"] = room_url
        entries.append(entry)
    widths = [e["width"] for e in entries if re.search(r"\d+\s*cm", e["width"])]
    if widths:
        common = max(set(widths), key=widths.count)
        for e in entries:
            if not re.search(r"\d+\s*cm", e["width"]):
                e["width"] = common
    return entries


# ---------------------------------------------------------------- layout: circles


def circle_rects(page: fitz.Page, visible_only: bool = False) -> list:
    out = []
    for d in page.get_drawings():
        r = d["rect"]
        if d.get("fill") and 150 < r.width < 600 and abs(r.width - r.height) < 6:
            out.append(r)
    if not visible_only:
        return out
    # Drop circles that a later, much larger image is painted over (e.g. a full-page room photo).
    log = [(t, fitz.Rect(r)) for t, r in page.get_bboxlog()]
    visible = []
    for c in out:
        idx = next((k for k, (t, r) in enumerate(log) if t == "fill-path" and abs(r.x0 - c.x0) < 2 and abs(r.y0 - c.y0) < 2), None)
        centre = fitz.Point((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2)
        covered = idx is not None and any(
            t == "fill-image" and r.contains(centre) and r.width * r.height > 3 * c.width * c.height for t, r in log[idx + 2 :]  # idx + 1 is the circle's own photo
        )
        if not covered:
            visible.append(c)
    return visible


def extract_circles(volume: str, doc: fitz.Document) -> list:
    vslug = slugify(volume)
    collection = nice_name(volume)
    entries, room_url, n = [], None, 0
    for i, page in enumerate(doc):
        circles = sorted(circle_rects(page, visible_only=True), key=lambda r: (round(r.y0 / 50), r.x0))
        if not circles:
            xref = top_full_page_image(page)
            if xref and not room_url:
                room_url = save_room(doc, xref, f"{vslug}-room-01")
            continue
        placed = []  # (rect, xref) of every photo on the page
        for img in page.get_images(full=True):
            if img[2] * img[3] < 200 * 200:
                continue
            for r in page.get_image_rects(img[0]):
                placed.append((r, img[0], img[2], img[3]))
        for c in circles:
            centre = fitz.Point((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2)
            under = [p for p in placed if p[0].contains(centre) and p[0].width < page.rect.width * 0.9]
            if not under:
                continue
            r, xref, iw, ih = min(under, key=lambda p: abs((p[0].x0 + p[0].x1) / 2 - centre.x) + abs((p[0].y0 + p[0].y1) / 2 - centre.y))
            half = c.width * 0.58 / 2  # square well inside the ring, away from neighbouring fabric at the photo edge
            sx, sy = iw / r.width, ih / r.height
            box = (
                max(0, int((centre.x - half - r.x0) * sx)), max(0, int((centre.y - half - r.y0) * sy)),
                min(iw, int((centre.x + half - r.x0) * sx)), min(ih, int((centre.y + half - r.y0) * sy)),
            )
            n += 1
            serial = f"{n:02d}"
            fid = f"{vslug}-{slugify(collection)}-{serial}"
            entries.append({
                "id": fid, "volume": volume, "page": i + 1, "serial": serial,
                "collection": collection, "shade": "", "composition": "", "width": "",
                **save_swatch(raw_image(doc, xref).crop(box), fid),
            })
    if room_url:
        for e in entries:
            e["room"] = room_url
    return entries


# ---------------------------------------------------------------- main


def extract(volume: str, pdf_path: str) -> list:
    os.makedirs(IMG_DIR, exist_ok=True)
    doc = fitz.open(pdf_path)
    layout = detect_layout(doc)
    print(f"  layout: {layout}")
    return {"spec-text": extract_spec_text, "flat-ocr": extract_flat_ocr, "circles": extract_circles}[layout](volume, doc)


def main(args: list) -> None:
    if not args:
        print(__doc__)
        sys.exit(1)
    manifest = []
    if os.path.exists(MANIFEST):
        with open(MANIFEST) as f:
            manifest = json.load(f)
    for arg in args:
        volume, _, path = arg.partition("=")
        if not path:
            sys.exit(f"Expected 'Catalogue name=path.pdf', got {arg!r}")
        print(f"Extracting {volume} from {os.path.basename(path)}")
        new = extract(volume, path)
        ids = {e["id"] for e in new}
        # replace earlier runs of this catalogue (matched by id prefix, since flat-ocr names its own series)
        prefix = slugify(volume) + "-"
        manifest = [e for e in manifest if not e["id"].startswith(prefix) and e["id"] not in ids] + new
        print(f"  {len(new)} fabrics")
    manifest.sort(key=lambda e: (e["volume"], e["collection"], e["page"]))
    os.makedirs(os.path.dirname(MANIFEST), exist_ok=True)
    with open(MANIFEST, "w") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
    print(f"Manifest: {len(manifest)} fabrics -> {os.path.relpath(MANIFEST, ROOT)}")


if __name__ == "__main__":
    main(sys.argv[1:])
