"""Independent checks for Folio's PDF/X-4 or PDF/X-1a output using PyMuPDF.
Usage: python verify-output.py proof.pdf [expected-trim-width-pt expected-trim-height-pt]
These checks do not establish complete ISO 15930 compliance.
"""
import sys
import re
import hashlib
from pathlib import Path
import fitz

source = Path(sys.argv[1])
expected = list(map(float,sys.argv[2:]))
doc = fitz.open(source)
def check(condition, message):
    if not condition:
        raise ValueError(message)
    print("PASS  " + message)

def key(ref, name):
    return doc.xref_get_key(ref, name)[1]

print(source.name,hashlib.sha256(source.read_bytes()).hexdigest())
check(doc.is_pdf and not doc.needs_pass and not doc.is_repaired, "Readable PDF with no repair or password required")
info=int(key(-1,"Info").split()[0])
standard=key(info,"GTS_PDFXVersion")
if standard == "PDF/X-1:2001":
    check(key(info,"GTS_PDFXConformance")=="PDF/X-1a:2001", "PDF/X-1a conformance identifier")
    check(doc.metadata["format"]=="PDF 1.3", "PDF/X-1a:2001 identification and PDF 1.3 header")
else:
    check(standard=="PDF/X-4" and "PDF/X-4" in doc.get_xml_metadata(), "Info and XMP identify PDF/X-4")
intent = int(re.search(r'(\d+) 0 R',key(doc.pdf_catalog(),"OutputIntents"))[1])
check(key(intent,"S")=="/GTS_PDFX" and key(intent,"OutputConditionIdentifier")!="null","PDF/X output intent specifies a printing condition")
ref = int(key(intent,"DestOutputProfile").split()[0])
icc = doc.xref_stream(ref)
check(key(ref,"N")=="4" and icc[16:20]==b"CMYK" and icc[36:40]==b"acsp" and int.from_bytes(icc[:4],"big")==len(icc), "Embedded four-channel ICC profile with matching length")
fonts=set()
for page in doc:
    num=str(page.number+1)
    check(key(page.xref,"TrimBox")!="null" and page.bleedbox.contains(page.trimbox) and page.mediabox.contains(page.bleedbox),"Page "+num+" trim and bleed contained inside media")
    if expected:
        check(len(expected)==2 and max(abs(x-y) for x,y in zip(expected,[page.trimbox.width,page.trimbox.height]))<0.1,"Page "+num+" matches expected trim")
    check(not page.get_links() and not list(page.annots() or []),"Page "+num+" free of links and annotations")
    pix=page.get_pixmap(matrix=fitz.Matrix(.5,.5),colorspace=fitz.csCMYK)
    check(pix.width>0 and pix.n==4,"Page "+num+" renders to a four-channel proof")
    fonts.update(f[0] for f in page.get_fonts(full=True))
check(all(doc.extract_font(f)[3] for f in fonts),f"All {len(fonts)} referenced fonts contain embedded data")
print("Limited structural and rendering review. Confirm ISO compliance independently with the press.")
