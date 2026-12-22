"""Independent structural checks with PyMuPDF. This is not a PDF/X certification."""
import argparse, hashlib, json, re
from pathlib import Path
import fitz

def inspect(file):
    doc = fitz.open(file)
    findings = []
    def check(condition, message):
        if not condition:
            findings.append(message)
    check(doc.is_pdf and not doc.needs_pass, 'Expected an unencrypted PDF')
    check(not doc.is_repaired, 'Parser repaired the file')
    check('PDF/X-4' in doc.get_xml_metadata(), 'Missing PDF/X-4 XMP identification')
    check(doc.embfile_count() == 0, 'Unexpected attachment')
    intent = doc.xref_get_key(doc.pdf_catalog(), 'OutputIntents')[1]
    profiles = []
    for number in re.findall(r'(\d+) 0 R', intent):
        x = int(number)
        if doc.xref_get_key(x, 'S')[1] != '/GTS_PDFX':
            continue
        kind, ref = doc.xref_get_key(x, 'DestOutputProfile')
        if kind == 'xref':
            data = doc.xref_stream(int(ref.split()[0])) or b''
            check(data[16:20] == b'CMYK' and data[36:40] == b'acsp', 'Expected CMYK output ICC')
            profiles.append(hashlib.sha256(data).hexdigest())
    check(len(profiles) == 1, 'Expected one embedded PDF/X output profile')
    fonts = set()
    for page in doc:
        label = f'Page {page.number + 1} '
        check(any(doc.xref_get_key(page.xref,k)[0]!='null' for k in ('TrimBox','ArtBox')),label+'needs a trim or art box')
        check(page.mediabox.contains(page.bleedbox) and page.bleedbox.contains(page.trimbox),label+'check trim, bleed and media bounds')
        for font in page.get_fonts():
            if font[0] not in fonts:
                check(font[0] and bool(doc.extract_font(font[0])[-1]),label+'check embedded font '+font[3])
                fonts.add(font[0])
        page.get_pixmap(matrix=fitz.Matrix(.25,.25))
    return dict(file=file.name,sha256=hashlib.sha256(file.read_bytes()).hexdigest(),pages=len(doc),fonts=len(fonts),icc=profiles,findings=findings,scope="Structural checks only. Run an independent PDF/X-4 compliance profile before release.")
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('file',type=Path)
    report=inspect(parser.parse_args().file)
    print(json.dumps(report,indent=2))
    raise SystemExit(bool(report['findings']))
