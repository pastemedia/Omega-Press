# Omega Press · Folio Press Pro 2.1

Desktop newspaper layout for Windows 10 and 11 (x64). Compose 15 × 20 inch editions using a seven-column grid, reusable masters, linked text frames and editable photo areas.

[User guide and comparison](docs/Guide.pdf) · [Starter issue](docs/Sample.newspaper) · [Image masthead template](docs/Masthead.newspaper)

Version 2.1 adds find and replace across an edition, automatic continuation labels, page reordering, linked story preservation, page-range export, a body line grid and optional export blocking. The total ink map uses 72 dpi separations and is a proofing aid. Review near-black conversion with the correct paper profile. The installer is unsigned.

![Folio Press Pro editor](docs/editor.png)

## Get started

1. Download the installer and verify its SHA-256 checksum against SHA256.txt. This build is unsigned. It installs alongside Folio Press 1.0.
2. Press Ctrl+N for a new issue, or use Ctrl+O to open a .newspaper project. Save a separate Pro copy of older projects.
3. Double-click a frame to edit a story or place your own artwork. Auto layout can import Word text and pair it with JPEG or PNG images. The public templates have empty photo and masthead slots.
4. Check Preflight before exporting. Empty image slots are omitted from the PDF.

## Production notes

- Standard RGB PDF export runs locally. CMYK PDF/X-3 and plate previews require [64-bit Ghostscript 10](https://ghostscript.com/releases/gsdnld.html) installed under Program Files/gs. Select the printer's output ICC profile for each session. The bundled FOGRA39 coated profile is a demonstration default.
- Unicode Bengali and Meetei Mayek fonts are included. Supply licensed SHREE-MAN7 fonts separately. The experimental converter covers a subset of Bengali-script legacy characters. Proof every conversion.
- Newsroom assignments support sequential shared-file editing with stale-save detection. TextRank ranks headline phrases locally. Optional generative suggestions require Ollama and an installed model on localhost port 11434.
- The editor and press pipeline were tested on Linux. Native Windows installation, licensed SHREE rendering, generative model output and physical printing require local verification. Check final PDF/X compliance independently before a press run.

## Build from source

Use Node.js 24, npm and Electron 39.2.3. Run `npm ci`, `npx tsc` and `npm run build`. Launch the app directory using the matching Electron binary.

For Windows packaging on Linux, install NSIS 3.11, create the pro directory and extract the official Electron Windows x64 distribution under build/win after checking the release checksum. Run `node bundle.mjs` followed by `makensis setup.nsi`. The installer is written to pro/.

For smoke tests, extract the matching Linux x64 Electron distribution into build/linux, install Ghostscript 10 and create pro/. Run `npm test` in an isolated test environment. The automated test harness disables Chromium sandboxing for the test process, mocks file dialogs and writes test outputs under build/ and pro/. The stale-save test deliberately triggers a conflict. Run `python build/proguide.py` with ReportLab and Pillow installed after the tests to generate the illustrated guide.

## License

See [GNU GPL version 3](LICENSE) and [third-party notices](ThirdParty.txt). Electron includes its own license notices. FOGRA39L_coated.icc from TeX Live colorprofiles is marked free of known copyright restrictions.
