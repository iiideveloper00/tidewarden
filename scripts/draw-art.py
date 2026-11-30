"""Draw Tidewarden's original pixel illustrations. Requires Pillow and NumPy."""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter


OUT = Path(__file__).resolve().parents[1] / "public" / "art"
OUT.mkdir(parents=True, exist_ok=True)
R = random.Random(2609)
W, H, LAMP_X, LAMP_Y = 640, 252, 488, 58
xx, yy = np.meshgrid(np.arange(W), np.arange(H))


def colored(value):
    return np.array(value, dtype=float)


def noise(w, h, seed):
    random_grid = np.random.default_rng(seed).integers(0, 256, (h, w), dtype="uint8")
    return np.asarray(Image.fromarray(random_grid).resize((W, H), Image.Resampling.BICUBIC)) / 255


def sky():
    # Many scales of continuous noise give soft atmospheric depth below the pixel marks.
    n = noise(18, 13, 29) * .50 + noise(42, 26, 18) * .27 + noise(120, 44, 44) * .15 + noise(260, 80, 16) * .08
    rx = np.clip((xx - 50) / 360, .0, 1)
    roll = 109 - .23 * (xx - 320) + 15 * np.sin(xx / 66)
    band = np.exp(-((yy - roll) / 24) ** 2)
    glow = np.exp(-((xx - 490) / 270) ** 2 - ((yy - 135) / 95) ** 2)
    horizon = np.exp(-((yy - 145) / 19) ** 2)
    fold = np.maximum(0, n * 1.6 - .38)
    rgb = np.zeros((H, W, 3)) + colored((5, 13, 26))
    rgb += glow[..., None] * colored((9, 19, 32))
    rgb += (rx * band * fold)[..., None] * colored((11, 67, 75))
    rgb += (rx * horizon * (.3 + n))[..., None] * colored((12, 43, 49))
    # Rolling storm clouds, built out of long strands with crisp dithered edges.
    for level, offset, width in ((102, 18, 6), (119, 22, 8), (135, 9, 5)):
        cy = level + offset * np.sin(xx / 88 + level) + 9 * n
        dist = yy - cy
        ridge = np.exp(-(dist / width) ** 2) * np.maximum(0, n - .32)
        rgb += (rx * ridge)[..., None] * colored((18, 63, 68))
    time = np.arctan2(yy - LAMP_Y, xx - LAMP_X)
    angle = np.abs(np.arctan2(np.sin(time + 3.04), np.cos(time + 3.04)))
    other_angle = np.abs(np.arctan2(np.sin(time + .15), np.cos(time + .15)))
    lobe = np.minimum(1, angle / .142)
    other = np.minimum(1, other_angle / .133)
    ray = (1 - np.minimum(lobe, other)) ** .52
    # A bright outer striation reveals airborne dust in the cone.
    ray += .15 * np.exp(-((angle-.12)/.009)**2)
    ray += .13 * np.exp(-((other_angle-.104)/.009)**2)
    dist = np.hypot(xx - LAMP_X, yy - LAMP_Y)
    brightness = ray * np.exp(-dist / 146) * (.78 + .22 * n)
    rgb += brightness[..., None] * colored((178, 122, 48))
    shine = np.exp(-((dist / 23) ** 1.55))
    rgb += shine[..., None] * colored((98, 60, 19))
    dither = ((xx % 2) * 2 + (yy + xx) % 2) / 4
    rgb = np.floor(rgb / 2 + dither[..., None]) * 2
    return Image.fromarray(np.uint8(np.clip(rgb, 0, 255))), n


def star(d, x, y, brightness, size=1, warm=False):
    col = (int(23 + 153 * brightness), int(57 + 153 * brightness), int(71 + 159 * brightness))
    if warm:
        col = (int(85 + 158 * brightness), int(73 + 127 * brightness), int(52 + 73 * brightness))
    if size > 1:
        dark = tuple(int(k * .65) for k in col)
        d.line((x - size + 1, y, x + size - 1, y), fill=dark)
        d.line((x, y - size, x, y + size), fill=dark)
    d.point((x, y), fill=col)


def cloud_strands(im):
    """Stack wind-shaped bands as soft clouds with thin, broken, lit edges."""
    sheet=Image.new("RGBA",im.size)
    d=ImageDraw.Draw(sheet)
    for cx,cy,w,h in [(229,93,88,6),(358,83,129,8),(413,92,83,5),
                      (551,110,97,6),(312,112,90,6),(499,125,86,5),(616,71,72,4)]:
        for _ in range(int(w*.55)):
            f=R.uniform(-1,1)
            taper=(1-abs(f))**.5
            x=cx+f*w*.5
            y=cy - math.sin(f*5+.4)*h*.28+f*h*.36
            y += R.uniform(-1,1)*h*.4*taper
            width=R.randint(2,max(3,int(30*taper)))
            pix=R.choice([(64,120,140,44),(83,129,144,30),(64,115,126,34),(94,153,151,27)])
            d.line((x-width*.5,y,x+width*.5,y - R.randint(0,1)),fill=pix)
    im.paste(sheet,(0,0),sheet)


def polygon(d, points, color):
    d.polygon([(round(x), round(y)) for x, y in points], fill=color)


def moons(d):
    cx, cy, rad = 569, 35, 12
    for x in range(cx-rad, cx+rad+1):
        for y in range(cy-rad, cy+rad+1):
            if (x-cx)**2 + (y-cy)**2 <= rad**2 and (x-cx-4)**2 + (y-cy+3)**2 > (rad - .6)**2:
                edge = R.random()
                col = "#85c1b5" if edge < .22 else "#659e9f" if edge < .63 else "#447782"
                d.point((x, y), fill=col)
    # A handful of remote charted stars; leave the sky mostly organic.
    groups = [[(318, 27), (332, 33), (337, 46), (350, 51)], [(581, 83), (598, 74), (608, 78)]]
    for group in groups:
        d.line(group, fill="#23414e")
        for x, y in group:
            star(d, x, y, R.uniform(.46, .88), 1)


def distant(d):
    for layer, horizon, size, color, hi in [
        (0, 148, 13, "#193947", "#336276"),
        (1, 156, 24, "#132e3e", "#2c4c5f"),
    ]:
        rx = random.Random(676 + layer)
        pts = [(-20, horizon)]
        x = -20
        while x < W + 20:
            x += rx.randint(2, 8)
            v = 2 * math.sin(x / 12 + layer) + 2 * math.sin(x / 6)
            peak = sum(math.exp(-((x-a) / b)**2) for a,b in [(258 + 12 * layer, 21), (380 - 27 * layer, 22), (585 + 11 * layer, 16)])
            pts.append((x, round(horizon - peak * size + rx.random() * 2.5 + v)))
        polygon(d, [*pts, (W+20, 180), (-20,180)], color)
        for p,q in zip(pts, pts[1:]):
            if q[1] <= p[1] and rx.random() < .7:
                d.line((p,q), fill=hi)
                if rx.random() < .35:
                    d.line((q,(q[0]-5,q[1]+7)), fill=hi)


def sea(im):
    d = ImageDraw.Draw(im)
    sea_y = 153
    for y in range(sea_y, H):
        f = (y - sea_y) / (H - sea_y)
        col = tuple(round(a*(1-f)**2 + b*(1-(1-f)**2)) for a,b in zip((19,51,64),(6,19,34)))
        d.line((0,y,W,y), fill=col)
    # Wind ripples and lantern reflections.
    ripples = ["#183947", "#1c4754", "#225463", "#296173", "#398288", "#58a4a0"]
    for i in range(1880):
        y = R.randint(sea_y,H-1)
        f = (y-sea_y)/(H-sea_y)
        x = R.randrange(W)
        step = int(R.uniform(1, 4 + 10*f))
        brightness = R.random() * (.34 + .66 * max(0,1 - abs(x - 422)/290))
        c = ripples[min(5, int(brightness ** 1.75 * 6))]
        d.line((x,y,x+step,y),fill=c)
        if 0 < f < .62 and abs(x-LAMP_X) < (3+f*42) and R.random() < .8:
            d.line((x,y,x+step,y), fill=R.choice(["#9a845a","#6d7256","#b49b69"]))
    # Successive curling swells. Each crest follows an asymmetric profile;
    # little detached foam marks preserve a hand-placed pixel-art rhythm.
    for cx, cy, width, height in [(394,164,74,7),(603,165,102,7),(291,176,93,9),
                                   (394,182,102,8),(266,201,104,10),(193,210,101,9),
                                   (406,223,108,13),(146,244,115,15),(299,249,110,13),(598,242,141,20)]:
        wave(d,cx,cy,width,height)
    breaker(d,326,205,1.07)
    breaker(d,212,244,.92)
    breaker(d,555,180,.65)
    breaker(d,400,182,.53)
    breaker(d,360,239,.65)


def wave(d, cx, cy, w, h):
    path = []
    for i in range(w):
        a = i / w
        crest = math.exp(-((a-.55)/(.29 if a < .55 else .14))**2)
        y = cy - h * crest + math.sin(a*17)*h*.07 + R.choice([0,0,0,1])
        path.append((cx - w//2 + i, round(y)))
    polygon(d,[*path,(cx+w//2,cy+3),(cx-w//2,cy+4)],"#194151")
    for idx in range(0,len(path)-2,2):
        x,y = path[idx]
        t = idx / len(path)
        if .22 < t < .84 and R.random() < .78:
            d.line((x,y,x+R.randint(1,5),y), fill=R.choice(("#39747c","#4c8d91","#316171","#326675")))
            if .4 < t < .68 and R.random() < .44:
                d.line((x+1,y-1,x+R.randint(2,4),y-1),fill=R.choice(("#5daaa6","#75bcb0","#92c9b6")))
        if .37 < t < .68 and R.random() < .5:
            d.line((x-3,y+3,x,y+1),fill="#2b6070")
    for _ in range(w//4):
        i=R.randrange(int(w*.35),int(w*.77))
        x,y=path[i]
        d.point((x+R.randint(0,3),y-R.randint(1,3)),fill=R.choice(("#54898c","#39636d","#729f9b")))


def continuous(points, samples=7):
    pts=[np.asarray(p,dtype=float) for p in points]
    smooth=[]
    for i in range(len(pts)-1):
        a,b,c,e=pts[max(0,i-1)],pts[i],pts[i+1],pts[min(len(pts)-1,i+2)]
        for t in np.arange(samples)/samples:
            v=.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-e)*t**2+(-a+3*b-3*c+e)*t**3)
            smooth.append(tuple(v))
    return smooth+[tuple(pts[-1])]


def breaker(d,x,y,s):
    # A breaking lip turns down around a dark hollow, with ribbed laminar flow
    # on the windward face and detached sea spray above it.
    def path(points):
        return [(round(x+a*s), round(y+b*s)) for a,b in continuous(points)]
    upper=[(-57,0),(-40,-1),(-19,-4),(-2,-10),(13,-20),(27,-27),(39,-28),
           (47,-25),(50,-21),(52,-16),(48,-19),(43,-20),(37,-18),(35,-14),
           (38,-10),(48,-7),(64,-4),(75,0)]
    profile=path(upper)
    polygon(d,[*profile,(x+56*s,y+3*s),(x-11*s,y+5*s),(x-45*s,y+2*s)],"#163f51")
    # Changing facet tones follow the curl rather than a triangular mound.
    for i in range(11):
        q=i/10
        p=[(-48+q*24,1+q*3),(-14+q*21,-4+q*6),
           (9+q*13,-17+q*12),(24+q*5,-23+q*11),(37-q*2,-26+q*13)]
        col=["#39a0a3","#2f8a93","#277385","#246276","#22576d","#214e64","#21465d"][min(6,int(q*7))]
        curve=path(p)
        d.line(curve,fill=col,width=max(1,round(s*2)))
        off=R.randint(1,3)
        d.line(curve[off*4:off*4+6], fill="#3a7883")
    hollow=path([(36,-18),(34,-14),(38,-8),(49,-6),(62,-5)])
    d.line(hollow,fill="#102c3f",width=max(1,round(2*s)))
    d.line(path(upper[:12]),fill="#61c3b5",width=max(1,round(2*s)))
    for i,(qx,qy) in enumerate(profile[14:89]):
        foam=R.choice(["#93d6c5","#77cabb","#aae7d1","#d0f0cf","#55aaa5"])
        if R.random()<.81:
            d.line((qx,qy,qx+max(1,round(s)),qy),fill=foam)
        if 24<i<61 and R.random()<.7:
            d.line((qx-1,qy-1,qx+1,qy-2),fill=foam)
    for _ in range(round(100*s)):
        a=R.betavariate(2,2)
        qx=x+s*(4+a*49)
        h=math.sin(a*math.pi)**.8
        qy=y+s*(-15-13*h-R.random()**1.9*7*h)
        col=R.choice(["#3f929b","#58adae","#78c1b6","#b8e6d0"])
        d.point((round(qx),round(qy)),fill=col)
    for k in range(8):
        cx=x+R.randint(-28,18)*s; cy=y+R.randint(1,5)*s
        d.line((cx,cy,cx+R.randint(3,11)*s,cy),fill=R.choice(["#254c60","#316471","#386e79"]))


def cliff(d):
    # The basalt shelf has a stepped profile and columns that fracture
    # at different inclinations. Top facets are lit by the night sky.
    topo = [(315,247),(326,237),(343,236),(348,226),(366,222),(375,214),(386,212),(391,202),
            (410,198),(416,189),(429,186),(424,183),(440,178),(440,173),(450,168),(465,167),
            (471,161),(486,161),(495,164),(506,162),(517,166),(528,167),(536,174),(551,174),
            (557,180),(571,182),(578,186),(595,186),(601,194),(615,196),(623,201),(640,200)]
    poly = [*topo,(660,H+10),(308,H+10)]
    polygon(d,poly,"#101b2d")
    mask = Image.new("1",(W,H))
    polygon(ImageDraw.Draw(mask),poly,1)
    texture = Image.new("RGB",(W,H),"#111d30")
    td=ImageDraw.Draw(texture)
    # Pale leading faces alternate with midnight-blue recesses and cyan seams.
    cols=["#172a3a","#233746","#263f4d","#304757","#355464","#42606b","#52727a"]
    for j,(p,q) in enumerate(zip(topo,topo[1:])):
        x,y=p
        nx,ny=q
        width=nx-x
        foot = R.randint(22,67)
        lean=R.randint(6,18)
        shade=R.choice(cols[1:5]) if j%3 else R.choice(cols[3:])
        polygon(td,[(x,y),(nx,ny),(nx-4,ny+9),(nx-lean,ny+foot),(x-lean//2,y+foot+4),(x-1,y+10)],shade)
        polygon(td,[(nx,ny),(nx+3,ny+1),(nx+3,ny+8),(nx-lean+2,ny+foot+7),(nx-lean,ny+foot)],"#182a3b")
        td.line((x,y,x+1,y+7,x-lean//2,y+foot-2),fill=R.choice(cols[:4]))
        for k in range(max(2,abs(width)*2)):
            ax=x+R.randint(0,max(2,width)); ay=y+R.randint(1,foot); l=R.randint(1,6)
            td.line((ax,ay,ax-R.randint(0,l//2+1),ay+l), fill=R.choice(cols[:5]))
        if width>3:
            polygon(td,[(x,y),(nx,ny),(nx-3,ny+3),(x+1,y+3)],R.choice(("#55767b","#6a8685","#435e64","#83938a")))
    d._image.paste(texture,(0,0),mask)
    for i,(p,q) in enumerate(zip(topo,topo[1:])):
        x,y = p
        nx,ny=q
        if nx>x and abs(ny-y)<7:
            d.line([p,q],fill=R.choice(("#75948d","#879e94","#5b7d7c","#68827c")))
            for _ in range(max(1,(nx-x)//3)):
                px=R.randint(x,nx)
                py=round(y+(ny-y)*(px-x)/(nx-x))
                d.line((px,py,px+2,py-2),fill=R.choice(("#4d7771","#899b85","#526e67")))
    # Deep, dark foreground boulders frame the rocks at lower right.
    for x,y,w,h in [(521,245,65,13),(569,239,58,14),(627,224,49,15),(466,255,40,12)]:
        polygon(d,[(x-w,y+6),(x-w//2,y-2),(x-w//3,y-h),(x,y-h-1),(x+w//3,y-6),
                   (x+w//2,y-5),(x+w,y+5),(x+w,H),(x-w,H)],"#0b1727")
        d.line((x-w,y+6,x-w//2,y-2,x-w//3,y-h,x,y-h-1),fill="#2b414e")
    # The keeper's access trail zigzags over the steep, split seaward face.
    verts=[(468,167),(452,173),(442,178),(450,180),(445,184),(430,188),
           (421,195),(414,199),(421,201),(415,205),(398,211),(391,218)]
    d.line(verts,fill="#203540",width=3)
    for (x,y),(u,v) in zip(verts,verts[1:]):
        for k in range(0,max(2,abs(u-x)),3):
            q=k/max(2,abs(u-x)); t=round(x+q*(u-x)); h=round(y+q*(v-y))
            d.line((t-1,h,t+2,h),fill=R.choice(["#889187","#7d8e86","#657c7c","#50676c"]))
    # Tufts and low sandwort cling to the narrow top ledges.
    for x,y,spread in [(356,225,6),(389,210,4),(435,179,5),(452,167,4),
                       (539,173,5),(560,179,5),(591,184,6),(612,195,4)]:
        for k in range(spread*3):
            dx=R.randint(-spread,spread); h=R.randint(1,4)
            d.line((x+dx,y+abs(dx)//5,x+dx+R.choice([-2,-1,0,1]),y-h),
                   fill=R.choice(["#314e53","#4e716b","#60847a","#8c9e83"]))
    for x,y in [(439,184),(416,201)]:
        d.line((x,y-5,x,y),fill="#283943")
        d.rectangle((x-1,y-5,x,y-4),fill="#c19b62")


def lighthouse(d):
    cx=LAMP_X
    # Small attached service building, distant railing and the landing stairs.
    for x in range(498,536,4):
        d.line((x,161+(x-498)//4,x,165+(x-498)//4),fill="#263841")
    d.line((498,161,536,170),fill="#87918a")
    # A sagging service cable joins the cropped ridge's weather mast.
    d.line((522,150,528,155,535,157,543,156,549,155),fill="#52696b")
    d.line((549,154,549,174),fill="#253d49")
    d.line((548,155,548,168),fill="#79908a")
    d.line((546,155,551,155),fill="#80928b")
    d.line((545,173,549,163,552,174),fill="#3f5a5d")
    polygon(d,[(500,151),(511,149),(520,154),(525,158),(525,168),(500,165)],"#465b62")
    polygon(d,[(502,153),(508,147),(514,153),(514,166),(502,165)],"#899083")
    for k in range(3):
        d.line((516,158+k*3,523,160+k*3),fill="#3a5059")
    polygon(d,[(498,154),(506,145),(519,147),(528,157),(514,155),(506,148),(501,155)],"#293c48")
    d.line((499,153,506,145,519,147,527,156),fill="#87958c")
    d.line((508,146,516,154,526,156),fill="#576767")
    d.line((513,147,517,152),fill="#6d7771")
    d.rectangle((517,141,520,147),fill="#5b686a")
    d.rectangle((516,140,520,141),fill="#9c9a85")
    d.rectangle((504,156,510,161),fill="#404b4d")
    d.rectangle((505,156,509,159),fill="#efbc72")
    d.line((507,156,507,161),fill="#526062")
    d.rectangle((517,160,520,162),fill="#b89a67")
    d.line((500,165,513,166,524,168),fill="#9b9e8a")
    # The tapered shaft uses a deliberately asymmetric palette so the beacon
    # reads as a solid, weathered building even when cropped for a phone.
    top, base = 69,162
    half = lambda y: 6.8 + 8*((y-top)/(base-top))**1.15
    for y in range(top,base+1):
        wid=half(y)
        for x in range(math.floor(cx-wid),math.ceil(cx+wid)+1):
            a=(x-(cx-wid))/(2*wid)
            bands=(89 + a*3 <= y <= 96+a*4) or (121+a*4 <= y <= 130+a*5)
            order = 0 if a < .055 else 1 if a < .24 else 2 if a < .51 else 3 if a < .7 else 4 if a < .89 else 5
            palette = ["#7e8379","#dfceaa","#c0b89e","#9a9d8d","#687d80","#344e5b"] if not bands else [
                "#64787a","#698d92","#517781","#3b626e","#2e4d5b","#233b4a"]
            color=palette[order]
            if not bands and R.random() < .075:
                color=["#677575","#c7bc9e","#a9ac96","#929487","#617477","#2d4450"][order]
            d.point((x,y),fill=color)
    # Slightly irregular masonry courses and mortar joints.
    for y in range(75,161,5):
        wid=int(half(y))
        for x in range(cx-wid+1,cx+wid,8):
            x += R.randint(0,3)
            if R.random() < .6:
                d.line((x,y,x+R.randint(1,min(4,max(1,cx+wid-x))),y),fill=R.choice(("#8c9284","#788b87","#60777a")))
                d.point((x,y+1),fill="#73817c")
    # Tall narrow windows with lintels, deep reveals and a warm slit.
    for wx,wy in [(488,81),(487,105),(485,139)]:
        d.rectangle((wx-1,wy-2,wx+2,wy+4),fill="#a79b7f")
        d.rectangle((wx,wy-1,wx+2,wy+3),fill="#2a4149")
        d.line((wx,wy,wx,wy+2),fill="#e8be75")
        d.point((wx+1,wy),fill="#bb9666")
    d.rectangle((cx-3,154,cx+2,162),fill="#303e44")
    d.line((cx-3,154,cx+2,154),fill="#797b6d")
    d.line((cx-2,156,cx-2,161),fill="#987b51")
    for y,w,c in [(162,15,"#acaa8e"),(163,16,"#697f7d"),(164,17,"#415b64")]:
        d.line((cx-w,y,cx+w,y),fill=c)
    # Lantern, sill, balcony rails and copper hood.
    polygon(d,[(cx-8,70),(cx-10,66),(cx+10,66),(cx+7,70)],"#344953")
    d.rectangle((cx-11,65,cx+11,66),fill="#b6a483")
    d.line((cx-12,64,cx+11,64),fill="#697c7b")
    for x in range(cx-11,cx+12,3):
        d.line((x,61,x,64),fill="#4d625f")
    d.line((cx-11,61,cx+11,61),fill="#b2a183")
    d.rectangle((cx-6,54,cx+6,62),fill="#ad8048")
    d.rectangle((cx-5,55,cx+5,60),fill="#ffce76")
    d.rectangle((cx-3,56,cx+2,59),fill="#fff3bb")
    for x in (cx-6,cx-3,cx+3,cx+6):
        d.line((x,54,x,61),fill="#6a7164" if abs(x-cx)>3 else "#bb9658")
    d.line((cx-7,62,cx+7,62),fill="#d5b27c")
    d.line((cx-8,53,cx+8,53),fill="#2a4048")
    polygon(d,[(cx-9,52),(cx-5,49),(cx-1,44),(cx+5,49),(cx+9,52)],"#637b7a")
    polygon(d,[(cx-9,52),(cx-2,46),(cx,45),(cx-2,51)],"#b1aa8b")
    d.line((cx,42,cx,46),fill="#8e9b8d")
    d.point((cx,41),fill="#c0b794")
    # A quiet trail cut into the cliff leads up to the gallery.
    for k in range(8):
        x=450+k*2
        y=172-k
        d.line((x,y,x+4,y),fill=R.choice(("#77827b","#81908a","#546d6d")))


def warden_light(im):
    # A tiny orbiting light above the storm corresponds to the playable core.
    x,y=443,106
    spr=Image.new("RGBA",im.size); d=ImageDraw.Draw(spr)
    trail=continuous([(477,118),(462,119),(448,117),(440,113),(438,109),(443,106)])
    for k,(px,py) in enumerate(trail):
        if k%6<4:
            power=k/len(trail)
            d.point((round(px),round(py)),fill=(102,228,196,round(30+130*power)))
    seed=random.Random(129)
    for i in range(15):
        px,py=trail[seed.randrange(8,len(trail))]
        d.point((int(px)+seed.randint(-1,1),int(py)+seed.randint(-2,2)),fill=(123,238,211,90))
    glow=Image.new("RGBA",im.size); gd=ImageDraw.Draw(glow)
    gd.ellipse((x-3,y-3,x+3,y+3),fill=(90,255,210,174))
    glow=glow.filter(ImageFilter.GaussianBlur(3))
    im.paste(glow,(0,0),glow)
    diamond(d,x,y,2,3,["#e6ffcb","#adf6d1","#58d2c3","#78e4c3"])
    im.paste(spr,(0,0),spr)


def hero():
    im,n=sky()
    cloud_strands(im)
    d=ImageDraw.Draw(im)
    for _ in range(785):
        x=R.randrange(W); y=R.randrange(150)
        strength=R.random()**2 * (.5 + .5 * min(1,x/290)) * (1-.46*y/152)
        star(d,x,y,strength,1)
    for x,y,s in [(366,28,3),(407,75,2),(448,16,2),(534,82,2),(618,22,2),(312,92,2),(162,54,2),(594,56,2),(382,104,2)]:
        star(d,x,y,R.uniform(.63,.94),s)
    moons(d)
    # Very fine streaks of starfall.
    for x,y,l in [(374,45,24),(554,96,15),(294,112,12)]:
        for k in range(l):
            d.point((x+k,y-k//3),fill=(27+k,62+k,74+k))
        d.point((x+l,y-l//3), fill="#87b4b4")
    distant(d)
    sea(im)
    cliff(d)
    lighthouse(d)
    warden_light(im)
    # Falling-off exposure leaves room for the interface while retaining the coast.
    a=np.array(im).astype(float)
    veil=.31+.69 * np.clip((xx-52)/264,0,1)**1.24
    a=a*veil[...,None] + (1-veil[...,None])*colored((4,12,23))
    result=Image.fromarray(np.uint8(np.clip(a,0,255)))
    result.resize((1280,504),Image.Resampling.NEAREST).save(OUT/"watchpost.png", optimize=True)


def glows(points, palette, size=(150,110)):
    w,h=size
    z=Image.new("RGBA",size)
    for x,y,rad,opacity in points:
        gy,gx=np.ogrid[:h,:w]
        strength=np.exp(-(((gx-x)**2+(gy-y)**2)/rad**2)*2.3)*opacity
        glow=Image.new("RGBA",size,palette)
        glow.putalpha(Image.fromarray(strength.astype("uint8")))
        z=Image.alpha_composite(z,glow)
    return z


def sparkles(d,cx,cy,colors):
    for _ in range(54):
        a=R.random()*math.tau
        r=R.uniform(.5,1.25)
        x=int(cx+math.cos(a)*50*r); y=int(cy+math.sin(a)*34*r)
        col=R.choice(colors)
        if R.random()<.14:
            d.line((x-1,y,x+1,y),fill=col); d.line((x,y-2,x,y+2),fill=col)
        else:
            d.point((x,y),fill=col)


def diamond(d,x,y,rx,ry,colors):
    a,b,c,e=colors
    polygon(d,[(x,y-ry),(x+rx,y),(x,y+ry),(x-rx,y)],b)
    polygon(d,[(x,y-ry),(x,y),(x-rx,y)],a)
    polygon(d,[(x,y),(x+rx,y),(x,y+ry)],c)
    polygon(d,[(x,y),(x-rx,y),(x,y+ry)],e)
    d.point((x,y-ry),fill="#e8fbde")


def portal():
    im=glows([(75,53,44,110),(78,88,40,65)],(39,171,159,255))
    layer=Image.new("RGBA",im.size)
    d=ImageDraw.Draw(layer)
    sparkles(d,75,50,["#335c62","#407a76","#75beb0"])
    # A gate on a detached slab of volcanic glass.
    polygon(d,[(39,82),(68,73),(108,76),(116,84),(86,98),(57,95)],"#23454c")
    polygon(d,[(39,82),(57,90),(86,92),(116,82),(110,87),(87,98),(65,98),(47,91)],"#172e3a")
    d.line((43,84,62,91,86,92,114,83),fill="#49847f")
    polygon(d,[(50,82),(72,75),(101,78),(108,82),(86,89),(68,88)],"#416b68")
    # Inner view through the tear.
    oval=[(68,20),(84,17),(95,25),(101,39),(99,57),(92,72),(80,81),(67,80),(56,72),(52,59),(53,43),(59,29)]
    polygon(d,oval,"#0b3946")
    for t in np.arange(0,8,.08):
        r=17*(1-t/9)
        x=77+math.cos(t*1.6)*r
        y=50+math.sin(t*1.6)*r*1.35
        d.line((x,y,x+2,y),fill="#277777" if t<5 else "#31918d")
    for i in range(56):
        x=R.randint(61,91);y=R.randint(30,70)
        if ((x-76)/16)**2+((y-51)/22)**2<1:
            d.point((x,y),fill=R.choice(["#5ac4ad","#457f81","#76d4b8"]))
    # Three offset outlines emulate the bevel on each cut stone.
    for offset,scale,c,thick in [(3,1.18,"#243f46",5),(1,1.16,"#486a6a",4),(0,1.08,"#6bb2a1",3),(0,.995,"#b0f5cf",2),(0,.925,"#46bfa4",1)]:
        ring=[(round(76+(x-76)*scale+offset),round(50+(y-50)*scale)) for x,y in oval]
        d.line([*ring,ring[0]],fill=c,width=thick,joint="curve")
    for x,y in [(58,28),(68,20),(92,30),(98,45),(95,60),(58,69),(53,49),(72,80)]:
        d.line((x-3,y-2,x+2,y+1),fill="#223e46",width=2)
        d.point((x-1,y-3),fill="#add8b4")
    for x,y in [(52,81),(96,81),(46,87),(104,75)]:
        diamond(d,x,y,3,5,["#9ccaa7","#5e9f91","#36575b","#436f68"])
    return Image.alpha_composite(im,layer)


def talent():
    stars=[(76,57,7),(42,69,4),(28,56,2),(47,37,3),(65,24,3),(89,31,4),
           (105,51,3),(119,41,2),(100,74,4),(114,86,2),(66,84,4),(58,94,2)]
    im=glows([(76,55,52,80),*[(x,y,3*r,105) for x,y,r in stars]],(150,88,228,255))
    l=Image.new("RGBA",im.size);d=ImageDraw.Draw(l)
    sparkles(d,74,54,["#604670","#7a5b94","#b08dcc"])
    edges=[(0,1),(1,2),(1,3),(3,4),(4,5),(5,0),(5,6),(6,7),(0,8),(8,9),(8,6),(0,10),(10,11)]
    for a,b in edges:
        xa,ya,_=stars[a];xb,yb,_=stars[b]
        d.line((xa,ya+1,xb,yb+1),fill="#4f3e72",width=2)
        d.line((xa,ya,xb,yb),fill="#a589c4")
    # Concentric, partially broken orbit around the major stellar knot.
    d.arc((63,44,89,70),23,104,fill="#a17cc6")
    d.arc((63,44,89,70),161,255,fill="#8a6eb4")
    for x,y,r in stars:
        diamond(d,x,y,r,r+2,["#e2c5f1","#c39bea","#8871ba","#a983c8"])
        d.point((x,y-1),fill="#fff0e5")
    d.line((76,42,76,47),fill="#ddd2e5")
    d.line((76,66,76,71),fill="#aaa0c3")
    return Image.alpha_composite(im,l)


def orbit(d,front):
    pts=[]
    for i in range(0,201):
        a=i/200*math.tau
        if (math.sin(a)>0)!=front:
            if len(pts)>1: d.line(pts,fill="#d8ad67" if front else "#84683e")
            pts=[]; continue
        u=50*math.cos(a);v=11*math.sin(a)
        x=76+u*.96+v*.28; y=57-u*.28+v*.96
        pts.append((round(x),round(y)))
    if len(pts)>1:d.line(pts,fill="#ffe4a0" if front else "#84683e")


def core():
    im=glows([(76,52,49,95),(76,56,25,165)],(219,143,50,255))
    l=Image.new("RGBA",im.size);d=ImageDraw.Draw(l)
    sparkles(d,75,54,["#6b5945","#947348","#e6bf76"])
    orbit(d,False)
    # A sharp translucent orthorhombic crystal, divided into irregular facets.
    p=[(78,12),(94,32),(97,48),(84,75),(73,91),(58,72),(53,53),(62,32)]
    polygon(d,p,"#a2643a")
    for points,color in [
        ([(78,12),(62,32),(66,48),(74,35)],"#ffdb85"),
        ([(78,12),(74,35),(84,41),(94,32)],"#ffebaf"),
        ([(78,12),(84,41),(94,32)],"#e8bd70"),
        ([(62,32),(53,53),(66,48)],"#c99555"),
        ([(53,53),(58,72),(68,63),(66,48)],"#ab7547"),
        ([(66,48),(74,35),(84,41),(80,59),(68,63)],"#f8c76d"),
        ([(84,41),(94,32),(97,48),(88,57),(80,59)],"#c98b4a"),
        ([(68,63),(80,59),(73,91)],"#e9a84f"),
        ([(58,72),(68,63),(73,91)],"#cc8b46"),
        ([(80,59),(88,57),(84,75),(73,91)],"#bf793a"),
        ([(88,57),(97,48),(84,75)],"#96623b"),
    ]:polygon(d,points,color)
    d.line((62,32,78,12,94,32),fill="#ffedac")
    d.line((78,13,74,35,66,48,68,63),fill="#ffe8a0")
    d.line((74,35,84,41),fill="#fff1b8")
    d.line((53,53,66,48),fill="#ebbe71")
    d.line((84,41,80,59,73,90),fill="#ffd57a")
    orbit(d,True)
    for x,y,r in [(34,70,2),(115,40,2),(100,20,1)]:
        diamond(d,x,y,r,r+1,["#ffdf8a","#e1b76c","#a27846","#bc925a"])
    return Image.alpha_composite(im,l)


if __name__=="__main__":
    hero()
    for name,draw in [("daily",portal),("talent",talent),("core",core)]:
        draw().resize((300,220),Image.Resampling.NEAREST).save(OUT/f"{name}.png",optimize=True)
