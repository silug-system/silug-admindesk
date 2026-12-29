"""Export the canonical Markdown guide; requires ReportLab and Windows Arial fonts.

From the workspace root:
  python silug-admindesk/docs/export-user-guide.py
  pdftoppm -png -r 110 output/pdf/admindesk-user-guide.pdf tmp/pdfs/admindesk

Images resolve relative to the editable guide; links use the published GitHub
documentation base. No application or database access occurs during export.
"""

import argparse
import html
import re
from pathlib import Path
from urllib.parse import urljoin

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Image, KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer,
)


LINK_BASE = ''


def inline(value):
    value = html.escape(value)
    value = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", lambda match: '<link href="' + urljoin(LINK_BASE, match[2]) + '" color="#9A4115">' + match[1] + '</link>', value)
    value = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", value)
    return re.sub(r"`([^`]+)`", r"<font name='Courier'>\1</font>", value)


def export(source, output, fonts, link_base):
    global LINK_BASE
    LINK_BASE = link_base.rstrip('/') + '/'
    pdfmetrics.registerFont(TTFont('Guide', str(fonts / 'arial.ttf')))
    pdfmetrics.registerFont(TTFont('GuideBold', str(fonts / 'arialbd.ttf')))
    pdfmetrics.registerFontFamily('Guide', normal='Guide', bold='GuideBold', italic='Guide', boldItalic='GuideBold')
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle('Body', fontName='Guide', fontSize=10, leading=14, spaceAfter=7, textColor=colors.HexColor('#263247')))
    styles.add(ParagraphStyle('TitleGuide', parent=styles['Body'], fontName='GuideBold', fontSize=25, leading=29, spaceAfter=15, textColor=colors.HexColor('#142033')))
    styles.add(ParagraphStyle('HeadingGuide', parent=styles['Body'], fontName='GuideBold', fontSize=17, leading=21, spaceBefore=11, spaceAfter=9, keepWithNext=True))
    styles.add(ParagraphStyle('SubheadingGuide', parent=styles['Body'], fontName='GuideBold', fontSize=12, leading=16, spaceBefore=8, keepWithNext=True))
    styles.add(ParagraphStyle('CaptionGuide', parent=styles['Body'], fontSize=8, leading=11, alignment=TA_CENTER, textColor=colors.HexColor('#546174')))
    styles.add(ParagraphStyle('StepGuide', parent=styles['Body'], leftIndent=15, firstLineIndent=-15, spaceAfter=5))
    flow = []
    paragraph = []

    def flush():
        if paragraph:
            flow.append(Paragraph(inline(' '.join(paragraph)), styles['Body']))
            paragraph.clear()

    code = False
    for line in source.read_text(encoding='utf-8').splitlines():
        text = line.strip()
        if text == '<!-- pagebreak -->':
            flush()
            flow.append(PageBreak())
        elif text.startswith('<!--'):
            continue
        elif text.startswith('```'):
            flush()
            code = not code
        elif not text:
            flush()
        elif (image_match := re.fullmatch(r'!\[([^\]]*)\]\(([^)]+)\)', text)):
            flush()
            asset = (source.parent / image_match[2]).resolve()
            if not asset.is_file():
                raise FileNotFoundError(asset)
            image = Image(str(asset))
            max_height = {
                'sign-in.png': 250,
                'mobile-users.png': 180,
                'organization-details.png': 220,
                'board-details.png': 350,
                'add-staff.png': 250,
                'settings.png': 285,
                'settings-signed-out.png': 135,
                'board-operational.png': 230,
                'backend-compatibility.png': 160,
            }.get(asset.name, 300)
            scale = min(499 / image.imageWidth, max_height / image.imageHeight, 1)
            image.drawWidth = image.imageWidth * scale
            image.drawHeight = image.imageHeight * scale
            image.hAlign = 'CENTER'
            flow.append(KeepTogether([Spacer(1, 5), image, Spacer(1, 5), Paragraph(inline(image_match[1]), styles['CaptionGuide'])]))
        elif text.startswith('# '):
            flush()
            flow.append(Paragraph(inline(text[2:]), styles['TitleGuide']))
        elif text.startswith('## '):
            flush()
            flow.append(Paragraph(inline(text[3:]), styles['HeadingGuide']))
        elif text.startswith('### '):
            flush()
            flow.append(Paragraph(inline(text[4:]), styles['SubheadingGuide']))
        elif re.match(r'^(\d+\.|-)\s', text):
            flush()
            flow.append(Paragraph(inline(text), styles['StepGuide']))
        elif code:
            flush()
            flow.append(Paragraph(inline(text), styles['Body']))
        else:
            paragraph.append(text)
    flush()
    output.parent.mkdir(parents=True, exist_ok=True)
    document = SimpleDocTemplate(str(output), pagesize=(595.28, 841.89), leftMargin=48, rightMargin=48, topMargin=42, bottomMargin=43, title='Silug AdminDesk user guide', author='Silug System')

    def footer(canvas, page):
        canvas.saveState()
        canvas.setStrokeColor(colors.HexColor('#D9DFE7'))
        canvas.line(48, 34, 547, 34)
        canvas.setFont('Guide', 8)
        canvas.setFillColor(colors.HexColor('#546174'))
        canvas.drawString(48, 22, 'Silug AdminDesk | User guide')
        canvas.drawRightString(547, 22, str(page.page))
        canvas.restoreState()

    document.build(flow, onFirstPage=footer, onLaterPages=footer)
    print(output.resolve())


if __name__ == '__main__':
    directory = Path(__file__).resolve().parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=directory / 'user-guide.md')
    parser.add_argument('--output', type=Path, default=directory.parents[1] / 'output/pdf/admindesk-user-guide.pdf')
    parser.add_argument('--font-dir', type=Path, default=Path('C:/Windows/Fonts'))
    parser.add_argument('--link-base', default='https://github.com/silug-system/silug-admindesk/blob/main/docs/')
    args = parser.parse_args()
    export(args.source.resolve(), args.output.resolve(), args.font_dir.resolve(), args.link_base)
