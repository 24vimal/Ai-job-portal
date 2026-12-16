"""Generate the Word deployment guide from docs/AWS-MANUAL-HANDOFF.md."""

import re
from pathlib import Path

from docx import Document
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "docs" / "AWS-MANUAL-HANDOFF.md"
OUTPUT = ROOT / "AI Job Portal - AWS Project Steps.docx"


def set_run_font(run, name="Aptos", size=10.5, bold=None, color="000000"):
    run.font.name = name
    run._element.get_or_add_rPr().rFonts.set(qn("w:ascii"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:hAnsi"), name)
    run.font.size = Pt(size)
    run.font.color.rgb = RGBColor.from_string(color)
    if bold is not None:
        run.bold = bold


def set_cell_shading(cell, fill):
    properties = cell._tc.get_or_add_tcPr()
    shading = properties.find(qn("w:shd"))
    if shading is None:
        shading = OxmlElement("w:shd")
        properties.append(shading)
    shading.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=100, start=120, bottom=100, end=120):
    properties = cell._tc.get_or_add_tcPr()
    margins = properties.first_child_found_in("w:tcMar")
    if margins is None:
        margins = OxmlElement("w:tcMar")
        properties.append(margins)
    for edge, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = margins.find(qn(f"w:{edge}"))
        if node is None:
            node = OxmlElement(f"w:{edge}")
            margins.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_table_borders(table):
    properties = table._tbl.tblPr
    borders = properties.first_child_found_in("w:tblBorders")
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        properties.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        border = borders.find(qn(f"w:{edge}"))
        if border is None:
            border = OxmlElement(f"w:{edge}")
            borders.append(border)
        border.set(qn("w:val"), "single")
        border.set(qn("w:sz"), "4")
        border.set(qn("w:space"), "0")
        border.set(qn("w:color"), "D9D9D9")


def add_inline_text(paragraph, text, base_size=10.5, base_color="000000"):
    pattern = re.compile(r"(`[^`]+`|\*\*.+?\*\*)")
    cursor = 0
    for match in pattern.finditer(text):
        if match.start() > cursor:
            run = paragraph.add_run(text[cursor:match.start()])
            set_run_font(run, size=base_size, color=base_color)
        token = match.group(0)
        if token.startswith("`"):
            run = paragraph.add_run(token[1:-1])
            set_run_font(run, name="Consolas", size=9.2, color="1F2937")
        else:
            run = paragraph.add_run(token[2:-2])
            set_run_font(run, size=base_size, bold=True, color=base_color)
        cursor = match.end()
    if cursor < len(text):
        run = paragraph.add_run(text[cursor:])
        set_run_font(run, size=base_size, color=base_color)


def add_code_lines(document, lines):
    for line in lines:
        paragraph = document.add_paragraph()
        paragraph.paragraph_format.left_indent = Inches(0.2)
        paragraph.paragraph_format.right_indent = Inches(0.1)
        paragraph.paragraph_format.space_before = Pt(0)
        paragraph.paragraph_format.space_after = Pt(1)
        paragraph.paragraph_format.line_spacing_rule = WD_LINE_SPACING.SINGLE
        run = paragraph.add_run(line if line else " ")
        set_run_font(run, name="Consolas", size=8.6, color="263238")


def add_markdown_table(document, rows):
    if not rows:
        return
    parsed_rows = []
    for row in rows:
        cells = [value.strip() for value in row.strip().strip("|").split("|")]
        if cells and not all(re.fullmatch(r":?-{3,}:?", value) for value in cells):
            parsed_rows.append(cells)
    if not parsed_rows:
        return

    columns = max(len(row) for row in parsed_rows)
    table = document.add_table(rows=1, cols=columns)
    table.autofit = True
    set_table_borders(table)
    for row_index, values in enumerate(parsed_rows):
        cells = table.rows[0].cells if row_index == 0 else table.add_row().cells
        for column_index, cell in enumerate(cells):
            cell.text = ""
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            set_cell_margins(cell)
            set_cell_shading(cell, "1F4E79" if row_index == 0 else ("F3F6F9" if row_index % 2 else "FFFFFF"))
            paragraph = cell.paragraphs[0]
            paragraph.paragraph_format.space_before = Pt(1)
            paragraph.paragraph_format.space_after = Pt(1)
            value = values[column_index] if column_index < len(values) else ""
            add_inline_text(paragraph, value, base_size=9.2, base_color="FFFFFF" if row_index == 0 else "000000")
            if row_index == 0:
                for run in paragraph.runs:
                    run.bold = True
                    run.font.color.rgb = RGBColor(255, 255, 255)
    document.add_paragraph().paragraph_format.space_after = Pt(2)


def build_document():
    source_lines = SOURCE.read_text(encoding="utf-8").splitlines()
    document = Document()
    section = document.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    section.top_margin = Inches(0.7)
    section.bottom_margin = Inches(0.7)
    section.left_margin = Inches(0.75)
    section.right_margin = Inches(0.75)

    normal = document.styles["Normal"]
    normal.font.name = "Aptos"
    normal.font.size = Pt(10.5)
    normal.font.color.rgb = RGBColor(0, 0, 0)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.08

    title_style = document.styles["Title"]
    title_style.font.name = "Aptos Display"
    title_style.font.size = Pt(22)
    title_style.font.bold = True
    title_style.font.color.rgb = RGBColor(0, 0, 0)
    title_style.paragraph_format.space_after = Pt(10)

    for style_name, size in (("Heading 1", 15), ("Heading 2", 12)):
        style = document.styles[style_name]
        style.font.name = "Aptos Display"
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor(0, 0, 0)
        style.paragraph_format.space_before = Pt(14 if style_name == "Heading 1" else 9)
        style.paragraph_format.space_after = Pt(5)
        style.paragraph_format.keep_with_next = True

    document.core_properties.title = "AI Job Portal AWS Manual Deployment Guide"
    document.core_properties.subject = "Manual deployment of the AI Job Portal on AWS"

    index = 0
    in_code = False
    code_lines = []
    while index < len(source_lines):
        line = source_lines[index]
        stripped = line.strip()

        if stripped.startswith("```"):
            if in_code:
                add_code_lines(document, code_lines)
                code_lines = []
                in_code = False
            else:
                in_code = True
            index += 1
            continue
        if in_code:
            code_lines.append(line)
            index += 1
            continue

        if not stripped or stripped == "---":
            index += 1
            continue

        if stripped.startswith("|"):
            table_rows = []
            while index < len(source_lines) and source_lines[index].strip().startswith("|"):
                table_rows.append(source_lines[index])
                index += 1
            add_markdown_table(document, table_rows)
            continue

        if stripped.startswith("# "):
            paragraph = document.add_paragraph(style="Title")
            add_inline_text(paragraph, stripped[2:], base_size=22)
        elif stripped.startswith("## "):
            paragraph = document.add_paragraph(style="Heading 1")
            add_inline_text(paragraph, stripped[3:], base_size=15, base_color="000000")
        elif stripped.startswith("### "):
            paragraph = document.add_paragraph(style="Heading 2")
            add_inline_text(paragraph, stripped[4:], base_size=12, base_color="000000")
        elif stripped.startswith("> "):
            paragraph = document.add_paragraph()
            paragraph.paragraph_format.left_indent = Inches(0.18)
            paragraph.paragraph_format.space_after = Pt(7)
            add_inline_text(paragraph, stripped[2:], base_size=10.5)
        elif re.match(r"^\s*[-*] ", line):
            indent = len(line) - len(line.lstrip())
            style_name = "List Bullet 2" if indent >= 2 else "List Bullet"
            paragraph = document.add_paragraph(style=style_name)
            paragraph.paragraph_format.space_after = Pt(3)
            add_inline_text(paragraph, re.sub(r"^\s*[-*] ", "", line), base_size=10.2)
        elif re.match(r"^\s*\d+\. ", line):
            paragraph = document.add_paragraph(style="List Number")
            paragraph.paragraph_format.space_after = Pt(4)
            add_inline_text(paragraph, re.sub(r"^\s*\d+\. ", "", line), base_size=10.5)
        else:
            paragraph = document.add_paragraph()
            add_inline_text(paragraph, stripped, base_size=10.5)
        index += 1

    if code_lines:
        add_code_lines(document, code_lines)
    document.save(OUTPUT)
    print(f"Saved current AWS deployment guide to {OUTPUT}")


if __name__ == "__main__":
    build_document()
