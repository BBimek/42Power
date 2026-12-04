"""Build the Leader Hub pitch deck in the Škoda look: docs/presentation/leader-hub.pptx.

Run from the repository root with the project Python: .venv/bin/python docs/presentation/tools/build_pptx.py
"""
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Emu, Inches, Pt

OUT = Path(__file__).resolve().parents[1] / "leader-hub.pptx"

# Škoda colours: Emerald Green and Electric Green, with quiet neutrals.
EMERALD = RGBColor(0x0E, 0x3A, 0x2F)
ELECTRIC = RGBColor(0x78, 0xFA, 0xAE)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
LIGHT = RGBColor(0xF3, 0xF7, 0xF5)
LINE = RGBColor(0xD6, 0xE2, 0xDC)
MUTED = RGBColor(0x4F, 0x66, 0x5D)
ON_DARK = RGBColor(0xC9, 0xDE, 0xD4)
DARK_CARD = RGBColor(0x16, 0x4A, 0x3D)
FONT = "Arial"

prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
BLANK = prs.slide_layouts[6]
W, H = prs.slide_width, prs.slide_height


def background(slide, color):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def ring(slide, x, y, d, color=ELECTRIC, width=1.25):
    """The thin Electric ring used in the Leader Hub hero cards."""
    s = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x), Inches(y), Inches(d), Inches(d))
    s.fill.background()
    s.line.color.rgb = color
    s.line.width = Pt(width)
    s.shadow.inherit = False
    s.name = "Ring"
    return s


def text(slide, x, y, w, h, runs, size=18, color=EMERALD, bold=False, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, spacing=1.1, name=None):
    """runs: a string, or a list of paragraphs; each paragraph is a string or a list of (text, options) runs."""
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    if name:
        box.name = name
    tf = box.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = anchor
    paragraphs = runs if isinstance(runs, list) else [runs]
    for i, para in enumerate(paragraphs):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        p.line_spacing = spacing
        parts = para if isinstance(para, list) else [(para, {})]
        for chunk, opts in parts:
            r = p.add_run()
            r.text = chunk
            f = r.font
            f.name = FONT
            f.size = Pt(opts.get("size", size))
            f.bold = opts.get("bold", bold)
            f.color.rgb = opts.get("color", color)
    return box


def rect(slide, x, y, w, h, fill, line=None, radius=0.08, name=None):
    s = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    s.adjustments[0] = radius
    s.fill.solid()
    s.fill.fore_color.rgb = fill
    if line:
        s.line.color.rgb = line
        s.line.width = Pt(1.25)
    else:
        s.line.fill.background()
    s.shadow.inherit = False
    if name:
        s.name = name
    return s


def badge(slide, x, y, label, d=0.62, fill=ELECTRIC, color=EMERALD, size=20):
    s = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x), Inches(y), Inches(d), Inches(d))
    s.fill.solid()
    s.fill.fore_color.rgb = fill
    s.line.fill.background()
    s.shadow.inherit = False
    tf = s.text_frame
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    r = p.add_run()
    r.text = label
    r.font.name, r.font.size, r.font.bold, r.font.color.rgb = FONT, Pt(size), True, color
    return s


def kicker(slide, label, dark=False):
    text(slide, 0.8, 0.6, 11, 0.4, label.upper(), size=13, bold=True, color=ELECTRIC if dark else RGBColor(0x1E, 0x8C, 0x5A), name="Kicker")


def title(slide, words, dark=False, y=0.98, size=36):
    """words: list of (text, accent?)"""
    runs = [(t, {"color": (ELECTRIC if a else WHITE) if dark else (RGBColor(0x1E, 0x8C, 0x5A) if a else EMERALD)}) for t, a in words]
    text(slide, 0.8, y, 11.7, 1.2, [runs], size=size, name="Title")


def footer(slide, n, dark=False):
    c = ON_DARK if dark else MUTED
    text(slide, 0.8, 7.0, 6, 0.3, "Leader Hub · Team 42Power", size=10, color=c, name="Footer")
    text(slide, 11.5, 7.0, 1.03, 0.3, str(n), size=10, color=c, align=PP_ALIGN.RIGHT, name="Slide number")


def notes(slide, words):
    slide.notes_slide.notes_text_frame.text = words


# 1. Who we are -------------------------------------------------------------
s = prs.slides.add_slide(BLANK)
background(s, EMERALD)
ring(s, 9.4, -1.6, 5.4)
ring(s, 10.35, -0.65, 3.5, width=0.75)
kicker(s, "Team 42Power · New leader onboarding", dark=True)
text(s, 0.8, 1.05, 9, 1.3, [[("Leader ", {"color": WHITE}), ("Hub", {"color": ELECTRIC})]], size=66, name="Title")
text(s, 0.8, 2.35, 8.2, 0.9, "Your first 90 days as a leader: learn by doing, find answers fast, know who to call.", size=20, color=ON_DARK)
team = [
    ("Ondřej Šimek", "Leader Hub app, knowledge library and the AI pipeline"),
    ("Alexey Afanasyev", "Leader on Duty: game design, levels and content"),
    ("Denis Bykov", "Leader on Duty: gameplay, testing and setup"),
    ("John Tadrous", "Training Academy prototype and the AI coach"),
]
for i, (name, role) in enumerate(team):
    x = 0.8 + i * 3.0
    bar = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(4.35), Inches(0.06), Inches(1.25))
    bar.fill.solid(); bar.fill.fore_color.rgb = ELECTRIC; bar.line.fill.background(); bar.shadow.inherit = False
    text(s, x + 0.25, 4.35, 2.55, 0.45, name, size=19, bold=True, color=WHITE)
    text(s, x + 0.25, 4.85, 2.55, 0.9, role, size=13, color=ON_DARK, spacing=1.15)
text(s, 0.8, 6.55, 11, 0.4, "Hackathon “New Leader gamified onboarding journey” · 3–4 December 2026", size=12, color=ON_DARK)
notes(s, "15 s. We are team 42Power: Ondřej built the hub and the library, Alexey and Denis the Leader on Duty game, John the Training Academy prototype and the AI coach. Our project is Leader Hub, onboarding for new team leaders.")

# 2. Struggles --------------------------------------------------------------
s = prs.slides.add_slide(BLANK)
background(s, WHITE)
kicker(s, "What we found")
title(s, [("Three things new leaders ", False), ("struggle with", True)])
struggles = [
    ("1", "Scattered information", "Slides, PDFs and recordings sit in different places. When a question comes up, nobody knows where the answer is."),
    ("2", "Many new people", "A new team, a manager, HR, safety, IT. Who do I ask, where do they sit, and are they at work today?"),
    ("3", "Unfamiliar systems and situations", "New rules, processes and the first conflicts all come in week one. A final quiz is easy to answer with AI, so nobody practises."),
]
for i, (n, head, body) in enumerate(struggles):
    x = 0.8 + i * 4.0
    rect(s, x, 2.35, 3.7, 3.6, LIGHT, line=LINE, name=f"Struggle {n}")
    badge(s, x + 0.35, 2.65, n)
    text(s, x + 0.35, 3.5, 3.0, 0.9, head, size=21, bold=True, spacing=1.05)
    text(s, x + 0.35, 4.4, 3.05, 1.5, body, size=14, color=MUTED, spacing=1.2)
text(s, 0.8, 6.4, 11.7, 0.4, [[("The first 90 days decide how a leader starts. ", {"bold": True}), ("They should practise, not just read.", {"color": RGBColor(0x1E, 0x8C, 0x5A), "bold": True})]], size=16)
footer(s, 2)
notes(s, "15 s. We looked at where new leaders get stuck. One: information is scattered. Two: many new people at once. Three: unfamiliar systems, rules and situations; and the final quiz is easy to outsource to AI.")

# 3. One answer for each struggle --------------------------------------------
s = prs.slides.add_slide(BLANK)
background(s, LIGHT)
kicker(s, "Our solution")
title(s, [("One hub, ", False), ("one answer", True), (" for each struggle", False)])
rows = [
    ("Scattered information", "Knowledge library", "Every onboarding material in one place, filtered by topic. Ask a question and get an answer with links to the sources."),
    ("Many new people", "My people", "Your manager, team and key contacts: their room, what to ask them about, and who is at work right now."),
    ("Unfamiliar systems", "Leader on Duty", "A shift game and the start page: practise the rules, processes and first conflicts before they happen for real."),
]
for i, (pain, feature, body) in enumerate(rows):
    y = 2.2 + i * 1.38
    main = feature == "Leader on Duty"
    rect(s, 0.8, y, 11.73, 1.25, EMERALD if main else WHITE, line=None if main else LINE, radius=0.12, name=f"Answer {i + 1}")
    text(s, 1.15, y, 2.8, 1.25, pain, size=16, color=ON_DARK if main else MUTED, anchor=MSO_ANCHOR.MIDDLE)
    text(s, 3.85, y, 0.5, 1.25, "→", size=26, bold=True, color=ELECTRIC if main else RGBColor(0x1E, 0x8C, 0x5A), anchor=MSO_ANCHOR.MIDDLE)
    text(s, 4.45, y, 3.1, 1.25, feature, size=21, bold=True, color=ELECTRIC if main else EMERALD, anchor=MSO_ANCHOR.MIDDLE)
    text(s, 7.75, y, 4.55, 1.25, body, size=13.5, color=WHITE if main else MUTED, anchor=MSO_ANCHOR.MIDDLE, spacing=1.15)
text(s, 0.8, 6.45, 11.7, 0.35, "In Czech and English, on a computer or a phone. Runs with make or Docker.", size=13, color=MUTED)
footer(s, 3)
notes(s, "30 s. Leader Hub answers each struggle. Scattered information: the knowledge library with an assistant that cites its sources. Many new people: My people. Unfamiliar systems: that is what the game is for, Leader on Duty, and it is the start page.")

# 4. Leader on Duty ---------------------------------------------------------
s = prs.slides.add_slide(BLANK)
background(s, EMERALD)
ring(s, 10.9, -2.5, 4.2)
kicker(s, "The main feature", dark=True)
title(s, [("Leader on Duty: ", False), ("learn the rules by living them", True)], dark=True)
steps = [
    ("1", "Run a shift", "Each level is one shift on a plant map, 5–15 minutes."),
    ("2", "Send the right people", "Tasks need team members with the right skills. You can't be everywhere."),
    ("3", "Decide by company rules", "Answer emails and make calls. Good calls open bonus tasks, bad ones come back."),
    ("4", "Settle real conflicts", "A 🔥 major conflict opens a case you solve with the library and your contacts."),
]
for i, (n, head, body) in enumerate(steps):
    x = 0.8 + i * 3.0
    rect(s, x, 2.45, 2.75, 3.2, DARK_CARD, radius=0.08, name=f"Step {n}")
    badge(s, x + 0.3, 2.75, n, d=0.56, size=18)
    text(s, x + 0.3, 3.55, 2.2, 0.8, head, size=18, bold=True, color=WHITE, spacing=1.05)
    text(s, x + 0.3, 4.4, 2.2, 1.2, body, size=13, color=ON_DARK, spacing=1.2)
text(s, 0.8, 6.05, 9.2, 0.6, "XP, ranks and 3 stars per level. A knowledge test lets experienced leaders skip what they already know.", size=14, color=ON_DARK)
footer(s, 4, dark=True)
notes(s, "15 s. In the game you run shifts: send people with the right skills, decide by company rules, and major conflicts open real cases. Experienced leaders take a test and skip ahead.")

# 5. Why it stands out ------------------------------------------------------
s = prs.slides.add_slide(BLANK)
background(s, WHITE)
kicker(s, "Why it works")
title(s, [("Practice that uses the ", False), ("real", True), (" materials and people", False)])
points = [
    ("AI can't play it for you", "Stars come from sending the right people at the right time, not from a list of questions."),
    ("Everything is connected", "Conflicts in the game send you to the library and to My people, the same tools you use at work."),
    ("Answers with sources", "The library assistant answers only from the company materials and links each source."),
    ("Ready for HR", "All content is JSON with admin editors, in Czech and English. HR adds shifts and cases without code."),
]
for i, (head, body) in enumerate(points):
    x = 0.8 + (i % 2) * 5.95
    y = 2.35 + (i // 2) * 2.05
    rect(s, x, y, 5.75, 1.8, LIGHT, line=LINE, name=f"Point {i + 1}")
    badge(s, x + 0.3, y + 0.3, "✓", d=0.5, size=16)
    text(s, x + 1.0, y + 0.3, 4.5, 0.5, head, size=18, bold=True)
    text(s, x + 1.0, y + 0.8, 4.5, 0.95, body, size=13.5, color=MUTED, spacing=1.2)
footer(s, 5)
notes(s, "15 s. AI can't play the map for you, the game and the tools are connected, answers come with sources, and HR can edit everything without code.")

# 6. Demo -------------------------------------------------------------------
s = prs.slides.add_slide(BLANK)
background(s, EMERALD)
kicker(s, "Demo · Leader on Duty", dark=True)
ASSETS = OUT.parent / "assets"
if (ASSETS / "demo.mp4").is_file():
    # 16:9 video, centred; click it in the slide show to play.
    vw, vh = 5.6 * 16 / 9, 5.6
    s.shapes.add_movie(str(ASSETS / "demo.mp4"), Inches((13.333 - vw) / 2), Inches(1.15), Inches(vw), Inches(vh),
                       poster_frame_image=str(ASSETS / "demo-poster.jpg"), mime_type="video/mp4")
else:
    rect(s, 0.8, 1.15, 11.73, 5.6, DARK_CARD, line=ELECTRIC, radius=0.03, name="Demo video")
    text(s, 0.8, 1.15, 11.73, 5.6, [[("▶  Demo video", {"bold": True, "color": WHITE, "size": 28})],
                                    [("Save the recording as docs/presentation/assets/demo.mp4 and rebuild", {"color": ON_DARK, "size": 14})]],
         align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, spacing=1.6)
notes(s, "68 s video, no sound: click it to play and talk over it. 1) You send the people with the right skills to the incident. 2) You make the call by company rules, and the game tells you why it was right and unlocks the handbook rule. 3) Emails like this one arrive at the same time, just as in real life. Then the video shows the learning journey, My people and the Knowledge library: say they are one click away in the same app.")

# 7. What's next ------------------------------------------------------------
s = prs.slides.add_slide(BLANK)
background(s, LIGHT)
kicker(s, "What's next")
title(s, [("Three steps to ", False), ("real use", True)])
nexts = [
    ("Real content and sign-in", "Load the real onboarding materials and contacts, and use company sign-in instead of test accounts."),
    ("Pilot with new leaders", "Five new leaders for 90 days. Measure time to the first answer, test scores and their feedback."),
    ("HR view", "See the weak topics across leaders and add new shifts and cases where people struggle."),
]
for i, (head, body) in enumerate(nexts):
    y = 2.3 + i * 1.45
    rect(s, 0.8, y, 11.73, 1.25, WHITE, line=LINE, radius=0.12, name=f"Next {i + 1}")
    badge(s, 1.15, y + 0.31, str(i + 1))
    text(s, 2.1, y, 3.6, 1.25, head, size=20, bold=True, anchor=MSO_ANCHOR.MIDDLE)
    text(s, 5.8, y, 6.4, 1.25, body, size=14, color=MUTED, anchor=MSO_ANCHOR.MIDDLE, spacing=1.2)
footer(s, 7)
notes(s, "30 s. Next: real materials and company sign-in, a 90-day pilot with five new leaders, and an HR view of weak topics so HR knows what to add.")

# 8. Thank you --------------------------------------------------------------
s = prs.slides.add_slide(BLANK)
background(s, EMERALD)
ring(s, 9.4, -1.6, 5.4)
ring(s, 10.35, -0.65, 3.5, width=0.75)
ring(s, -2.2, 4.6, 4.6, width=0.75)
text(s, 0.8, 2.6, 11.73, 1.2, [[("Leader ", {"color": WHITE}), ("Hub", {"color": ELECTRIC})]], size=60, align=PP_ALIGN.CENTER, name="Title")
text(s, 0.8, 3.85, 11.73, 0.6, "Learn the rules by living them. Thank you — questions?", size=22, color=ON_DARK, align=PP_ALIGN.CENTER)
text(s, 0.8, 4.7, 11.73, 0.5, "Denis Bykov · Ondřej Šimek · Alexey Afanasyev · John Tadrous", size=15, color=ELECTRIC, align=PP_ALIGN.CENTER)
notes(s, "The whole team comes up for questions. Likely questions are in SCRIPT.md.")

prs.core_properties.title = "Leader Hub — Team 42Power"
prs.save(OUT)
print(f"Saved {OUT}")
