"""Rebuild the Chapter 4 charts, Word file and PDF from chapter4_results.md.

    venv/bin/python chapter4/build.py                              # first draft
    venv/bin/python chapter4/build.py chapter4_results_revised.md  # revised, figures in figures/

This overwrites the .docx and .pdf, so make wording changes in the .md.
"""
import csv
import re
import subprocess
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

HERE = Path(__file__).resolve().parent
SOFFICE = "/Applications/LibreOffice.app/Contents/MacOS/soffice"
FONT = "Times New Roman"

# ---- charts -----------------------------------------------------------------
KEYS = ["T", "A", "B", "C", "open_palm", "peace", "point", "rock", "fist"]
NAMES = ["Standing", "Sitting", "Resting", "Unoccupied", "Open palm", "Peace", "Point", "Rock", "Fist"]
BLUE, GREEN, ORANGE, GREY = "#2563eb", "#16a34a", "#ea580c", "#94a3b8"


def save(fig, name):
    fig.tight_layout()
    fig.savefig(HERE / name)
    plt.close(fig)


def pair_bars(name, labels, a, b, a_label, b_label, ylabel, fmt, top):
    x, w = np.arange(len(labels)), 0.36
    fig, ax = plt.subplots(figsize=(7, 3.6))
    for offset, values, label, colour in ((-w / 2, a, a_label, GREY), (w / 2, b, b_label, BLUE)):
        bars = ax.bar(x + offset, values, w, label=label, color=colour, edgecolor="white")
        ax.bar_label(bars, labels=[fmt.format(v) for v in values], padding=2, fontsize=8)
    ax.set_xticks(x, labels)
    ax.set_ylabel(ylabel)
    ax.set_ylim(0, top)
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, 1.13), ncol=2, frameon=False)
    save(fig, name)


def charts():
    plt.rcParams.update({"font.size": 10, "axes.spines.top": False, "axes.spines.right": False, "figure.dpi": 200})
    rows = list(csv.DictReader(open(HERE.parent / "trials.csv")))
    cm = np.zeros((len(KEYS), len(KEYS)), int)
    for r in rows:
        cm[KEYS.index(r["expected"]), KEYS.index(r["got"])] += 1
    acc = cm.diagonal() / cm.sum(axis=1) * 100
    overall = cm.diagonal().sum() / cm.sum() * 100

    fig, ax = plt.subplots(figsize=(7, 3.8))
    bars = ax.bar(NAMES, acc, color=[BLUE] * 4 + [GREEN] * 5, width=0.62)
    ax.bar_label(bars, labels=[f"{v:.0f}%" for v in acc], padding=2, fontsize=8, label_type="edge")
    line = ax.axhline(overall, color="#dc2626", linestyle="--", linewidth=1)
    ax.set_ylabel("Accuracy (%)")
    ax.set_ylim(0, 110)
    ax.tick_params(axis="x", labelrotation=30)
    handles = [plt.Rectangle((0, 0), 1, 1, color=BLUE), plt.Rectangle((0, 0), 1, 1, color=GREEN), line]
    ax.legend(handles, ["Activity profile", "Gesture", f"Overall {overall:.1f}%"],
              loc="upper center", bbox_to_anchor=(0.5, 1.13), ncol=3, frameon=False)
    save(fig, "chart_accuracy.png")

    fig, ax = plt.subplots(figsize=(6.4, 5.4))
    ax.imshow(cm, cmap="Blues", vmin=0, vmax=10)
    ax.set_xticks(range(len(NAMES)), NAMES, rotation=45, ha="right")
    ax.set_yticks(range(len(NAMES)), NAMES)
    ax.set_xlabel("Recorded response")
    ax.set_ylabel("Expected response")
    for (i, j), v in np.ndenumerate(cm):
        if v:
            ax.text(j, i, v, ha="center", va="center", color="white" if v > 5 else "black")
    save(fig, "chart_confusion.png")

    fig, ax = plt.subplots(figsize=(5.5, 3.4))
    bars = ax.bar(["Passive (activity)", "Active (gesture)"], [2390, 69.8], yerr=[741, 55.1],
                  color=[ORANGE, GREEN], width=0.45, capsize=6)
    ax.set_yscale("log")
    ax.set_ylim(10, 10000)
    ax.set_ylabel("Mean logged time (ms)")
    for bar, label, y in zip(bars, ["2390 ms", "69.8 ms"], [3600, 150]):
        ax.text(bar.get_x() + bar.get_width() / 2, y, label, ha="center", fontweight="bold")
    save(fig, "chart_latency.png")

    pair_bars("chart_reduction.png", ["Light", "Fan", "TV", "Desk lamp", "AC"],
              [40.0, 20.0, 100.0, 60.0, 100.0], [39.3, 18.0, 100.0, 58.5, 100.0],
              "Simulation", "Live run", "Activation reduction (%)", "{:.0f}%", 112)
    pair_bars("chart_dwell.png", ["Sitting", "Standing", "Resting", "Unoccupied"],
              [240, 120, 120, 120], [246, 114, 126, 107], "Scripted", "Measured", "Duration (s)", "{:.0f} s", 275)


# ---- document ---------------------------------------------------------------
def set_font(style, size, bold=None):
    style.font.name = FONT
    style.font.size = Pt(size)
    style.font.color.rgb = RGBColor(0, 0, 0)
    if bold is not None:
        style.font.bold = bold
    fonts = style.element.get_or_add_rPr().get_or_add_rFonts()
    for attr in ("w:asciiTheme", "w:hAnsiTheme", "w:eastAsiaTheme", "w:cstheme"):
        fonts.attrib.pop(qn(attr), None)   # theme fonts would override Times


def runs(paragraph, text):
    for part in re.split(r"(\*\*.*?\*\*|`[^`]+`)", text):
        if part.startswith("**"):
            paragraph.add_run(part[2:-2]).bold = True
        elif part.startswith("`"):
            run = paragraph.add_run(part[1:-1])
            run.font.name, run.font.size = "Courier New", Pt(10)
        elif part:
            paragraph.add_run(part)
    return paragraph


def caption(doc, text, before_table):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.keep_with_next = before_table
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(6 if before_table else 14)
    p.add_run(text).font.size = Pt(10.5)


def table(doc, lines):
    rows = [[c.strip().replace("**", "") for c in line.strip().strip("|").split("|")] for line in lines]
    rows = [r for r in rows if not all(set(c) <= set("-: ") for c in r)]
    t = doc.add_table(rows=len(rows), cols=len(rows[0]))
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, row in enumerate(rows):
        tr = t.rows[i]._tr.get_or_add_trPr()
        tr.append(OxmlElement("w:cantSplit"))
        if i == 0:
            tr.append(OxmlElement("w:tblHeader"))
        for j, value in enumerate(row):
            p = t.cell(i, j).paragraphs[0]
            p.paragraph_format.line_spacing = 1.0
            p.paragraph_format.space_before = p.paragraph_format.space_after = Pt(3)
            p.paragraph_format.keep_with_next = i < len(rows) - 1
            run = p.add_run(value)
            run.font.size, run.bold = Pt(10), i == 0


def listing(doc, lines):
    t = doc.add_table(rows=1, cols=1)
    t.style = "Table Grid"
    p = t.cell(0, 0).paragraphs[0]
    p.paragraph_format.line_spacing = 1.0
    p.paragraph_format.space_after = Pt(0)
    run = p.add_run("\n".join(lines))
    run.font.name, run.font.size = "Courier New", Pt(8.5)


CAPTION = r"(Table|Listing) 4\.\d+:"   # with the colon: a sentence may start "Table 4.1 shows"


def document(source):
    doc = Document()
    page = doc.sections[0]
    page.page_width, page.page_height = Cm(21), Cm(29.7)
    page.left_margin = page.right_margin = page.top_margin = page.bottom_margin = Cm(2.54)
    set_font(doc.styles["Normal"], 12)
    doc.styles["Normal"].paragraph_format.line_spacing = 1.5
    doc.styles["Normal"].paragraph_format.space_after = Pt(8)
    for level, size in ((1, 16), (2, 14), (3, 12)):
        set_font(doc.styles[f"Heading {level}"], size, bold=True)
        doc.styles[f"Heading {level}"].paragraph_format.space_before = Pt(16)
        doc.styles[f"Heading {level}"].paragraph_format.space_after = Pt(8)

    # a block is a paragraph, heading, list item, table row, caption or figure
    blocks = []
    new = True
    code = None
    for line in source.read_text().splitlines():
        if line.startswith("```"):
            if code is None:
                code = []
            else:
                blocks.append(code)
                code, new = None, True
            continue
        if code is not None:
            code.append(line)
            continue
        if line.startswith(">") or not line.strip():
            new = True
            continue
        if new or re.match(r"(#|\||!\[|\d+\. )|" + CAPTION, line):
            blocks.append(line)
        else:
            blocks[-1] += " " + line.strip()   # wrapped line of the same block
        new = line.startswith(("#", "![")) or bool(re.match(CAPTION, line))

    after_table = False
    i = 0
    while i < len(blocks):
        block = blocks[i]
        if isinstance(block, list):
            listing(doc, block)
            i, after_table = i + 1, True
            continue
        if block.startswith("|"):
            end = i
            while end < len(blocks) and isinstance(blocks[end], str) and blocks[end].startswith("|"):
                end += 1
            table(doc, blocks[i:end])
            i, after_table = end, True
            continue
        heading = re.match(r"(#{1,3}) (.*)", block)
        figure = re.match(r"!\[(.*)\]\((.*)\)", block)
        item = re.match(r"(\d+)\. (.*)", block)
        if heading:
            doc.add_heading(heading[2], level=len(heading[1]))
        elif figure:
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.keep_with_next = True
            p.paragraph_format.line_spacing = 1.0
            picture = p.add_run().add_picture(str(HERE / figure[2]), width=Cm(15))
            if picture.height > Cm(17):
                picture.width, picture.height = int(picture.width * Cm(17) / picture.height), Cm(17)
            caption(doc, figure[1], before_table=False)
        elif re.match(CAPTION, block):
            caption(doc, block, before_table=True)
        else:
            p = runs(doc.add_paragraph(), f"{item[1]}.\t{item[2]}" if item else block)
            if item:
                p.paragraph_format.left_indent, p.paragraph_format.first_line_indent = Cm(1), Cm(-0.6)
                p.paragraph_format.tab_stops.add_tab_stop(Cm(1))
            if after_table:
                p.paragraph_format.space_before = Pt(12)
        after_table = False
        i += 1
    doc.save(source.with_suffix(".docx"))


if __name__ == "__main__":
    source = HERE / (sys.argv[1] if len(sys.argv) > 1 else "chapter4_results.md")
    if source.name == "chapter4_results.md":
        charts()
    document(source)
    subprocess.run([SOFFICE, "--headless", "--convert-to", "pdf", "--outdir", str(HERE),
                    str(source.with_suffix(".docx"))], check=True, capture_output=True)
    print("built", source.with_suffix(".docx").name, "and pdf")
