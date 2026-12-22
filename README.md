# Omega Press · Folio Press Pro 7.0

Desktop newspaper layout for Windows 10 and 11 (x64). Compose 15 × 20 inch editions using a seven-column grid, reusable masters, linked text frames and editable photo areas.

[Download Windows x64 installer](https://github.com/pastemedia/Omega-Press/releases/download/v7.0.0/FolioPress-Pro-7.0-x64.exe) · [Release notes and checksums](https://github.com/pastemedia/Omega-Press/releases/tag/v7.0.0)

[User guide and comparison](docs/Guide.pdf) · [Starter issue](docs/Sample.newspaper) · [Image masthead template](docs/Masthead.newspaper)
## New in 7.0

Open **Edition lab** next to Mayek AI. Approve articles in Production desk first, then compose a section from queue order or use a locally installed Ollama model to rank it. The model receives titles and opening excerpts. Advertising uses an exact excerpt of the supplied copy for the suggested headline. Review the draft page diagrams before appending editable frames. The layout engine sizes the frames and checks overflow. Manual composition works without a model.

Type compares seven spacing settings for plain stories. For legacy conversion, select a standalone SHREE frame and load a JSON object with the exact font, a source description, a pairs object and a tests array of approved legacy and Unicode string pairs. Every key must be exercised. Passing samples show agreement with that reference set only. Supply the licensed fonts and independently proof conjuncts, places and punctuation.

Artwork adds editable radial polygons, path reflection and gamma and sharpening on RGB image copies. Workspace stores up to twelve named arrangements locally. IDML now exchanges basic italic, tracking and leading values. Verify against the target InDesign version. The [mobile newsroom](docs/Newsroom.md) supports offline draft storage and online filing.

### Press verification

1. Choose your printer profile and check the ICC header and fingerprint. Limit page solids preserves K and scales CMY on editable process frames. It skips locked, master and spot frames. Check the final separations for image and overprint coverage.
2. Export PDF/X-4. For a second parser install PyMuPDF and run `python docs/CheckPDF.py proof.pdf > check.json`. A nonzero exit indicates findings or a processing error. The script checks XMP, CMYK intent, selected page boxes, font extraction and page rendering. It is a subset of PDF/X-4 requirements. Confirm compliance in a professional independent validator.
3. In Edition lab → Press select the PDF and the report. Folio fingerprints them and verifies PDF and profile identity for its own check.json. Other reports need manual matching. Record remaining checks separately. A saved JSON record is an operator log.
4. Use [PressTarget.pdf](docs/PressTarget.pdf) at 100% for physical tests. Measure the rule, tonal steps and registration against your own production tolerances. Keep the measurements with your job.
5. For trusted publisher signing on Windows, run Sign-Installer.ps1 with a private code-signing certificate already in the Windows certificate store and a timestamp URL. Distribute only after signature, signer and timestamp verification.


Open **Mayek AI → Packages** for optional offline English-to-Manipuri translation, script conversion, dictation and narration. See the [Mayek setup and editorial guide](docs/Mayek.md) for official packages, privacy, voice rights and proofing.

![Mayek AI review in Folio Press](docs/mayek.png)

Open **Publisher** with F6 to review assignments and deadlines, customise the workspace, prepare type and booking reports, configure test separations and export digital editions. Read the [newsroom setup](docs/Newsroom.md) and [draft connector instructions](docs/Connectors.md) before connecting external services.

The workspace includes document tabs, facing pages, recovery snapshots, ICC soft proofs, group movement, alignment, rotation, photo adjustments, polygon clipping, table editing, shared customer records, live plain-text collaboration, offline language tools, editing recipes and a page-turning HTML edition.

The workspace includes on-page typing (F2), focus mode (F4), floating Properties, story overflow feedback, column balancing, custom trim, drawing and gradients, named spot fills and overprint, direct CMYK JPEGs, section imposition, ad bookings and billing CSV. Studio also includes experimental IDML exchange, PDF import, OCR, HTML editions, structural PDF inspection, update checks and an optional [HTTPS newsroom](docs/Newsroom.md).

The editor supports process CMYK values on frames, PDF/X-4, bleed, crop marks, two-up folded imposition, reusable paragraph and character styles, Manipuri script and numeral controls, automatic ad placement and shared-folder collaboration.

The editor also includes find and replace across an edition, automatic continuation labels, page reordering, linked story preservation, page-range export, a body line grid and optional export blocking. The total ink map uses 72 dpi separations and is a proofing aid. Review near-black conversion with the correct paper profile. The installer is unsigned.

![Folio Press Pro editor](docs/editor.png)

## Get started

1. Download the installer and verify its SHA-256 checksum against SHA256.txt. This build is unsigned. It replaces earlier Pro builds. Back up issues first.
2. Press Ctrl+N for a new issue, or use Ctrl+O to open a .newspaper project. Save a separate Pro copy of older projects.
3. Double-click a frame to edit a story or place your own artwork. Auto layout can import Word text and pair it with JPEG or PNG images. The public templates have empty photo and masthead slots.
4. Check Preflight before exporting. Empty image slots are omitted from the PDF.

## Publisher in 6.0

- **Overview** shows page status, assignees, warnings and deadlines. Category hints use English keyword lists. Summaries and headline ideas are extractive. Duplicate detection compares normalised copy within the first 20,000 characters. Review the original before approving. The process ink correction scales CMY on unlocked frames and keeps K. Review overlapping inks separately.
- **Workspace** switches themes and displays, remembers the Publisher function key and saves named appearances. Click a ruler to create an issue-wide guide. Name layers to group frames for stacking and locking. Shadows, blend modes and transparency can cause rasterisation, especially on press output.
- **Typography** uses browser text shaping with a measured line-breaking algorithm. It inserts hard breaks into plain, unlinked copy and is intended for a final column width. Preserve the unbroken original. GREP applies styles once with a worker time limit. Drop caps target plain body paragraphs. Footnotes and endnotes are independent frames with static references. Recheck placement and numbering.
- **Language** inserts Meetei Mayek letters and signs using a phonetic key palette. The glyph check compares canvas renderings of up to 500 distinct characters and can miss fallback fonts. For bidirectional maps supply JSON with exact font names in `from` and `to`, a `source` and a `pairs` dictionary. Verify conversions for context and sequencing. No authoritative dictionary or complete transliterator is bundled.
- **Revenue** filters bookings by insertion date, totals charges before tax, fills reserved classified frames and prepares draft financial and certificate forms. Review GST treatment with accounts. Use the separate handoff CLI for approved WordPress and Zoho work. Nothing posts on export.
- **Plates** can add process registration targets and colour patches outside bleed with crop marks. Section presets are two-up booklet layouts. The experimental custom AM screen accepts CMYK only, rotates a round-dot threshold per channel, and supports horizontal mirroring, polarity reversal, midtone compensation and equal-CMY replacement with K. Use a printer-approved profile and calibrated trial plates. This is not a certified RIP or a full UCR/GCR colour engine. Uncompressed intermediate planes require substantial temporary space.
- **Publish** saves local web editions and social images. Caption suggestions use nearby article text. Review captions against the photo. The WordPress export uses the story queue, which can differ from edited page text.

## Production desk

1. In **Stories**, submit each article, revise it as needed and approve it. Save copy before closing. Pagination appends one lead per new page in submission order. It fits the headline, generates folios and links up to 64 pages per article. Review short final pages manually. Existing layouts are preserved.
2. **Editions** duplicates a local issue into a new draft tab and reserves unplaced bookings whose date exactly matches the issue. Place artwork separately. Duplicating carries over bookings. Reconcile them before billing. Lock approved pages here. Changes to issue-wide settings and linked stories can still affect appearance.
3. In **Composition**, fit text, reduce single-line breaks and opt into hanging opening quotes. Widow and orphan handling is heuristic for plain text. Use the Photo contour wrap on unrotated ellipse or polygon photos. It estimates the occupied width in horizontal strips.
4. Import your own UTF-8 dictionary. A unique one-grapheme difference may yield a suggestion. For legacy copy, supply a JSON object with the exact `font` name, `source` description and `pairs` object mapping source sequences to Unicode strings. Verify the source and the results yourself. The converter matches longest sequences first and stops on unknown non-space characters. It cannot infer contextual reorderings.
5. Choose your press ICC and sheet settings in **Export PDF**. The **Press room** tab exports the layout warning report, CMYK TIFF sheets or screened 1-bit TIFF separations into a new folder. Use 300, 600, 1200 or 2400 dpi and 0–4 pixels of trapping on the screened output. Verify the manifest, dots, orientation, screen angles and polarity with the printer. The manifest is written after plate counts pass. Discard partial jobs. High resolutions can require gigabytes of temporary space.
6. Set output channel scales for pre-separated Adobe CMYK JPEGs under **Keep CMYK JPEG channels**. Inspect with Soft proof. The ordinary editing view shows the original. Preview each plate and check the total ink map for photos and overlapping inks. The saved report flags individual process colours and layout risks. It cannot certify the finished PDF.
7. Save a 1080 × 1350 trimmed proof of the current page for Instagram. Studio exports a local HTML website or flipbook. No external post is made.

## Scripting and performance

Run trusted plugins outside the editor with Node 24. A plugin runs with the permissions of your account. Review its source first. Folio never loads executable scripts from issue files.

```sh
node plugin-runner.cjs docs/Sample.newspaper draft.newspaper plugins/headlines.mjs
```

An ES module exports `apiVersion = 1` and a default function receiving `{doc, frames, id, log}`. It can return a new issue or edit the in-memory document. Pass multiple plugins to run them in order. The runner validates frame links, guards sealed pages and writes a new file exclusively. Open the result and preflight it before production.

Run `node load-test.cjs` with the same prerequisites as the desktop tests to open 48 copies of the sample front page and navigate to the last one. This is a synthetic test without a full-resolution photo library. It also creates the guide screenshot for page 14.

## Other workflows

- **New tab** keeps the current document open while you open another issue. **Versions** lists local snapshots across documents. Restoring creates a new unsaved tab. Older automatic snapshots outside the latest 40 entries are removed. Manual snapshots persist in the application data directory and may contain private copy or photos.
- Shift-click frames and use **Transform** for alignment, spacing and grouping. Grouping supports translation. Rotation and resizing operate on individual frames. Rotated photo wrap uses its unrotated bounding box.
- In **Studio → Language** supply approved words and optional breaks, for example `news|paper`. Write house corrections one per line as `original => suggestion`. Flags assist review and do not replace a professional Manipuri spellchecker or grammar engine. English hyphenation uses the ISC-licensed hyphen package. SHREE frames are excluded.
- **Studio → Customers** stores the client list and posted insertions on this computer or in a chosen trusted shared folder. The folder uses a separate Folio-sales.json file and exclusive write lock. Restrict access to authorised staff. Posting updates matching issue and booking IDs. Changes to issue identity and deletions require manual reconciliation.
- **Studio → Recipes** accepts a JSON array of up to 50 actions. See the [example](docs/fit-headlines.json). Supported actions are `fit`, `rotate` with `degrees`, `label` or `style` with `name`, and `replace` with `find` and `with`. Filter using `kind` and `label`. Add `"scope":"issue"` to act across pages. This restricted scripting format does not load executable plugins.
- **Soft proof** converts through the selected press profile and renders a 110 dpi RGB simulation. A calibrated display and printer approval are still required. Run `python verify-output.py file.pdf 1080 1440` with PyMuPDF to check standard 15 × 20 inch output with an independent reader. Omit the dimensions for other sizes. Full ISO validation requires specialist preflight.

## Production notes

- Tesseract OCR needs the appropriate language files. The English OCR test used a synthetic image. Bengali text recognition and InDesign interoperability still require human review.
- Spot names and overprint apply to process-backed solid boxes and rules. Verify plates separately. Use direct CMYK mode only with pre-separated, orientation-corrected Adobe CMYK JPEGs. Other photos follow the RGB conversion pipeline.
- IDML support exchanges basic page geometry, text, links, RGB colours and embedded JPEG/PNG art. Imports append pages scaled to current trim. External image links, masters, effects, complex shapes and mixed character formatting need manual review. Test against your version of InDesign. HTML output is local and uses device fonts.
- Automatic checks and checksum-verified downloads are opt-in under Studio → Updates. Installation remains manual. The server requires Node.js 24, TLS credentials and per-user tokens.


- Standard RGB PDF export runs locally. CMYK PDF/X-4, PDF/X-1a, PDF/X-3 and plate previews require a current version of [64-bit Ghostscript 10](https://ghostscript.com/releases/gsdnld.html) installed under Program Files/gs. Select the printer's output ICC profile for each session. The bundled FOGRA39 coated profile is a demonstration default.
- Unicode Bengali and Meetei Mayek fonts are included. Supply licensed SHREE-MAN7 fonts separately. The experimental converter covers a subset of Bengali-script legacy characters. Proof every conversion.
- Open the same saved issue on each computer and enable Share. Use separate frames on a trusted file share with exclusive locking and atomic rename. Applying overlapping edits pauses sync. Save a separate copy and reconcile any conflicts. TextRank ranks headline phrases locally. Optional generative suggestions require Ollama and an installed model on localhost port 11434.
- See the [release builds and Windows Server 2025 tests](https://github.com/pastemedia/Omega-Press/actions/workflows/release.yml). Licensed SHREE rendering, generative model output and physical printing require local verification. Check final PDF/X compliance independently before a press run.

## Verification

- Run `node screen-test.cjs` to measure black coverage, compensation, mirror and polarity. Run `node business-test.cjs` for mocked draft requests and sample tax arithmetic. Both require the project build and dependencies.
- With the desktop test prerequisites installed, set `FOLIO_PHOTO_TEST=1` and run `node load-test.cjs` to generate and open 100 pages with 100 distinct 2400 × 1600 synthetic JPEGs. The Linux run opened 2,800 frames in 8.87 s and navigated to the last page in 0.88 s. This measures opening and navigation only.
- The optional server has separate dependencies under server/. See docs/Newsroom.md for the PostgreSQL integration test.

- Run `node press-test.cjs` after the build to check imposed trim, bleed, marks, signature ordering and JPEG ink scaling.
- Run `node language-test.cjs` for synthetic mapping and language checks. These fixtures do not establish real SHREE font coverage.
- Set `FOLIO_SQL_TEST=1` when running `node team-test.cjs` to include SQLite restart and revision replay.
- Run `python verify-plates.py folder 15 20` with Pillow for single sheets without marks. Use actual sheet dimensions in inches for imposed jobs or omit both dimensions. The checker inspects TIFF headers and file counts. It does not validate screening.

## Build from source

Use Node.js 24, npm and Electron 45.8.2. Run `npm ci`, `npx tsc` and `npm run build`. Launch the app directory using the matching Electron binary.

For Windows packaging on Linux, install NSIS 3.11, create the pro directory and extract the official Electron Windows x64 distribution under build/win after checking the release checksum. Run `node bundle.mjs` followed by `makensis setup.nsi`. The installer is written to pro/.

Run `node team-test.cjs` with OpenSSL available for loopback tests of newsroom permissions and conflict handling. For smoke tests, extract the matching Linux x64 Electron distribution into build/linux, install Ghostscript 10 and create pro/. Run `npm test` in an isolated test environment. The automated test harness disables Chromium sandboxing for the test process, mocks file dialogs and writes test outputs under build/ and pro/. The stale-save test deliberately triggers a conflict. Run `node load-test.cjs` in its default 48-page mode and then `python build/proguide.py` with ReportLab and Pillow installed after the tests to generate the illustrated guide.

## License

See [GNU GPL version 3](LICENSE) and [third-party notices](ThirdParty.txt). Electron includes its own license notices. FOGRA39L_coated.icc from TeX Live colorprofiles is marked free of known copyright restrictions.

## Optional Windows publisher signing

The local package and default CI build are unsigned. After building, a publisher with a Windows code-signing certificate can use Sign-Installer.ps1 with the certificate thumbprint and their timestamp provider's HTTPS endpoint. It uses Windows SDK SignTool to sign a copy of the installer and verify it, then prints a new checksum. The script requires a Windows signing environment and has not been run here. Do not upload private key files to the repository.
