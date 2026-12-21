from reportlab.pdfgen import canvas
from reportlab.lib.utils import simpleSplit
c=canvas.Canvas('pro/Guide.pdf',pagesize=(595,842))
c.setTitle('Folio Press Pro | Quick guide')
def heading(n,h):
 global y
 c.setFillColorRGB(.09,.14,.23);c.rect(0,740,595,102,stroke=0,fill=1)
 c.setFillColorRGB(.42,.89,.78);c.setFont('Helvetica-Bold',11);c.drawString(39,807,'FOLIO PRESS PRO    /    WINDOWS    /    2.1')
 c.setFillColorRGB(1,1,1);c.setFont('Helvetica-Bold',25);c.drawString(39,767,h)
 c.setFillColorRGB(.33,.39,.47);c.setFont('Helvetica',9);c.drawString(39,27,'FOLIO PRESS     /     QUICK GUIDE');c.drawRightString(555,27,str(n)+'    /    7')
 y=707
def item(h,t):
 global y
 c.setFillColorRGB(.02,.4,.36);c.setFont('Helvetica-Bold',14);c.drawString(39,y,h);y-=19
 c.setFillColorRGB(.1,.17,.27);c.setFont('Helvetica',11)
 for line in simpleSplit(t,'Helvetica',11,513):c.drawString(39,y,line);y-=15
 y-=15
heading(1,'Start your first issue')
c.drawImage('build/screen.png',39,387,width=510,height=333)
y=365
item('01   Install and open','Run FolioPress-Pro-2.1-x64.exe on Windows 10 or 11 (64-bit). This build is unsigned and Windows may show a publisher warning. The installer creates desktop and Start menu shortcuts. No account or internet connection is required.')
item('02   Choose a starting point','The editor opens a demonstration issue. Press Ctrl+N for a clean front and inside page, or Ctrl+O to open Masthead.newspaper and place your own nameplate. Use Ctrl+Shift+S to save a new copy before editing. Set the date, add photos and replace the sample copy before publication.')
item('03   Set the edition','Click the gray workspace to edit the title, edition and date. The printed header uses {{edition}}, {{date}} and {{page}}. Pages are 15 x 20 inches. The default seven-column grid uses a 56 px margin and 14 px gutter at 96 px/in. Check your press margins. Guides do not print.')
item('04   Reuse a layout','Use Add page to insert a front page, image masthead page, inside page or blank. Save as template stores the current page locally with its contents. For large templates or another PC, save a project copy instead. Local templates share browser storage limits.')
print(y);c.showPage()
heading(2,'Edit and proof a page')
item('Type or paste from Word','Double-click a text frame. Paste plain text, choose the font and click Apply text. Use Noto Serif Bengali or Noto Sans Meetei Mayek for Unicode. For legacy copy, install the original licensed SHREE-MAN7 font in Windows, restart Folio Press, and select the exact family used by the source. The app preserves pasted characters without converting between encodings. Compare a printed proof with Word, especially conjuncts and punctuation.')
item('Position and style','Drag a frame to move it or pull its handles to resize. Use the X, Y, W and H fields in inches for precise changes. The arrow keys nudge by one pixel, Shift by ten. Use Layers to select a covered frame. Toggle Guides with Ctrl+G. Use Snap for alignment. Apply a style or save the selected typography with the plus beside Apply style. Text size is in points, tracking in pixels and leading is a multiplier.')
item('Continue an article','Set Cols in Typography. A red plus marks excess text. Enlarge the frame, edit the copy or select Add linked frame and move the new frame into position. For another page, first add an empty Text frame there, return to the first frame and choose the destination in Continue in. Editing any linked frame edits the whole story.')
item('Place images and tables','Double-click a photo or choose Photo to import JPEG, PNG or TIFF. TIFF uses the first image. Fit shows the entire picture. Fill crops to the frame. Adjust Crop, Px and Py to zoom and pan. Wrapping reserves space in each column touched by a photo. Use Rule for separators and Box for borders. Paste tab-separated rows in a table. Inspect table height in Preview.')
item('Save and recover','Ctrl+S saves text, styles and photos in one .newspaper file. Fonts remain on the computer. The previous save is kept as .bak. Use the arrow beside Save to recover the latest local autosave before editing another issue. Recovery covers applied edits. Ctrl+Z undoes and Ctrl+Y redoes.')
item('Export and check','Click Preflight to locate overflow, missing photos, unavailable fonts or photos below 250 dpi. Replace the reference masthead with a high-resolution original if available. Ctrl+P exports one page or the whole issue. Warnings allow export, so review the PDF at actual size. Check that fonts permit embedding and all glyphs appear. Standard PDF uses RGB. For CMYK output, follow page 4.')
print(y);c.showPage()
heading(3,'Compose and share an edition')
item('Automatic page layout','Choose Auto layout. Type a headline on the first line, then body paragraphs. Separate stories with three hyphens on their own line. Import Word accepts .docx text or a UTF-8 .txt file. Formatting and embedded images are omitted. Select JPEG or PNG files separately, one per story in selection order. Choose the source font before composing. New pages are appended. Review any remaining overflow in Preflight, including very long headlines.')
item('Fit articles and headlines','Use Fit article or Fit headline in Typography to find the largest size that fits. Fit page copy adjusts the current page in one step. The lower limits are 8 pt for articles and 10 pt for headlines. Edit long copy or add a continuation if overflow remains. Use the vertical tool palette to insert items and the top control strip for precise frame geometry in inches.')
item('Photo and ad placement','Select a photograph and click Auto enhance to stretch its tonal range. Ctrl+Z restores the previous copy. Under Appearance choose Jump over object, Use wider side, Left side or Right side. Adjust wrap clearance in pixels. Ad calculator multiplies columns by height in centimetres and the column-centimetre rate. The new ad frame sits at bottom right. Inspect headlines, captions and photo overlaps before printing.')
item('Master pages','On a source page, lock any extra elements you want to repeat. Master pages captures them with the header, folio, masthead and issue details. Name the master and create it. Select a blank page and apply it there. Local frames remain on top. Edit your source, then choose Update from page to refresh linked copies. Masters are stored inside the issue.')
item('Newsroom handoffs','Save a copy to a shared Windows folder. Everyone needs Folio Press Pro and the same fonts. Assign an editor, stage and note per page. Click Done, save, then tell the next editor to reopen the shared issue. Work sequentially. Saving checks for another writer and changes on disk. If blocked, save a separate copy and reconcile it manually. There is no live merging, user authentication or messaging. If a crash leaves a .folio-lock, confirm nobody is editing before the folder administrator clears it.')
item('Headline tools','Double-click an article and select AI headlines. Suggest from copy ranks phrases locally with TextRank. For generative suggestions, start Ollama on this PC with a downloaded local model and type its name. Generate sends up to 8,000 characters to the local Ollama endpoint. Use a local model for confidential work. Check all names, claims and wording. Choosing a suggestion saves the draft and creates a movable headline.')
print(y);c.showPage()
heading(4,'Proof fonts and prepare for press')
item('01   Check your SHREE installation','Install the licensed SHREE-MAN7-0550 and 0552 families in Windows. Restart the editor. Open SHREE proof and paste a known line from Word. Compare each detected font with the original, including vowels and compound characters. Append a printable proof page and export Current page. Remove the proof before the final run. A detected family name alone cannot prove compatibility.')
item('02   Convert a working copy','Use Save As before conversion. Double-click the story and choose Legacy to Unicode. The experimental Bengali-script map covers forms observed in the supplied PDF. Unmapped characters are listed, but some ambiguous forms can be misread without a warning. Avoid mixed English and Unicode passages. Compare the draft with your original, correct mistakes and select Apply text. The original fonts are not bundled.')
item('03   Install the press component','For CMYK output and separations install Ghostscript 10 for 64-bit Windows from ghostscript.com/releases/gsdnld.html in its standard Program Files folder. Standard PDF does not need Ghostscript. After installation the press workflow runs locally. Use Export PDF, select Press PDF, then Select ICC. Choose the CMYK output profile supplied by the printer each session.')
item('04   Inspect the separations','The bundled FOGRA39 profile is for coated stock and is only a demonstration default. Use the correct newsprint profile and ask the press operator to check ink limits. Standard dark article text defaults to black only. Use the checkbox under Typography to force black on individual text frames. Check Cyan, Magenta, Yellow and Black under Plate preview. Darker areas indicate more ink. These 72 dpi previews are for inspection only.')
item('05   Perform final checks','Export the full issue. Inspect the PDF/X-3:2002 output with your printer or an independent PDF/X validator. Check page count, 15 x 20 inch trim, embedded fonts, missing glyphs, ink coverage, image resolution and overprint. No extra bleed or marks are added. Replace all reference artwork with authorized high-resolution files. Approve a physical proof before printing the entire run.')
item('Verification limits','The Linux test covered the editor, project recovery, import, conflict detection, CMYK output and separations. Native Windows installation, licensed SHREE rendering, live Ollama generation and physical press output still require local verification.')
print(y);c.showPage()
heading(5,'Daily production tools in 2.1')
item('Make a correction across the issue','Press Ctrl+F or Ctrl+H. Search for a name, phrase or number. Click a result to inspect its frame, choose Replace beside a single hit, or use Replace all to change every editable occurrence. Matching is literal. Blank replacement deletes the matched text. Locked frames and master items remain read-only. Close the dialog and use Ctrl+Z to undo the batch.')
item('Keep an article together','Find counts a linked article on its starting page, including copy flowing onto later pages. The story editor shows a word and character count. Use Page setup to turn on continuation labels. New issues use them by default. Existing 2.0 issues keep their original layout until you turn the option on.')
item('Reorder and remove pages','Use the arrows above the page thumbnails to move the selected page. Page fields and continuation references update automatically. Frame links follow the story even when you change the page order. If a deleted page contains the start of a linked article, the first remaining frame inherits its text. Deleting every frame removes the article. Check for overflow after any change.')
item('Align article lines','Choose a line grid in Page setup and toggle Guides to see it. Body lines begin on shared rows relative to the margin. The editor uses a multiple of the grid interval for larger text. Headline and caption styles keep their own leading. Review the actual baseline when mixing fonts and scripts. Turn the grid off to restore frame leading.')
item('Set preflight limits','Open Preflight or Export PDF. Set the minimum photo resolution and the maximum ink percentage for visual inspection. Settings are stored with the issue. For a production run, enable Block export for pages with warnings. It checks only the chosen pages. Ink coverage requires a separate visual review. Click any warning to select the frame.')
item('Send just the changed pages','In Export PDF, enter a range such as 1, 3-5, 8. Export range keeps original page numbers and sorts pages into issue order, dropping duplicates. Invalid or reversed ranges are disabled. The entire article still flows through its original frames. Exporting a partial issue does not recompose it.')
print(y);c.showPage()
heading(6,'Inspect total ink coverage')
item('From four plates to a single warning map','Open Plate preview and choose Total ink. Each pixel adds cyan, magenta, yellow and black. Red highlights areas above the selected limit. In Export PDF, turn on Use K only for near-black text and rules and repeat the inspection. This can change the colour of dark headings. Explicit text-frame choices take precedence. Photos keep their colour.')
from PIL import Image
for x,file,label in [(42,'build/ink.png','Original     /     288% peak'),(307,'build/ink-after.png','K only     /     233% peak')]:
 im=Image.open(file)
 # Crop the UI screenshot for the print guide.
 from reportlab.lib.utils import ImageReader
 c.drawImage(ImageReader(im.crop((438,97,1062,889))),x,310,width=244,height=310)
 c.setFillColorRGB(.02,.4,.36);c.setFont('Helvetica-Bold',12);c.drawString(x,288,label)
y=254
item('Measured on the sample front page','With the FOGRA39 coated profile and no photos, the preview showed 1.140% of the page above a 240% example limit. After the change no sampled pixels exceeded that limit. Four control patches measured 100%, 200%, 250% and 400%. These numbers describe this test page only.')
item('Confirm with your printer','The preview samples at 72 dpi and can miss fine features. Use the actual press ICC profile and ink limit. Check the full-resolution file before production. The preview does not certify PDF/X compliance or automatically correct images.')
print(y);c.showPage()
heading(7,'Choosing a production workflow')
item('Adobe InDesign','For complex multilingual publications, InDesign offers mature type composition, paragraph and character styles, and detailed preflight. Folio 2.1 adds literal issue-wide corrections, an article line grid and configurable photo checks. It lacks GREP styles, full typographic controls and independent standards validation.')
item('QuarkXPress','QuarkXPress offers precise page geometry, typography and professional print controls. Folio focuses on fast seven-column assembly, linked continuation labels and ad pricing. Its page format remains fixed at 15 by 20 inches, and Newsroom uses sequential handoffs.')
item('Scribus','Scribus is a useful free option for colour-managed publishing and flexible PDF output. Folio offers a shorter route from Word copy to a newspaper proof with ad pricing and ink review. It still requires Ghostscript for its press workflow and offers fewer print standards.')
item('PageMaker 7','PageMaker remains relevant to archives of legacy jobs. Folio 2.1 provides a current Windows installer, Unicode text and automatic layouts. It cannot open native PageMaker documents. Keep source files and compare original proofs when migrating legacy articles.')
item('Recommended trial','Use a copy of a real issue. Time the first layout, make three corrections across pages, move a continuation, export a revised range and inspect the four plates. Check Manipuri copy against the approved original. Compare printed proofs at full size before switching the production workflow.')
item('Evidence and limitations','This is a feature comparison rather than a speed benchmark. Only Folio was exercised in this test. Version 2.1 passed local Linux editor and print tests. The Windows package was unpacked and checked. Earlier Windows Server results apply to 2.0 only. The installer is unsigned.')
print(y);c.save()
