# QRX 3.0 — The Art of Recovering Lost Data

**How can a QR code remember information that has been destroyed?**

QRX is a browser-based experiment for Global Virtual Hackathon 2026, Senior Division, by The Four Musketeers of Semey Bilim-Innovation Lyceum, Kazakhstan. Generate a QR code, damage it, and follow the actual Reed–Solomon recovery trace.

## Open the exhibit

Open `dist/QRX.html` in a modern browser, or serve `dist/` on a static host. The single HTML carries the CSS, application and experiment worker. Start with **Try to destroy it.** and **Show me how**. Use **90-second demo** for the timed presentation. PowerShell and npm are only needed for development commands if you choose to run them there.

QR X-Ray links a selected module to a byte and shows original, received and corrected values. The live budget counts altered codewords against the single block's parity. Challenge points require the reconstructed block to match the reference block. The separate scan view exports PNG and SVG for each available matrix.

Breaking Point accepts a short message, correction level, damage scope, pattern, intensity, trial count and seed. Experiment results stay tied to the settings captured when Run was pressed. CSV includes the configuration, message bytes in UTF-8 hex and the actual per-trial seed. **Open trial in lab** reconstructs that trial for inspection.

## Read and teach the source

Start with docs/BEGINNER_GUIDE.md (Russian), docs/ALGORITHMS.md and docs/TEAM_INTERVIEW.md. The archive contains 35 bilingual interview questions, independent exercises, a demonstration script, the test report and this deployment guide. src/engine holds the original readable TypeScript. dist contains optimized browser files.

**From Text to QR** steps through the encoder's ten stages. **Inside the Code** reads excerpts directly from the corresponding TypeScript modules and pairs them with current trace values. The explanation selector in the lab changes the prose in the budget, encoding walkthrough and cinematic.

**Predict before you break** offers eight configurable footprints. Choose an answer to test it on a fresh copy of the lab symbol. Positions run from 0 to 20. Colored footprint cells indicate coverage; the counters measure actual changes. Two decodes receive the same grid. One also receives a user-limited list of word addresses determined by the planned footprint. No original values enter the correction function. Importing the result into the main lab returns to unknown-location decoding.

## Run locally

Use Node.js 22.12 or newer and npm. Run these commands from the directory containing this README.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. For the production build and tests:

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run preview
```

Set `QRX_CHROMIUM` to a compatible Chromium binary to use an existing installation. The Playwright suite loads the built files at a simulated GitHub Pages subpath.

## What is supported

- Version 1 byte mode with levels L, M, Q and H. QRX encodes UTF-8 bytes without ECI. Other readers may interpret non-ASCII bytes differently.
- Capacity is 17, 14, 11 or 7 bytes respectively. An empty byte payload is supported by QRX.
- Known-grid decoding reads both copies of format information. Each copy can correct up to three bit errors under the usual BCH bound. QRX accepts one readable copy or two that agree.
- The lab uses unknown-location errors, even when modules are manually erased to white. Colored overlays are for teaching. Use the original black-and-white matrix for a scanner demonstration.
- Version 1 has a single Reed–Solomon block, zero alignment patterns and zero remainder bits. Camera capture, perspective correction and additional QR versions are outside this release.
- A dedicated Web Worker evaluates up to 4,800 trials. Cancel preserves delivered rows. Restart starts a fresh dataset.

## Publish on GitHub Pages

1. Put the contents of this project directory at the root of a public GitHub repository on `main`.
2. Open **Settings → Pages** and choose **GitHub Actions** as the source.
3. Run **Deploy QRX to GitHub Pages** from **Actions**, or push to `main` after enabling Pages.
4. Open the deployment URL shown in the workflow and verify it in a signed-out browser.

The production build uses relative asset paths. It needs no service, keys, or external runtime requests. The workflow is prepared for deployment.

## Credits and references

QR encoding and Reed–Solomon recovery are implemented in TypeScript in this project. React and Vite supply the frontend foundation. Vitest and Playwright test the implementation. The development-only MIT-licensed node-qrcode package provides independent matrix fixtures.

- [DENSO WAVE QR Code versions and capacities](https://www.qrcode.com/en/about/version.html)
- [ISO/IEC 18004 QR Code symbology specification](https://www.iso.org/standard/83389.html)
- [Thonky QR Code tutorial and Reed–Solomon example](https://www.thonky.com/qr-code-tutorial/error-correction-coding)
- [node-qrcode reference encoder](https://github.com/soldair/node-qrcode)

## Competition materials

See SUBMISSION.md for the 90-second script, TEAM_STUDY_GUIDE.md for judge questions, MATHEMATICS.md for the equations, ARCHITECTURE.md for source navigation, TEST_REPORT.md for observed outcomes and limitations, and AI_USAGE.md for provenance. The release archive includes desktop and mobile screenshots.
