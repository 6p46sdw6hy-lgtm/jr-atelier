#!/usr/bin/env python3
"""Recorta las cuadrículas del catálogo y exporta los modelos hechos a WebP.

Uso:
    python3 scripts/process_assets.py

Lee las fotos originales desde assets-src/ y escribe:
    public/media/cases/*.webp
    public/media/dials/*.webp
    public/media/hands/*.webp
    public/media/models/*.webp
    src/catalog.js
"""

from __future__ import annotations

import json
import zipfile
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets-src"
OUT = ROOT / "public" / "media"
CATALOG_JS = ROOT / "src" / "catalog.js"

THUMB_MAX = 720
MODEL_MAX = 1400
WEBP_QUALITY = 80


def load_rgb(path: Path) -> Image.Image:
    im = Image.open(path)
    if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
        rgba = im.convert("RGBA")
        bg = Image.new("RGB", rgba.size, (255, 255, 255))
        bg.paste(rgba, mask=rgba.split()[-1])
        return bg
    return im.convert("RGB")


def save_webp(im: Image.Image, dest: Path, max_side: int) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    out = im.copy()
    out.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
    out.save(dest, "WEBP", quality=WEBP_QUALITY, method=6)


def clamp_box(box, w, h, pad=0):
    x0, y0, x1, y1 = box
    x0 = max(0, int(x0) - pad)
    y0 = max(0, int(y0) - pad)
    x1 = min(w, int(x1) + pad)
    y1 = min(h, int(y1) + pad)
    if x1 <= x0 or y1 <= y0:
        raise ValueError(f"Caja inválida: {box}")
    return (x0, y0, x1, y1)


def crop_box(im: Image.Image, box, pad=0) -> Image.Image:
    return im.crop(clamp_box(box, im.size[0], im.size[1], pad=pad))


def grid_boxes(im: Image.Image, cols: int, rows: int, inset=2):
    w, h = im.size
    boxes = []
    for r in range(rows):
        for c in range(cols):
            x0 = round(c * w / cols) + inset
            y0 = round(r * h / rows) + inset
            x1 = round((c + 1) * w / cols) - inset
            y1 = round((r + 1) * h / rows) - inset
            boxes.append((x0, y0, x1, y1))
    return boxes


def white_bands(values: np.ndarray, thr=0.52, min_len=6):
    flags = values > thr
    bands = []
    start = None
    for i, flag in enumerate(flags):
        if flag and start is None:
            start = i
        elif not flag and start is not None:
            if i - start >= min_len:
                bands.append((start, i - 1))
            start = None
    if start is not None and len(flags) - start >= min_len:
        bands.append((start, len(flags) - 1))
    return bands


def content_spans(bands, length, min_span=40):
    """Convierte bandas blancas en intervalos de contenido entre ellas."""
    cuts = [0]
    for a, b in bands:
        cuts.append(a)
        cuts.append(b + 1)
    cuts.append(length)
    spans = []
    i = 0
    while i < len(cuts) - 1:
        a, b = cuts[i], cuts[i + 1]
        if b - a >= min_span:
            spans.append((a, b))
        i += 1
    # Si el borde es contenido, el primer span empieza en 0; filtrar spans que son casi blancos ya se hizo.
    # Reconstruir de forma más directa: contenido = fuera de bandas blancas.
    spans = []
    cursor = 0
    for a, b in bands:
        if a - cursor >= min_span:
            spans.append((cursor, a))
        cursor = b + 1
    if length - cursor >= min_span:
        spans.append((cursor, length))
    return spans


def boxes_from_white_grid(im: Image.Image, expect_cols: int, expect_rows: int, white=242):
    arr = np.asarray(im)
    mask = (arr[:, :, 0] >= white) & (arr[:, :, 1] >= white) & (arr[:, :, 2] >= white)
    col_spans = content_spans(white_bands(mask.mean(axis=0)), im.size[0])
    row_spans = content_spans(white_bands(mask.mean(axis=1)), im.size[1])
    if len(col_spans) != expect_cols or len(row_spans) != expect_rows:
        return None
    boxes = []
    for y0, y1 in row_spans:
        for x0, x1 in col_spans:
            boxes.append((x0, y0, x1, y1))
    return boxes


def trim_studio_margin(im: Image.Image, pad=16) -> Image.Image:
    """Recorta el fondo claro de una foto de producto sin tocar el reloj."""
    arr = np.asarray(im.convert("RGB"))
    # Fondo de estudio: casi blanco o gris claro, con poca saturación.
    background = (arr.min(axis=2) >= 214) & ((arr.max(axis=2) - arr.min(axis=2)) <= 18)
    mask = ~background
    if not mask.any():
        return im
    ys, xs = np.where(mask)
    box = (
        max(0, int(xs.min()) - pad),
        max(0, int(ys.min()) - pad),
        min(im.size[0], int(xs.max()) + 1 + pad),
        min(im.size[1], int(ys.max()) + 1 + pad),
    )
    return im.crop(box)


def trim_whitespace(im: Image.Image, white=246, pad=10) -> Image.Image:
    arr = np.asarray(im)
    mask = ~((arr[:, :, 0] >= white) & (arr[:, :, 1] >= white) & (arr[:, :, 2] >= white))
    if not mask.any():
        return im
    ys, xs = np.where(mask)
    box = (
        max(0, xs.min() - pad),
        max(0, ys.min() - pad),
        min(im.size[0], xs.max() + 1 + pad),
        min(im.size[1], ys.max() + 1 + pad),
    )
    return im.crop(box)


def mask_round_dial(im: Image.Image, fill=(255, 255, 255)) -> Image.Image:
    """Quita fragmentos vecinos en las esquinas de una esfera redonda.

    Si el radio detectado es demasiado pequeño (esfera clara sobre fondo blanco),
    se deja el recorte original para no comerse la esfera.
    """
    arr = np.asarray(im.convert("RGB")).astype(np.int16)
    h, w = arr.shape[:2]
    border = np.concatenate(
        [
            arr[0:4].reshape(-1, 3),
            arr[-4:].reshape(-1, 3),
            arr[:, 0:4].reshape(-1, 3),
            arr[:, -4:].reshape(-1, 3),
        ]
    )
    bg = np.median(border, axis=0)
    diff = np.linalg.norm(arr - bg, axis=2)
    mask = diff > 28
    if int(mask.sum()) < 50:
        return im
    ys, xs = np.where(mask)
    cx = float(np.median(xs))
    cy = float(np.median(ys))
    max_r = int(min(cx, cy, w - 1 - cx, h - 1 - cy))
    if max_r < 24:
        return im
    radii = []
    for ang in np.linspace(0, 2 * np.pi, 180, endpoint=False):
        dx, dy = np.cos(ang), np.sin(ang)
        last = 0
        gap = 0
        for r in range(4, max_r):
            x = int(round(cx + dx * r))
            y = int(round(cy + dy * r))
            if 0 <= x < w and 0 <= y < h and diff[y, x] > 26:
                last = r
                gap = 0
            else:
                gap += 1
                if last > 20 and gap >= 4:
                    break
        if last > 20:
            radii.append(last)
    if len(radii) < 40:
        return im
    radius = float(np.median(radii))
    if radius < 0.34 * min(w, h):
        return im
    radius += 5
    yy, xx = np.ogrid[:h, :w]
    outside = (xx - cx) ** 2 + (yy - cy) ** 2 > radius * radius
    out = arr.copy()
    out[outside] = fill
    return Image.fromarray(out.astype(np.uint8))


def cover_corner_badges(im: Image.Image) -> Image.Image:
    """Tapa insignias claras de esquina (iconos de descarga o redes) si no tocan la pieza."""
    arr = np.asarray(im.convert("RGB")).copy()
    h, w = arr.shape[:2]
    side = max(28, min(h, w) // 8)
    corners = [
        (0, 0),
        (0, w - side),
        (h - side, 0),
        (h - side, w - side),
    ]
    for y0, x0 in corners:
        patch = arr[y0 : y0 + side, x0 : x0 + side]
        if patch.size == 0:
            continue
        gray = patch.mean(axis=2)
        bright = gray > 210
        if bright.mean() < 0.04 or bright.mean() > 0.45:
            continue
        # La insignia es un bloque compacto; si lo claro ocupa el borde interior, es la pieza.
        inner = bright[-6:, :] if y0 == 0 else bright[:6, :]
        if y0 == 0 and inner.mean() > 0.2:
            continue
        if y0 != 0 and inner.mean() > 0.2:
            continue
        sample_y = min(h - 1, y0 + side + 2) if y0 == 0 else max(0, y0 - 3)
        fill = np.median(arr[sample_y, x0 : x0 + side], axis=0)
        # Solo sustituye el bloque claro y un margen, no todo el parche.
        ys, xs = np.where(bright)
        if len(xs) == 0:
            continue
        pad = 4
        yy0 = max(0, ys.min() - pad)
        yy1 = min(side, ys.max() + pad + 1)
        xx0 = max(0, xs.min() - pad)
        xx1 = min(side, xs.max() + pad + 1)
        arr[y0 + yy0 : y0 + yy1, x0 + xx0 : x0 + xx1] = fill
    return Image.fromarray(arr)


def pad_to_square(im: Image.Image, fill=(248, 247, 244)) -> Image.Image:
    w, h = im.size
    side = max(w, h)
    canvas = Image.new("RGB", (side, side), fill)
    canvas.paste(im, ((side - w) // 2, (side - h) // 2))
    return canvas


# --- Catálogo: cada entrada describe un archivo fuente y cómo partirlo ---

CASE_JOBS = [
    {
        "file": "Cases/Cases & Bracelets Jubilee.jpg",
        "prefix": "CAJA-J1",
        "category": "jubilee",
        "mode": "grid",
        "cols": 3,
        "rows": 3,
        "names": [
            "Jubilee Batman",
            "Jubilee negro y amarillo",
            "Jubilee negro y verde",
            "Jubilee GMT verde",
            "Jubilee rojo",
            "Jubilee Pepsi",
            "Jubilee Coke",
            "Jubilee negro y lima",
            "Jubilee Sprite",
        ],
    },
    {
        "file": "Cases/Cases & Bracelets Jubilee 2.jpg",
        "prefix": "CAJA-J2",
        "category": "jubilee",
        "mode": "boxes",
        "boxes": [(15, 20, 568, 1105), (552, 165, 1110, 1108)],
        "names": ["Jubilee GMT gris", "Jubilee Submariner negro"],
    },
    {
        "file": "Cases/Cases & Bracelets Jubilee 3.jpg",
        "prefix": "CAJA-J3",
        "category": "jubilee",
        "mode": "boxes",
        "boxes": [(4, 112, 352, 705), (356, 112, 716, 708)],
        "names": ["Jubilee GMT Sprite", "Jubilee GMT Batman"],
    },
    {
        "file": "Cases/Cases & Bracelets Jubilee 4.jpg",
        "prefix": "CAJA-J4",
        "category": "jubilee",
        "mode": "boxes",
        "boxes": [(18, 8, 358, 432), (428, 8, 768, 432), (828, 8, 1132, 432)],
        "names": ["Jubilee Batman acero", "Jubilee PVD negro", "Jubilee Batman bicolor"],
    },
    {
        "file": "Cases/Cases & Rubber bracelets.jpg",
        "prefix": "CAJA-CAUCHO",
        "category": "caucho",
        "mode": "grid",
        "cols": 2,
        "rows": 2,
        "names": [
            "Caucho azul bisel negro",
            "Caucho rojo bisel rojo",
            "Caucho azul Batman",
            "Caucho blanco bisel blanco",
        ],
    },
    {
        "file": "Cases/Just cases.jpg",
        "prefix": "CAJA-SOLA",
        "category": "solo",
        "mode": "boxes",
        "start": 1,
        "boxes": [
            (8, 14, 345, 353),
            (350, 14, 690, 353),
            (700, 14, 1045, 353),
            (1050, 14, 1350, 353),
            (8, 384, 345, 700),
            (350, 384, 690, 700),
            (700, 384, 1035, 700),
            (1040, 384, 1350, 700),
        ],
        "names": [
            "Caja PVD bisel gris",
            "Caja PVD Pepsi",
            "Caja oro bisel verde",
            "Caja titanio bisel lima",
            "Caja PVD chapter rojo",
            "Caja oro bisel negro",
            "Caja bronce bisel madera",
            "Caja PVD bisel naranja",
        ],
    },
    {
        "file": "Cases/Just cases 2.jpg",
        "prefix": "CAJA-SOLA",
        "category": "solo",
        "mode": "grid",
        "cols": 4,
        "rows": 2,
        "start": 9,
        "names": [
            "Caja acero cojín",
            "Caja acero cuadrada",
            "Caja acero pulida",
            "Caja PVD bisel amarillo",
            "Caja PVD cuadrada",
            "Caja acero bisel naranja",
            "Caja acero bisel azul",
            "Caja acero Batman",
        ],
    },
    {
        "file": "Cases/Just cases 3.jpg",
        "prefix": "CAJA-SOLA",
        "category": "solo",
        "mode": "grid",
        "cols": 2,
        "rows": 2,
        "start": 17,
        "names": [
            "Caja PVD chapter rojo",
            "Caja PVD bisel negro",
            "Caja acero bisel negro",
            "Caja oro bisel negro",
        ],
    },
]

DIAL_JOBS = [
    {
        "file": "Dials/Dial. Nautilus.jpeg",
        "prefix": "DIAL-NAUT",
        "category": "nautilus",
        "mode": "grid",
        "cols": 2,
        "rows": 2,
        "inset": 8,
        "round": True,
        "names": [
            "Nautilus turquesa",
            "Nautilus azul degradado",
            "Nautilus verde",
            "Nautilus marrón",
        ],
    },
    {
        "file": "Dials/Dial. Esfericos.jpeg",
        "prefix": "DIAL-ESF",
        "category": "esfericos",
        "mode": "grid",
        "cols": 4,
        "rows": 2,
        "inset": 6,
        "round": True,
        "names": [
            "Esfera negra índices crema",
            "Esfera negra índices blancos",
            "Esfera negra Comex crema",
            "Esfera negra Comex naranja",
            "Esfera negra MarineMaster",
            "Esfera naranja MarineMaster",
            "Esfera azul MarineMaster",
            "Esfera celeste MarineMaster",
        ],
    },
    {
        "file": "Dials/Dial Varios.jpeg",
        "prefix": "DIAL-VAR",
        "category": "varios",
        "mode": "grid",
        "cols": 4,
        "rows": 2,
        "inset": 6,
        "round": True,
        "start": 1,
        "names": [
            "Esfera GMT 24 h negra",
            "Esfera azul GMT",
            "Esfera magenta",
            "Esfera turquesa degradada",
            "Esfera celeste romana",
            "Esfera ola y máscara",
            "Esfera gran ola",
            "Esfera amarilla diver",
        ],
    },
    {
        "file": "Dials/Dial.Varios 2.jpeg",
        "prefix": "DIAL-VAR",
        "category": "varios",
        "mode": "grid",
        "cols": 4,
        "rows": 2,
        "inset": 6,
        "round": True,
        "start": 9,
        "names": [
            "Esfera roja índices",
            "Esfera negra vintage",
            "Esfera azul números",
            "Esfera verde números",
            "Esfera azul textura",
            "Esfera roja números romanos",
            "Esfera azul mármol",
            "Esfera negra GMT naranja",
        ],
    },
    {
        "file": "Dials/Dial. Varios 3.jpeg",
        "prefix": "DIAL-VAR",
        "category": "varios",
        "mode": "grid",
        "cols": 4,
        "rows": 2,
        "inset": 4,
        "round": True,
        "start": 17,
        "names": [
            "Esfera azul textura clara",
            "Esfera burdeos textura",
            "Esfera blanca samurái",
            "Esfera negra índices naranja",
            "Esfera blanca números romanos",
            "Esfera azul olas",
            "Esfera negra field",
            "Esfera blanca field",
        ],
    },
    {
        "file": "Dials/Dial. Varios.4.jpeg",
        "prefix": "DIAL-VAR",
        "category": "varios",
        "mode": "boxes",
        "start": 25,
        "pad": 6,
        "boxes": [
            (318, 16, 642, 328),
            (10, 330, 328, 638),
            (336, 330, 652, 638),
            (654, 326, 978, 638),
            (6, 646, 322, 986),
            (326, 646, 652, 986),
            (654, 646, 986, 988),
        ],
        "names": [
            "Cuadrada verde",
            "Cuadrada gris",
            "Cuadrada blanca",
            "Cuadrada turquesa",
            "Cuadrada azul",
            "Cuadrada azul degradado",
            "Cuadrada negra",
        ],
    },
    {
        "file": "Dials/Dials.Various 5.jpeg",
        "prefix": "DIAL-VAR",
        "category": "varios",
        "mode": "boxes",
        "start": 32,
        "pad": 4,
        "round": True,
        "boxes": [
            (168, 32, 468, 348),
            (508, 28, 842, 348),
            (0, 342, 292, 662),
            (338, 342, 662, 658),
            (698, 340, 992, 668),
            (152, 648, 472, 996),
            (508, 648, 848, 996),
        ],
        "names": [
            "Field negra índices blancos",
            "Field negra índices naranja",
            "Field negra anillo 24 h",
            "Field blanca",
            "Field azul",
            "Field verde",
            "Field burdeos",
        ],
    },
    {
        "file": "Dials/Dial. Varios 6.jpeg",
        "prefix": "DIAL-VAR",
        "category": "varios",
        "mode": "boxes",
        "start": 39,
        "pad": 4,
        "round": True,
        "boxes": [
            (178, 32, 512, 362),
            (518, 22, 858, 358),
            (0, 332, 332, 652),
            (342, 328, 678, 652),
            (692, 322, 1024, 652),
            (172, 632, 508, 972),
            (528, 608, 868, 968),
        ],
        "names": [
            "Presage burdeos",
            "Presage verde",
            "Presage amarilla",
            "Presage plata",
            "Presage negra",
            "Presage champán",
            "Presage celeste",
        ],
    },
]

HAND_JOBS = [
    {
        "file": "hands/Hands. Mercedes.jpg",
        "prefix": "AGUJAS-MERC",
        "category": "mercedes",
        "mode": "grid",
        "cols": 4,
        "rows": 4,
        "start": 1,
        "names": [
            "Mercedes plata y azul",
            "Mercedes plata",
            "Mercedes oro",
            "Mercedes oro claro",
            "Mercedes oro rosa y azul",
            "Mercedes oro y rojo",
            "Mercedes plata y azul noche",
            "Mercedes oro y plata",
            "Mercedes verde",
            "Mercedes amarillo",
            "Mercedes naranja",
            "Mercedes rojo",
            "Mercedes celeste",
            "Mercedes negro y rosa",
            "Mercedes plata y rojo",
            "Mercedes plata y azul real",
        ],
    },
    {
        "file": "hands/Hands. Mercedes 2.jpg",
        "prefix": "AGUJAS-MERC",
        "category": "mercedes",
        "mode": "boxes",
        "start": 17,
        "pad": 8,
        "boxes": [
            (40, 12, 280, 95),
            (320, 20, 665, 90),
            (40, 88, 285, 170),
            (320, 95, 665, 165),
            (40, 165, 285, 248),
            (315, 165, 665, 235),
            (38, 242, 285, 330),
            (320, 240, 665, 310),
            (120, 330, 600, 395),
            (120, 390, 600, 455),
            (120, 450, 600, 515),
            (120, 510, 600, 578),
            (120, 575, 600, 640),
            (120, 632, 600, 700),
        ],
        "names": [
            "Hora Mercedes plata",
            "Minutero plata",
            "Hora Mercedes oro",
            "Minutero oro",
            "Hora Mercedes oro rosa",
            "Minutero oro rosa",
            "Hora Mercedes negra",
            "Minutero negro",
            "Segundero plata",
            "Segundero oro",
            "Segundero oro rosa",
            "Segundero rojo",
            "Segundero azul",
            "Segundero negro",
        ],
    },
    {
        "file": "hands/Hands. RMI.jpg",
        "prefix": "AGUJAS-RMI",
        "category": "rmi",
        "mode": "boxes",
        "boxes": [(8, 30, 412, 360)],
        "names": ["Agujas RMI amarillo y verde"],
    },
    {
        "file": "hands/Hands. Various.jpg",
        "prefix": "AGUJAS-VAR",
        "category": "varios",
        "mode": "grid",
        "cols": 7,
        "rows": 6,
        "start": 1,
        "names": [f"Juego varios {i:02d}" for i in range(1, 43)],
    },
    {
        "file": "hands/Hands. Various 2.jpg",
        "prefix": "AGUJAS-VAR",
        "category": "varios",
        "mode": "grid",
        "cols": 4,
        "rows": 4,
        "start": 43,
        "names": [
            "Agujas hoja oro",
            "Agujas flecha oro",
            "Agujas copo plata",
            "Agujas estrella oro",
            "Agujas plata y blanco",
            "Agujas azul",
            "Agujas naranja",
            "Agujas verde",
            "Agujas tridente plata",
            "Agujas espada plata",
            "Agujas rayo oro",
            "Agujas flecha roja",
            "Agujas rojo y negro",
            "Agujas verde lima",
            "Agujas rojo y plata",
            "Agujas naranja y oro",
        ],
    },
]

MODEL_META = [
    ("MOD-01", "Submariner verde Jubilee", "Acero, bisel y esfera verdes, brazalete Jubilee."),
    ("MOD-02", "GMT azul Jubilee", "Esfera azul, bisel azul y dorado, brazalete Jubilee."),
    ("MOD-03", "Diver negro y oro", "Caja negra, bisel dorado y correa de caucho."),
    ("MOD-04", "Diver naranja PVD", "Caja PVD negra, esfera naranja y brazalete negro."),
    ("MOD-05", "Diver amarillo PVD", "Caja PVD negra, esfera amarilla y brazalete negro."),
    ("MOD-06", "Diver lima PVD", "Esfera lima de alta visibilidad y caja negra."),
    ("MOD-07", "Diver lima titanio", "Caja titanio, esfera lima y brazalete de acero."),
    ("MOD-08", "Diver naranja PVD acero", "Caja PVD, esfera negra con índices naranja."),
    ("MOD-09", "Tuna naranja", "Caja tipo tuna, bisel naranja y correa de piel."),
    ("MOD-10", "Diver naranja acero", "Caja de acero, esfera negra e índices naranja."),
    ("MOD-11", "Automático lavanda", "Esfera lavanda, agujas violetas y brazalete de acero."),
    ("MOD-12", "Submariner azul hielo", "Esfera azul texturizada y bisel azul."),
    ("MOD-13", "GMT aviación NATO gris", "Esfera de piloto, correa NATO gris perforada."),
    ("MOD-14", "GMT aviación piel negra", "Esfera de piloto y correa de piel negra."),
    ("MOD-15", "GMT aviación piel marrón", "Esfera de piloto y correa de piel marrón."),
    ("MOD-16", "GMT aviación NATO raya", "Esfera de piloto y NATO gris con raya roja."),
    ("MOD-17", "Submariner azul PVD", "Caja PVD negra, esfera azul y brazalete negro."),
    ("MOD-18", "Diver blanco piel", "Esfera blanca, números romanos y correa de piel."),
    ("MOD-19", "GMT ola japonesa", "Esfera ilustrada, bisel blanco y brazalete Jubilee."),
    ("MOD-20", "Diver negro y oro piel", "Caja negra, bisel dorado y correa de piel camel."),
    ("MOD-21", "Diver negro y oro caucho", "Caja negra, bisel dorado y correa de caucho."),
    ("MOD-22", "Diver negro y oro piel marrón", "Caja negra, bisel dorado y correa de piel marrón."),
    ("MOD-23", "Instrumento negro", "Caja cuadrada negra tipo instrumento, vista de montaje."),
    ("MOD-24", "Nautilus negro caucho azul", "Caja negra, esfera azul abierta y caucho azul."),
    ("MOD-25", "Nautilus acero caucho negro", "Caja de acero, esfera azul abierta y caucho negro."),
    ("MOD-26", "Trío oro rosa", "Tres piezas en oro rosa con esferas verde, magenta y celeste."),
]


def resolve_boxes(im: Image.Image, job: dict):
    mode = job["mode"]
    if mode == "grid":
        return grid_boxes(im, job["cols"], job["rows"], inset=job.get("inset", 2))
    if mode == "white-grid":
        boxes = boxes_from_white_grid(im, job["cols"], job["rows"])
        if boxes is None:
            print(f"  aviso: rejilla blanca no detectada en {job['file']}, uso corte uniforme")
            return grid_boxes(im, job["cols"], job["rows"], inset=4)
        return boxes
    if mode == "boxes":
        return job["boxes"]
    raise ValueError(mode)


def export_parts(jobs, kind: str, folder: str):
    items = []
    counters = {}
    for job in jobs:
        path = SRC / job["file"]
        im = load_rgb(path)
        boxes = resolve_boxes(im, job)
        names = job["names"]
        if len(boxes) != len(names):
            raise SystemExit(
                f"{job['file']}: {len(boxes)} recortes pero {len(names)} nombres"
            )
        start = job.get("start", 1)
        pad = job.get("pad", 0)
        for i, (box, name) in enumerate(zip(boxes, names)):
            n = start + i
            code = f"{job['prefix']}-{n:02d}"
            crop = crop_box(im, box, pad=pad)
            # El recorte por blanco se come las esferas claras; solo se usa si el trabajo lo pide.
            if job.get("trim"):
                crop = trim_whitespace(crop)
            if kind != "hands" or job["category"] != "mercedes" or n < 17:
                # Las piezas sueltas de Mercedes 2 se dejan en su proporción original.
                if kind == "dials":
                    crop = pad_to_square(crop, fill=(255, 255, 255))
            dest = OUT / folder / f"{code}.webp"
            save_webp(crop, dest, THUMB_MAX)
            items.append(
                {
                    "id": code,
                    "name": name,
                    "category": job["category"],
                    "image": f"./media/{folder}/{code}.webp",
                    "source": job["file"],
                }
            )
            counters[job["category"]] = counters.get(job["category"], 0) + 1
        print(f"  {job['file']}: {len(boxes)} piezas")
    return items


def export_models():
    pptx = SRC / "Modelos hechos" / "New Microsoft PowerPoint Presentation.pptx"
    items = []
    with zipfile.ZipFile(pptx) as zf:
        for idx, (code, name, blurb) in enumerate(MODEL_META, start=1):
            # ppt/media/imageN.* 
            candidates = [
                n
                for n in zf.namelist()
                if n.startswith("ppt/media/image")
                and Path(n).stem == f"image{idx}"
            ]
            if not candidates:
                raise SystemExit(f"No está image{idx} en el PPTX")
            raw = zf.read(candidates[0])
            im = Image.open(BytesIO(raw))
            if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
                rgba = im.convert("RGBA")
                bg = Image.new("RGB", rgba.size, (255, 255, 255))
                bg.paste(rgba, mask=rgba.split()[-1])
                im = bg
            else:
                im = im.convert("RGB")
            # Las fotos de estudio traen margen blanco o gris claro; recortarlo agranda el reloj.
            im = trim_studio_margin(im)
            dest = OUT / "models" / f"{code}.webp"
            save_webp(im, dest, MODEL_MAX)
            items.append(
                {
                    "id": code,
                    "name": name,
                    "blurb": blurb,
                    "image": f"./media/models/{code}.webp",
                }
            )
            print(f"  {code} <- {candidates[0]} {im.size}")
    return items


def write_catalog(cases, dials, hands, models):
    payload = {
        "cases": cases,
        "dials": dials,
        "hands": hands,
        "models": models,
        "caseCategories": [
            {"id": "jubilee", "label": "Jubilee"},
            {"id": "caucho", "label": "Caucho"},
            {"id": "solo", "label": "Solo caja"},
        ],
        "dialCategories": [
            {"id": "nautilus", "label": "Nautilus"},
            {"id": "esfericos", "label": "Esféricos"},
            {"id": "varios", "label": "Varios"},
        ],
        "handCategories": [
            {"id": "mercedes", "label": "Mercedes"},
            {"id": "rmi", "label": "RMI"},
            {"id": "varios", "label": "Varios"},
        ],
    }
    CATALOG_JS.parent.mkdir(parents=True, exist_ok=True)
    CATALOG_JS.write_text(
        "/* Catálogo generado por scripts/process_assets.py — no editar a mano. */\n"
        "export const catalog = "
        + json.dumps(payload, ensure_ascii=False, indent=2)
        + ";\n",
        encoding="utf-8",
    )


def main():
    if not SRC.exists():
        raise SystemExit(f"No encuentro {SRC}")
    for folder in ("cases", "dials", "hands", "models"):
        target = OUT / folder
        if target.exists():
            for old in target.glob("*.webp"):
                old.unlink()
        target.mkdir(parents=True, exist_ok=True)

    print("Cajas")
    cases = export_parts(CASE_JOBS, "cases", "cases")
    print("Esferas")
    dials = export_parts(DIAL_JOBS, "dials", "dials")
    print("Agujas")
    hands = export_parts(HAND_JOBS, "hands", "hands")
    print("Modelos hechos")
    models = export_models()
    write_catalog(cases, dials, hands, models)
    print(
        f"Listo: {len(cases)} cajas, {len(dials)} esferas, "
        f"{len(hands)} agujas, {len(models)} modelos"
    )


if __name__ == "__main__":
    main()
