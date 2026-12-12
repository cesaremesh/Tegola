#!/usr/bin/env python3
"""Icone e schermata d'avvio dell'app Android da risorse/icona_base.png (la stessa della PWA EhiRail).
Da rilanciare solo se cambia l'icona: python3 risorse/crea_icone.py"""
import os, glob
from PIL import Image, ImageDraw
QUI = os.path.dirname(os.path.abspath(__file__)); RES = os.path.join(QUI, "..", "android", "app", "src", "main", "res")
NAVY = (13, 22, 38, 255)
base = Image.open(os.path.join(QUI, "icona_base.png")).convert("RGBA")
DENS = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
def maschera(n, tondo):
    m = Image.new("L", (n, n), 0); d = ImageDraw.Draw(m)
    (d.ellipse if tondo else lambda b, fill: d.rounded_rectangle(b, radius=n * 0.18, fill=fill))([0, 0, n - 1, n - 1], fill=255); return m
for nome, k in DENS.items():
    cart = os.path.join(RES, f"mipmap-{nome}"); os.makedirs(cart, exist_ok=True)
    n = round(48 * k)  # icona classica (Android vecchi)
    for tondo, f in ((False, "ic_launcher.png"), (True, "ic_launcher_round.png")):
        im = Image.new("RGBA", (n, n), (0, 0, 0, 0)); im.paste(base.resize((n, n), Image.LANCZOS), (0, 0), maschera(n, tondo)); im.save(os.path.join(cart, f))
    n = round(108 * k)  # icona adattiva: la parte visibile è il quadrato centrale di 72 su 108
    fg = Image.new("RGBA", (n, n), (0, 0, 0, 0)); q = round(n * 74 / 108); fg.alpha_composite(base.resize((q, q), Image.LANCZOS), ((n - q) // 2, (n - q) // 2))
    fg.save(os.path.join(cart, "ic_launcher_foreground.png"))
# schermata d'avvio (Android < 12): fondo blu notte con l'icona al centro
for p in glob.glob(os.path.join(RES, "drawable*", "splash.png")):
    w, h = Image.open(p).size; im = Image.new("RGBA", (w, h), NAVY); q = round(min(w, h) * 0.34)
    ic = Image.new("RGBA", (q, q), (0, 0, 0, 0)); ic.paste(base.resize((q, q), Image.LANCZOS), (0, 0), maschera(q, False))
    im.alpha_composite(ic, ((w - q) // 2, (h - q) // 2)); im.convert("RGB").save(p)
print("icone pronte")
