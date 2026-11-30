"""Draw Tidewarden's home-screen emblem. Run with Python 3 and Pillow."""

import math
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "public"
SIDE = 256


def create_icon():
    image = Image.new("RGB", (SIDE, SIDE))
    pixels = image.load()
    for y in range(SIDE):
        for x in range(SIDE):
            glow = max(0, 1 - math.hypot((x - 136) / 185, (y - 110) / 138))
            pixels[x, y] = (int(8 + 8 * glow), int(17 + 40 * glow), int(31 + 37 * glow))
    d = ImageDraw.Draw(image)
    d.ellipse((34, 34, 222, 222), outline="#204555", width=1)
    d.arc((41, 41, 215, 215), 205, 312, fill="#397071", width=2)
    d.arc((41, 41, 215, 215), 20, 74, fill="#2f666d", width=1)
    for x, y, size in [(54,77,2), (70,111,1), (85,61,2), (148,41,1), (167,67,2), (203,112,1), (191,169,2), (66,155,1), (49,134,1), (171,53,1)]:
        d.rectangle((x,y,x+size,y+size), fill="#a7cace")
    # Two translucent ochre beams taper from the lantern.
    rays = Image.new("RGBA", image.size)
    r = ImageDraw.Draw(rays)
    r.polygon([(123,92),(23,59),(22,86),(125,100)], fill=(246, 180, 81, 51))
    r.polygon([(124,93),(26,73),(24,80),(124,97)], fill=(255, 209, 111, 68))
    r.polygon([(138,92),(231,60),(235,83),(138,100)], fill=(250, 184, 80, 52))
    r.polygon([(138,94),(228,70),(229,77),(138,97)], fill=(255, 224, 129, 80))
    image = Image.alpha_composite(image.convert("RGBA"), rays).convert("RGB")
    d = ImageDraw.Draw(image)
    def face(points, color):
        d.polygon(points, fill=color)
    # Floating stair-stepped basalt and a strand of lit surf.
    face([(47,177),(65,176),(72,171),(87,172),(96,164),(147,164),(170,169),(184,168),(195,174),(211,174),(205,179),(181,184),(173,190),(156,189),(146,202),(140,198),(127,210),(120,199),(107,203),(98,192),(82,192),(78,184),(63,183)], "#122b39")
    face([(57,177),(72,173),(88,174),(99,168),(146,167),(168,172),(184,171),(195,175),(204,176),(181,178),(161,184),(132,186),(101,181),(77,181)], "#477b7b")
    face([(68,176),(83,175),(90,176),(101,169),(115,171),(98,178),(82,179)], "#94c5ab")
    face([(151,179),(168,175),(175,176),(160,182)], "#7ab3a0")
    face([(98,181),(110,184),(115,196),(106,191)], "#264855")
    face([(132,188),(141,186),(129,203)], "#356066")
    face([(159,184),(170,181),(161,189)], "#2d4d56")
    # Gallery and shaft are asymmetrical to show the round tower in three-quarter light.
    face([(98,171),(106,158),(114,111),(145,110),(152,157),(159,170),(142,177),(115,177)], "#0c2534")
    face([(103,170),(110,158),(117,112),(139,112),(142,168),(131,174),(114,174)], "#e5e3c8")
    face([(110,158),(117,115),(123,115),(117,160),(112,168),(105,169)], "#fff0c7")
    face([(137,112),(143,112),(150,158),(155,168),(141,173),(137,173)], "#83a8aa")
    face([(114,133),(124,136),(138,135),(147,131),(149,142),(138,146),(123,147),(112,143)], "#d3916f")
    face([(138,135),(147,131),(149,142),(138,146)], "#856d65")
    face([(125,153),(129,150),(134,152),(134,172),(125,174)], "#2f4f59")
    d.rectangle((127,154,129,165), fill="#dba762")
    d.rectangle((125,119,128,126), fill="#526f72")
    d.point((125,119), fill="#ffc87b")
    d.line([(106,169),(115,172),(122,172)], fill="#faf0ca", width=2)
    # Iron lighthouse gallery, warm Fresnel lens, clipped copper dome.
    face([(102,102),(110,100),(114,85),(144,85),(149,99),(155,102),(153,109),(143,115),(119,116),(105,111)], "#112c3c")
    face([(114,86),(144,86),(144,101),(136,106),(123,107),(114,103)], "#f4ac55")
    face([(118,87),(139,87),(139,101),(133,103),(121,103)], "#ffdb81")
    d.rectangle((125,87,132,102), fill="#fff6b8")
    d.rectangle((113,86,116,103), fill="#44616a")
    d.rectangle((141,86,144,102), fill="#756953")
    d.line([(104,104),(118,109),(136,109),(152,104)], fill="#e4bc80", width=2)
    d.line([(106,109),(119,113),(138,113),(151,108)], fill="#6c9292", width=2)
    face([(104,83),(113,78),(124,71),(126,66),(127,54),(131,54),(132,66),(134,71),(146,77),(154,83),(148,88),(114,88)], "#102d3c")
    face([(111,82),(126,72),(130,69),(125,81)], "#a6aaa1")
    face([(125,81),(131,70),(147,82)], "#526e77")
    d.line([(110,84),(148,84)], fill="#eac887", width=2)
    d.rectangle((127,54,130,59), fill="#f5d18c")
    return image


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    artwork = create_icon()
    for filename, size in [("icon-192.png",192), ("icon-512.png",512), ("apple-touch-icon.png",180)]:
        resample = Image.Resampling.NEAREST if size > SIDE else Image.Resampling.LANCZOS
        artwork.resize((size,size), resample).save(OUT / filename, optimize=True)
