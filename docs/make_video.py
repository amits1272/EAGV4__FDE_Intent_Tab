"""Render the 'How Tab Intent Agent works' explainer (1280x720, 30fps) to MP4."""
import subprocess, sys, math
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1280, 720, 30
OUT = sys.argv[1]

F = "/usr/share/fonts/opentype/inter/Inter-{}.otf"
def font(w, s): return ImageFont.truetype(F.format(w), s)
MONO = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 15)
MONO_S = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 13)
T_XL, T_L, T_M, T_S, T_XS = font("Bold", 64), font("Bold", 34), font("SemiBold", 22), font("Medium", 17), font("Regular", 14)

BG = (15, 18, 26); PANEL = (24, 29, 40); LINE = (52, 60, 78); FG = (236, 239, 244); MUTED = (148, 158, 178)
BLUE = (64, 132, 255); GREEN = (46, 190, 120); RED = (240, 90, 90); YELLOW = (245, 190, 60); PURPLE = (160, 110, 250)

def ease(t): t = max(0, min(1, t)); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t
def mix(c1, c2, t): return tuple(int(lerp(a, b, t)) for a, b in zip(c1, c2))
def fade(c, a): return mix(BG, c, a)

TABS = [  # title, mission color
    ("Flights to New Delhi", BLUE), ("pandas.merge docs", RED), ("New Delhi hotels", BLUE),
    ("merge returns empty df", RED), ("LLM agents lecture", GREEN)]
GROUPS = [("Plan Delhi trip", BLUE, [0, 2]), ("Fix pandas bug", RED, [1, 3]), ("Learning", GREEN, [4])]

def text_c(d, xy, s, f, fill):
    w = d.textlength(s, font=f); d.text((xy[0] - w / 2, xy[1]), s, font=f, fill=fill)

def caption(d, s, a=1):
    text_c(d, (W / 2, 650), s, T_M, fade(FG, a))

def browser(d, x, y, w, h, a=1):
    d.rounded_rectangle((x, y, x + w, y + h), 14, fill=fade(PANEL, a), outline=fade(LINE, a), width=2)
    for i, c in enumerate([RED, YELLOW, GREEN]):
        d.ellipse((x + 16 + i * 20, y + 14, x + 28 + i * 20, y + 26), fill=fade(c, a))
    d.rounded_rectangle((x + 16, y + 82, x + w - 16, y + 110), 8, fill=fade((34, 40, 54), a))
    d.text((x + 28, y + 87), "https://", font=T_XS, fill=fade(MUTED, a))

def tab(d, x, y, title, color, a=1, w=150, group_color=None):
    d.rounded_rectangle((x, y, x + w, y + 34), 8, fill=fade((40, 47, 63), a),
                        outline=fade(group_color, a) if group_color else None, width=3 if group_color else 1)
    d.ellipse((x + 10, y + 12, x + 20, y + 22), fill=fade(color, a))
    t = title if len(title) < 19 else title[:17] + "…"
    d.text((x + 26, y + 9), t, font=T_XS, fill=fade(FG, a))

def box(d, cx, cy, w, h, title, sub, color, a=1, glow=0):
    if glow > 0:
        d.rounded_rectangle((cx - w / 2 - 6, cy - h / 2 - 6, cx + w / 2 + 6, cy + h / 2 + 6), 18, outline=fade(color, a * glow), width=4)
    d.rounded_rectangle((cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2), 14, fill=fade(PANEL, a), outline=fade(color, a), width=3)
    text_c(d, (cx, cy - 26), title, T_M, fade(FG, a)); text_c(d, (cx, cy + 6), sub, T_XS, fade(MUTED, a))

def arrow(d, x1, y1, x2, y2, color, a=1):
    d.line((x1, y1, x2, y2), fill=fade(color, a), width=3)
    ang = math.atan2(y2 - y1, x2 - x1)
    for s in (-1, 1):
        d.line((x2, y2, x2 - 12 * math.cos(ang + s * 0.45), y2 - 12 * math.sin(ang + s * 0.45)), fill=fade(color, a), width=3)

def pill(d, cx, cy, s, color, a=1):
    w = d.textlength(s, font=MONO) + 24
    d.rounded_rectangle((cx - w / 2, cy - 15, cx + w / 2, cy + 15), 15, fill=fade(color, a))
    text_c(d, (cx, cy - 9), s, MONO, fade((10, 12, 18), a))

def side_panel(d, x, a=1):
    d.rounded_rectangle((x, 140, x + 330, 600), 12, fill=fade((30, 36, 50), a), outline=fade(LINE, a), width=2)
    d.text((x + 18, 156), "Tab Intent Agent", font=T_M, fill=fade(FG, a))
    d.text((x + 18, 186), "Groups your tabs by goal", font=T_XS, fill=fade(MUTED, a))

def button(d, x, y, label, a=1, pressed=0):
    c = mix(BLUE, (120, 170, 255), pressed)
    d.rounded_rectangle((x, y, x + 190, y + 40), 8, fill=fade(c, a))
    text_c(d, (x + 95, y + 10), label, T_S, fade((255, 255, 255), a))

def cursor(d, x, y, a=1):
    pts = [(x, y), (x, y + 26), (x + 7, y + 20), (x + 13, y + 32), (x + 18, y + 30), (x + 12, y + 18), (x + 21, y + 18)]
    d.polygon(pts, fill=fade((255, 255, 255), a), outline=fade((0, 0, 0), a))

# ---------- scenes: each takes (d, t_local, dur) ----------
def s_title(d, t, dur):
    a = ease(t / 0.8) * ease((dur - t) / 0.5)
    text_c(d, (W / 2, 250), "Tab Intent Agent", T_XL, fade(FG, a))
    text_c(d, (W / 2, 340), "Sort your tabs by intent, not by website", T_M, fade(MUTED, a))
    text_c(d, (W / 2, 390), "An LLM agent Chrome extension · EAG V4 Session 1", T_S, fade(BLUE, a))

def s_messy(d, t, dur):
    a = ease(t / 0.5) * ease((dur - t) / 0.4)
    browser(d, 140, 120, 1000, 460, a)
    for i, (title, c) in enumerate(TABS):
        ta = a * ease((t - 0.3 - i * 0.35) / 0.4)
        tab(d, 160 + i * 160, 46 + 120 - 10 * (1 - ta), title, c, ta)
    text_c(d, (W / 2, 330), "5 tabs · 3 different goals · all mixed up", T_L, fade(FG, a * ease((t - 2.2) / 0.6)))
    caption(d, "The problem: tab managers sort by website, not by what you're doing", a * ease((t - 3) / 0.6))

def s_open(d, t, dur):
    a = ease((dur - t) / 0.4)
    browser(d, 140, 120, 1000, 460, a)
    for i, (title, c) in enumerate(TABS): tab(d, 160 + i * 160, 156, title, c, a)
    px = lerp(1180, 790, ease((t - 0.4) / 0.7))
    side_panel(d, px, a)
    press = 1 if 2.2 < t < 2.6 else 0
    button(d, px + 18, 220, "Find my missions", a, press)
    cx, cy = lerp(500, px + 120, ease((t - 1.2) / 0.9)), lerp(450, 240, ease((t - 1.2) / 0.9))
    cursor(d, cx, cy, a)
    if press: d.ellipse((cx - 18, cy - 18, cx + 18, cy + 18), outline=fade((255, 255, 255), a), width=2)
    caption(d, "1. Open the side panel and press  Find my missions", a * ease(t / 0.5))

LOOP = [  # (from, to, label, color, log line)
    ("A", "G", "prompt + 3 tools", PURPLE, None),
    ("G", "A", "list_tabs()", YELLOW, "Step 1: list_tabs()"),
    ("A", "C", "chrome.tabs.query", BLUE, None),
    ("C", "A", "5 tabs", BLUE, None),
    ("A", "G", "here are the tabs", PURPLE, None),
    ("G", "A", "group_tabs() ×2", YELLOW, 'Step 2: group_tabs("Plan Delhi trip")'),
    ("A", "C", "chrome.tabs.group", BLUE, 'Step 2: group_tabs("Fix pandas bug")'),
    ("C", "A", "group ids", BLUE, None),
    ("G", "A", "report_missions()", GREEN, "Step 3: report_missions(3)"),
]
POS = {"A": (330, 300), "G": (950, 200), "C": (950, 430)}

def s_loop(d, t, dur):
    a = ease(t / 0.5) * ease((dur - t) / 0.4)
    text_c(d, (W / 2, 40), "2. The agent loop", T_L, fade(FG, a))
    box(d, *POS["A"], 260, 110, "Agent loop", "agent.js (your extension)", PURPLE, a)
    box(d, *POS["G"], 240, 100, "Gemini (LLM)", "decides what to do", YELLOW, a)
    box(d, *POS["C"], 240, 100, "Chrome tools", "tools.js → tabs, groups", BLUE, a)
    for k in ("G", "C"):
        x1, y1 = POS["A"][0] + 130, POS["A"][1]; x2, y2 = POS[k][0] - 120, POS[k][1]
        d.line((x1, y1, x2, y2), fill=fade(LINE, a), width=2)
    step_dur = (dur - 1.2) / len(LOOP)
    log = []
    for i, (f, to, label, col, line) in enumerate(LOOP):
        st = 0.6 + i * step_dur; p = (t - st) / (step_dur * 0.8)
        if t >= st + step_dur * 0.8 and line: log.append(line)
        if 0 <= p <= 1:
            p = ease(p)
            fx, fy = (POS[f][0] + (130 if f == "A" else -120), POS[f][1])
            tx, ty = (POS[to][0] + (130 if to == "A" else -120), POS[to][1])
            x, y = lerp(fx, tx, p), lerp(fy, ty, p)
            pill(d, x, y - 26, label, col, a)
            d.ellipse((x - 8, y - 8, x + 8, y + 8), fill=fade(col, a))
            box(d, *POS[to], *(260, 110) if to == "A" else (240, 100),
                *{"A": ("Agent loop", "agent.js (your extension)"), "G": ("Gemini (LLM)", "decides what to do"), "C": ("Chrome tools", "tools.js → tabs, groups")}[to],
                {"A": PURPLE, "G": YELLOW, "C": BLUE}[to], a, glow=p)
    # agent log
    d.rounded_rectangle((90, 430, 600, 600), 10, fill=fade((10, 12, 18), a), outline=fade(LINE, a), width=2)
    d.text((106, 442), "AGENT LOG", font=T_XS, fill=fade(MUTED, a))
    for j, l in enumerate(log[-5:]): d.text((106, 468 + j * 24), f"{j + 1}. {l}", font=MONO_S, fill=fade(GREEN, a))
    caption(d, "The LLM only asks for tools by name. The extension runs them and reports back.", a * ease((t - 1) / 0.6))

def tab_slots():
    slots = {}; x = 160
    for gi, (name, col, idx) in enumerate(GROUPS):
        slots[("g", gi)] = x; x += 12
        for i in idx: slots[i] = x; x += 152
        x += 14
    return slots

def s_group(d, t, dur):
    a = ease(t / 0.4) * ease((dur - t) / 0.4)
    browser(d, 140, 120, 1000, 460, a)
    slots = tab_slots(); p = ease((t - 0.8) / 1.4)
    for gi, (name, col, idx) in enumerate(GROUPS):
        ga = a * ease((t - 2.0) / 0.5)
        gx0 = slots[("g", gi)]; gx1 = slots[idx[-1]] + 150
        d.rounded_rectangle((gx0 - 4, 132, gx1 + 4, 150), 6, fill=fade(col, ga))
        d.text((gx0 + 6, 133), name, font=T_XS, fill=fade((10, 12, 18), ga))
    for i, (title, c) in enumerate(TABS):
        x = lerp(160 + i * 160, slots[i], p)
        gcol = next(col for _, col, idx in GROUPS if i in idx)
        tab(d, x, 156, title, c, a, group_color=gcol if p > 0.95 else None)
    text_c(d, (W / 2, 300), "Tabs regrouped by goal", T_L, fade(FG, a * ease((t - 2.4) / 0.5)))
    caption(d, "3. Chrome tab groups are created by the agent's group_tabs calls", a * ease((t - 0.3) / 0.5))

CARDS = [("Plan Delhi trip", BLUE, "Flights compared, hotel not booked", "Book the hotel for Jan 12–18"),
         ("Fix pandas bug", RED, "Likely cause found: dtype mismatch", "Cast user_id to int, re-run merge"),
         ("Learning", GREEN, "Lecture half watched", "Finish at 34:10, take notes")]

def card(d, x, y, c, a=1, w=520):
    name, col, status, nxt = c
    d.rounded_rectangle((x, y, x + w, y + 104), 12, fill=fade(PANEL, a), outline=fade(col, a), width=3)
    d.text((x + 18, y + 12), name, font=T_M, fill=fade(FG, a))
    d.text((x + 18, y + 44), status, font=T_XS, fill=fade(MUTED, a))
    d.text((x + 18, y + 70), "Next: " + nxt, font=T_S, fill=fade(col, a))

def s_cards(d, t, dur):
    a = ease(t / 0.4) * ease((dur - t) / 0.4)
    text_c(d, (W / 2, 60), "4. Your missions", T_L, fade(FG, a))
    for i, c in enumerate(CARDS):
        ca = a * ease((t - 0.4 - i * 0.5) / 0.5)
        card(d, 380, 140 + i * 130 + 20 * (1 - ca), c, ca)
    caption(d, "Each mission: a goal, where you are, and one concrete next step", a * ease((t - 1.8) / 0.5))

def s_save(d, t, dur):
    a = ease(t / 0.4) * ease((dur - t) / 0.4)
    text_c(d, (W / 2, 60), "5. Save & close  →  Resume later", T_L, fade(FG, a))
    # phase 1 save (0-3s), phase 2 resume (3-6s)
    sp = ease((t - 1.0) / 0.8); rp = ease((t - 3.6) / 0.8)
    for i, (title, c) in enumerate([TABS[0], TABS[2]]):
        ta = a * (1 - sp + rp)
        tab(d, 420 + i * 230, 150, title, c, max(0, min(1, ta)), w=210, group_color=BLUE)
    card(d, 380, 220, CARDS[0], a * (1 - sp * 0.6 + rp * 0.6))
    # saved box
    sa = a * sp * (1 - rp)
    d.rounded_rectangle((380, 360, 900, 450), 12, fill=fade((30, 36, 50), sa), outline=fade(LINE, sa), width=2)
    d.text((398, 372), "SAVED MISSIONS", font=T_XS, fill=fade(MUTED, sa))
    d.text((398, 396), "Plan Delhi trip · 2 tabs · saved just now", font=T_S, fill=fade(FG, sa))
    button(d, 700, 470, "Save & close" if t < 3.2 else "Resume", a, 1 if (1.0 < t < 1.3 or 3.6 < t < 3.9) else 0)
    cursor(d, 800, 492, a)
    msg = "Tabs closed and stored in chrome.storage" if t < 3.2 else "One click: tabs reopen as a named group"
    caption(d, msg, a * ease((t - 0.6) / 0.4))

def s_guard(d, t, dur):
    a = ease(t / 0.4) * ease((dur - t) / 0.4)
    text_c(d, (W / 2, 80), "Built-in guardrails", T_L, fade(FG, a))
    items = [("No close tool", "the agent can read and group, never close tabs"),
             ("8-step cap", "the loop always ends"),
             ("Ids checked", "invented tab ids are ignored"),
             ("Retries", "90s timeout, 3 attempts on 429/503"),
             ("Private", "only titles + URLs sent; key stays in your browser")]
    for i, (h, s) in enumerate(items):
        ia = a * ease((t - 0.3 - i * 0.35) / 0.4)
        y = 160 + i * 82
        d.rounded_rectangle((260, y, 1020, y + 64), 12, fill=fade(PANEL, ia), outline=fade(GREEN, ia), width=2)
        d.text((290, y + 10), "✓  " + h, font=T_M, fill=fade(GREEN, ia))
        d.text((290, y + 38), s, font=T_XS, fill=fade(MUTED, ia))

def s_end(d, t, dur):
    a = ease(t / 0.6)
    text_c(d, (W / 2, 240), "Tab Intent Agent", T_XL, fade(FG, a))
    text_c(d, (W / 2, 335), "github.com/amits1272/EAGV4__FDE_Intent_Tab", T_M, fade(BLUE, a))
    text_c(d, (W / 2, 385), "list_tabs  →  group_tabs  →  report_missions", MONO, fade(MUTED, a))
    text_c(d, (W / 2, 440), "EAG V4 · The School of AI · Amit", T_S, fade(MUTED, a))

SCENES = [(s_title, 4), (s_messy, 6), (s_open, 4), (s_loop, 18), (s_group, 5), (s_cards, 5), (s_save, 6), (s_guard, 5), (s_end, 4)]

def render(only=None):
    ff = None
    if only is None:
        ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                               "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast",
                               "-crf", "23", "-movflags", "+faststart", OUT], stdin=subprocess.PIPE)
    t0 = 0
    for fn, dur in SCENES:
        n = int(dur * FPS)
        for k in range(n):
            gt = t0 + k / FPS
            if only is not None and not any(abs(gt - s) < 0.5 / FPS for s in only): continue
            img = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(img)
            fn(d, k / FPS, dur)
            if ff: ff.stdin.write(img.tobytes())
            else: img.save(f"/tmp/video/still_{gt:05.1f}.png")
        t0 += dur
    if ff: ff.stdin.close(); ff.wait(); print("done", OUT, t0, "s")

if __name__ == "__main__":
    if len(sys.argv) > 2: render([float(x) for x in sys.argv[2:]])
    else: render()
