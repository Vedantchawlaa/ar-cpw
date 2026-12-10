#!/usr/bin/env python3
"""Extract clean fabric swatches + specs from supplier e-catalogue PDFs.

Four catalogue layouts are recognised automatically:

  spec-text  One fabric per page: pinked-edge swatch on top, a real-text spec block
             below (Serial No, Collection, Comp, Width, Shade). The embedded photo is a
             raw phone shot with labels and watermarks, so we render only the clean
             visible swatch area of the page.
  flat-ocr   Each page is one flat image: swatch on top, label baked into the picture
             (DN.NO, Width, Composition, Serial No, Shade No). Read with macOS Vision OCR.
             Pages that are full-bleed room photos are skipped (or, with SAVE_ROOMS, kept
             as "room" images for the swatch pages that follow them).
  design-text Real-text label with DESIGN NO / SHADE NO / SERIAL NO; each design number becomes
             its own collection (e.g. "Empire 101").
  circles    Collage pages with round swatch photos in white rings. A square is cut
             from inside each circle using the original photo (so overlapping logos
             are never included). Full-page photos without circles are skipped (or saved, with SAVE_ROOMS).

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
OVERRIDES = os.path.join(os.path.dirname(__file__), "fabric-catalogue-overrides.json")
OCR_SWIFT = os.path.join(os.path.dirname(__file__), "ocr.swift")

# spec-text layout: outer search area and safe fallback inside the pinked edge (PDF points, 576x756 page).
SEARCH_RECT = fitz.Rect(0, 0, 576, 660)
FALLBACK_RECT = fitz.Rect(30, 40, 545, 595)
EDGE_INSET = 4  # pt past the last row/column that still touches page white (pinking teeth)
MAX_EDGE = 820  # px; the source photos carry little real detail beyond this
ROOM_EDGE = 1400  # px, long edge of room photos
SAVE_ROOMS = False  # room photos are recognised and skipped; set True to save them and link them to fabrics

# Catalogue typos fixed on the way in.
NAME_FIXES = {r"\bVERRTEX\b": "VERTEX", r"\bNEWHERITAGE\b": "NEW HERITAGE"}


def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def nice_name(s: str) -> str:
    s = s.strip(" :.")
    for pat, rep in NAME_FIXES.items():
        s = re.sub(pat, rep, s, flags=re.I)
    s = s.title() if s.isupper() else s
    return re.sub(r"\b(I{1,3}|Iv|Vi{0,3}|Ix|X)\b", lambda m: m.group(1).upper(), s, flags=re.I)


# ---------------------------------------------------------------- shared helpers


def load_overrides() -> dict:
    if not os.path.exists(OVERRIDES):
        return {}
    with open(OVERRIDES) as f:
        data = {k: v for k, v in json.load(f).items() if not k.startswith("_")}
    # A catalogue's entry is either a list of rules or {"rules": [...], "pairs": [[page, ...], ...]}.
    return {k: (v if isinstance(v, dict) else {"rules": v}) for k, v in data.items()}


def apply_overrides(volume: str, page_no: int, spec: dict) -> dict:
    """Applies fabric-catalogue-overrides.json rules for this catalogue page (before the id is built)."""
    for rule in load_overrides().get(volume, {}).get("rules", []):
        # Rules match catalogue pages, or serials ("01") where one page holds several swatches.
        if page_no in rule.get("pages", []) or spec.get("serial") in rule.get("serials", []):
            spec.update(rule.get("set", {}))
            for key in rule.get("drop", []):
                spec[key] = ""
            if rule.get("skip"):  # leave this fabric out of the library altogether
                spec["skip"] = True
    return spec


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
    if any(re.search(r"\bDESIGN NO\b", p.get_text()) for p in sample):
        return "design-text"
    # A circle-collage catalogue has circles on most pages; one odd page (Crown, Washington) is not enough.
    circle_pages = sum(1 for p in doc if len(circle_rects(p)) >= 3)
    if circle_pages >= max(2, doc.page_count // 4):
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
    if shade.isdigit() and len(shade) == 1:
        shade = shade.zfill(2)  # "9" -> "09", matching the other catalogues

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
    weight_m = re.search(r"Weight\s*:\s*(\d+\s*gsm)", text, re.I)
    return {
        "weight": weight_m.group(1).replace(" ", "").replace("gsm", " gsm").lower() if weight_m else "",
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


def background_mask(gray: Image.Image, white: int = 246) -> Image.Image:
    """255 where the pixel is page background (white connected to the page border), else 0.
    Bright highlights inside a shiny swatch are not connected to the border, so they don't count."""
    from PIL import ImageDraw
    bw = gray.point(lambda v: 255 if v >= white else 0)
    w, h = bw.size
    for seed in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (0, h // 2), (w - 1, h // 2)]:
        if bw.getpixel(seed) == 255:
            ImageDraw.floodfill(bw, seed, 128)
    return bw.point(lambda v: 255 if v == 128 else 0)


def swatch_rect(page: fitz.Page, x_range=(30, 545), y_seed=300, flood: bool = False) -> fitz.Rect:
    pix = page.get_pixmap(dpi=72, clip=SEARCH_RECT, colorspace=fitz.csGRAY)
    gray = Image.frombytes("L", (pix.width, pix.height), pix.samples)
    if flood:
        gray = background_mask(gray)
    box = clean_box(gray, x_range=x_range, y_seed=y_seed, inset=EDGE_INSET, white=255 if flood else 252)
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
        specs = apply_overrides(volume, i + 1, specs)
        if specs.get("skip"):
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
            **({"family": specs["family"]} if specs.get("family") else {}),
            "composition": specs["composition"], "width": specs["width"],
            **({"weight": specs["weight"]} if specs["weight"] else {}),
            **save_swatch(im, fid),
        })
    return entries


# ---------------------------------------------------------------- layout: design-text
#
# Real-text label with DESIGN NO / SHADE NO / SERIAL NO (e.g. EMPIRE). Each design number is
# its own collection ("Empire 101"), shades are its colours. Swatch is a pinked cut-out on white.


def parse_design_label(text: str) -> dict:
    get = lambda pat: (re.search(pat, text, re.I | re.M) or [None, ""])[1].strip()
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    name = ""
    for i, l in enumerate(lines):
        if l.upper().startswith("END USE") and i + 1 < len(lines):
            name = lines[i + 1]
            break
    design = get(r"DESIGN NO\.?\s*:\s*(\S+)")
    return {
        "collection": nice_name(f"{name} {design}".strip()) if name else "",
        "serial": get(r"SERIAL NO\.?\s*:?\s*\n?\s*(\d+)"),
        "shade": get(r"SHADE NO\.?\s*:\s*(\S+)"),
        "width": get(r"WIDTH\s*:\s*(\S+)").replace("''", '"'),
        "composition": nice_name(get(r"COMPOSITION\s*:\s*(.+)$")),
        "weight": "",
    }


def extract_design_text(volume: str, doc: fitz.Document) -> list:
    vslug = slugify(volume)
    entries = []
    for i, page in enumerate(doc):
        spec = parse_design_label(page.get_text())
        if not spec["collection"]:
            print(f"  ! {volume} p{i+1}: no design label, skipped", file=sys.stderr)
            continue
        spec = apply_overrides(volume, i + 1, spec)
        if spec.get("skip"):
            continue
        serial = spec["serial"] or f"{i+1:02d}"
        fid = f"{vslug}-{slugify(spec['collection'])}-{slugify(serial)}"
        rect = swatch_rect(page, x_range=(70, 506), y_seed=330, flood=True)  # shiny fabric: only border-connected white is background
        zoom = min(max(source_scale(page), 1.0) * 1.15, MAX_EDGE / rect.width)
        pix = page.get_pixmap(matrix=fitz.Matrix(zoom, zoom), clip=rect)
        entries.append({
            "id": fid, "volume": volume, "page": i + 1, "serial": serial,
            "collection": spec["collection"], "shade": spec["shade"],
            **({"family": spec["family"]} if spec.get("family") else {}),
            "composition": spec["composition"], "width": spec["width"],
            **save_swatch(Image.open(io.BytesIO(pix.tobytes("png"))), fid),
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


def nice_composition(s: str) -> str:
    """'35%Cott, 65%Polyester' -> '35% Cotton, 65% Polyester'."""
    s = nice_name(s)
    s = re.sub(r"(\d+)\s*%\s*", r"\1% ", s)
    s = re.sub(r"\bCott?\b\.?", "Cotton", s, flags=re.I)
    s = re.sub(r"\bPoly\b\.?|\bPolyster\b", "Polyester", s, flags=re.I)
    return re.sub(r"\s*[,/]\s*", ", ", s).strip()


def parse_label(lines: list) -> dict:
    t = " | ".join(lines)
    get = lambda pat: (re.search(pat, t, re.I) or [None, ""])[1].strip()
    # OCR may split "LABEL : value" into separate lines ("LABEL | : | value"), so allow any run of
    # pipes and colons between a label and its value.
    sep = r"(?:\s*[|:]\s*)*"
    width = get(rf"WIDTH{sep}([^|]+?)(?:\s*/\s*(?:WEIGHT|GSM).*)?(?=\||$)")
    width = re.sub(r"\s+", "", width).replace("|", "1").replace("/", " / ").replace("CMS", " cm")
    width = re.sub(r"(\d)[\"'”″*°]+", r'\1"', width)  # OCR misreads inch marks: 48"', 54*, 54° -> 48", 54"
    weight = get(rf"WEIGHT{sep}(\d+)\s*GSM") or get(rf"\bGSM{sep}(\d+)")  # "Width : 54" / Gsm : 265"
    series = nice_name(lines[0]) if lines else ""
    if re.match(r"(DN|DESIGN)\b", lines[0] if lines else "", re.I):
        # Some labels start with the fields and print the series on the right ("CROWN"):
        # take the first line that is just a capitalised name.
        series = next((nice_name(l) for l in lines
                       if re.fullmatch(r"[A-Z][A-Z0-9 \-]{2,}", l.strip()) and not re.search(r"SERIAL|WWW|DN NO", l)), "")
    named = get(rf"COLLECTION{sep}([^|]+?)(?=\s*(?:WEIGHT|COMP|WIDTH|SHADE|DESIGN)\b|\||$)")
    if named:  # "COLLECTION : LEXUS | DESIGN NO : 101" names the series outright
        series = nice_name(named)
    # OCR reads "VOL-I" as "Vol-I" on one page and "Vol-1" on the next: write volumes as "Vol 1".
    romans = {"I": "1", "II": "2", "III": "3", "IV": "4", "V": "5"}
    series = re.sub(r"\bVol[-. ]*(I{1,3}|IV|V|\d+)\b",
                    lambda m: f"Vol {romans.get(m.group(1).upper(), m.group(1))}", series, flags=re.I)
    # "DN.NO. : 101 / SHADE NO : 01" — the design number ends where the shade starts.
    collection = nice_name(get(rf"(?:DN\.?\s*NO\.?|DESIGN(?:\s*NO\.?)?){sep}([^|]+?)(?:\s*/\s*(?:SHADE|WIDTH).*)?(?=\||$)"))
    # OCR reads 1 and 0 inside a design number as letters: "FINLAND 10I" -> "Finland 101"
    collection = re.sub(r"\b\d+[\dIlO]*\b", lambda m: m.group(0).translate(str.maketrans("IlO", "110")), collection)
    family = ""
    lead = re.match(r"(\d{2,4})\b", collection)
    if lead:  # "101 Width : 54"" when OCR drops the "/" — keep just the design number
        collection = lead.group(1)
    if re.fullmatch(r"\d+", collection) and series:
        # A bare design number names nothing on its own: show it as "<Series> 101", grouped by series.
        collection, family = f"{series} {collection}", series
    elif series and re.fullmatch(rf"{re.escape(series)} \d+", collection, re.I):
        family = series  # "DESIGN NO : FINLAND 101" already carries the series
    serial = get(rf"SERIAL\s*NO\.?{sep}(\d+)(?=\s*(?:\||$))")
    if not serial:
        # The serial sits in its own box: OCR often reads "SERIAL NO" first and the number a few lines on.
        parts = re.split(r"SERIAL\s*NO\.?", t, maxsplit=1, flags=re.I)
        after = parts[1] if len(parts) > 1 else ""
        serial = next((p.strip() for p in after.split("|") if re.fullmatch(r"\s*\d{1,3}\s*", p)), "")
    return {
        "collection": collection,
        "family": family,
        "serial": serial,
        "shade": get(rf"SHADE\s*NO[^0-9|]*{sep}(\d+)"),
        "width": width,
        "weight": f"{weight} gsm" if weight else "",
        "composition": nice_composition(get(rf"COMP(?:OS?I?TION)?{sep}([^|]+?)(?=\s*(?:WEIGHT|SHADE|WIDTH|DESIGN)|\s*END\s*USE|\||$)")),
        "series": series,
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
    # Some label bands start further left (e.g. "DESIGN :" at ~20% of the width): retry those wider.
    retry = [(i, im) for i, im in swatches if not label_by_page[i]["collection"]]
    if retry:
        wide = ocr([im.crop((int(im.width * 0.19), int(im.height * 0.835), im.width, im.height)) for _, im in retry])
        for k, (i, _) in enumerate(retry):
            label_by_page[i] = parse_label(wide.get(k, []))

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
            if SAVE_ROOMS:
                room_url = save_room(doc, biggest_image(doc[i])[0], f"{vslug}-room-{room_n:02d}")
            continue
        spec = label_by_page[i]
        if not spec["collection"]:
            print(f"  ! {volume} p{i+1}: label not readable, skipped", file=sys.stderr)
            continue
        box = (int(frac[0] * im.width), int(frac[1] * im.height), int(frac[2] * im.width), int(frac[3] * im.height))
        spec = apply_overrides(volume, i + 1, spec)
        if spec.get("skip"):
            continue
        serial = spec["serial"] or f"{i+1:02d}"
        fid = f"{vslug}-{slugify(spec['collection'])}-{slugify(serial)}"
        entry = {
            "id": fid, "volume": spec["series"] or volume, "page": i + 1, "serial": serial,
            "collection": spec["collection"], "shade": spec["shade"],
            **({"family": spec["family"]} if spec.get("family") else {}),
            "composition": spec["composition"], "width": spec["width"],
            **({"weight": spec["weight"]} if spec.get("weight") else {}),
            **save_swatch(im.crop(box), fid),
        }
        if room_url:
            entry["room"] = room_url
        entries.append(entry)
    # A series with a single design needs no number: show "Turkish Metallic", not "Turkish Metallic 101".
    by_family = {}
    for e in entries:
        if e.get("family"):
            by_family.setdefault(e["family"], set()).add(e["collection"])
    for e in entries:
        if e.get("family") and len(by_family[e["family"]]) == 1:
            e["collection"] = e.pop("family")
    # OCR sometimes misses the weight or composition on a page, and some catalogues print a short
    # label on a few pages: one collection shares one weight and composition, so fill them in.
    for field in ("weight", "composition"):
        for coll in {e["collection"] for e in entries}:
            values = [e[field] for e in entries if e["collection"] == coll and e.get(field)]
            if values:
                common = max(set(values), key=values.count)
                for e in entries:
                    if e["collection"] == coll and not e.get(field):
                        e[field] = common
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
            if xref and not room_url and SAVE_ROOMS:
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
            spec = apply_overrides(volume, i + 1, {"serial": serial, "collection": collection, "shade": "",
                                                   "composition": "", "width": "", "weight": "", "family": ""})
            if spec.get("skip"):
                continue
            fid = f"{vslug}-{slugify(spec['collection'])}-{serial}"
            entries.append({
                "id": fid, "volume": volume, "page": i + 1, "serial": serial,
                "collection": spec["collection"], "shade": spec["shade"],
                **({"family": spec["family"]} if spec.get("family") else {}),
                "composition": spec["composition"], "width": spec["width"],
                **({"weight": spec["weight"]} if spec.get("weight") else {}),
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
    # The overrides file can name the layout when detection is fooled (e.g. pinked edges read as circles).
    layout = load_overrides().get(volume, {}).get("layout") or detect_layout(doc)
    print(f"  layout: {layout}")
    return {
        "spec-text": extract_spec_text,
        "design-text": extract_design_text,
        "flat-ocr": extract_flat_ocr,
        "circles": extract_circles,
    }[layout](volume, doc)


def link_pairs(volume: str, entries: list) -> None:
    """Links fabrics sold together for double-layer curtains (from the overrides file's "pairs")."""
    by_page = {e["page"]: e for e in entries}
    for group in load_overrides().get(volume, {}).get("pairs", []):
        members = [by_page[p] for p in group if p in by_page]
        for e in members:
            e["pairs"] = [m["id"] for m in members if m is not e]


def qualify_shared_names(manifest: list) -> None:
    """Catalogues reuse names for different fabrics (Crown's and Washington's "Spring" give shade 03 to
    different colours), so a name used by more than one catalogue gets the catalogue added:
    "Spring (Crown)", "Spring (Washington)", listed together under the family "Spring"."""
    strip = lambda name: re.sub(r" \([^)]*\)$", "", name)
    sources = {}
    for e in manifest:
        sources.setdefault(strip(e["collection"]), set()).add(e.get("catalogue") or e["volume"])
    for e in manifest:
        base = strip(e["collection"])
        if len(sources[base]) > 1:
            e["collection"] = f"{base} ({e.get('catalogue') or e['volume']})"
            e.setdefault("family", base)
        else:
            e["collection"] = base
            if e.get("family") == base:
                del e["family"]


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
        for e in new:
            e["catalogue"] = volume
        link_pairs(volume, new)
        ids = {e["id"] for e in new}
        # replace earlier runs of this catalogue (matched by id prefix, since flat-ocr names its own series)
        prefix = slugify(volume) + "-"
        manifest = [e for e in manifest if not e["id"].startswith(prefix) and e["id"] not in ids] + new
        print(f"  {len(new)} fabrics")
    qualify_shared_names(manifest)
    manifest.sort(key=lambda e: (e["volume"], e["collection"], e["page"]))
    os.makedirs(os.path.dirname(MANIFEST), exist_ok=True)
    with open(MANIFEST, "w") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
    print(f"Manifest: {len(manifest)} fabrics -> {os.path.relpath(MANIFEST, ROOT)}")


if __name__ == "__main__":
    main(sys.argv[1:])
