"""Android simgeleri ve açılış ekranı: public/icon-maskable-512.png'den (Ü4, Capacitor). Çalıştırma: python scripts/android_icons.py"""
import glob
import os

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # frontend/
RES = os.path.join(HERE, "android", "app", "src", "main", "res")
SRC = Image.open(os.path.join(HERE, "public", "icon-maskable-512.png")).convert("RGBA")
BG = (11, 58, 44, 255)   # #0b3a2c, index.html theme-color

DENS = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
for d, k in DENS.items():
    out = os.path.join(RES, f"mipmap-{d}")
    n, fg = round(48 * k), round(108 * k)
    SRC.resize((fg, fg), Image.LANCZOS).save(os.path.join(out, "ic_launcher_foreground.png"))
    sq = SRC.resize((n, n), Image.LANCZOS)
    sq.save(os.path.join(out, "ic_launcher.png"))
    mask = Image.new("L", (n * 4, n * 4), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, n * 4 - 1, n * 4 - 1), fill=255)
    rnd = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    rnd.paste(sq, (0, 0), mask.resize((n, n), Image.LANCZOS))
    rnd.save(os.path.join(out, "ic_launcher_round.png"))

with open(os.path.join(RES, "values", "ic_launcher_background.xml"), "w", encoding="utf-8") as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0B3A2C</color>\n</resources>\n')

# açılış ekranı: koyu yeşil zemin, ortada simge (kısa kenarın %28'i)
for p in glob.glob(os.path.join(RES, "drawable*", "splash.png")):
    w, h = Image.open(p).size
    img = Image.new("RGBA", (w, h), BG)
    s = round(min(w, h) * 0.28)
    m = Image.new("L", (s * 4, s * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, s * 4 - 1, s * 4 - 1), radius=s, fill=255)
    img.paste(SRC.resize((s, s), Image.LANCZOS), ((w - s) // 2, (h - s) // 2), m.resize((s, s), Image.LANCZOS))
    img.convert("RGB").save(p)
print("ok")
