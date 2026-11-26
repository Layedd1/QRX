# QRX 3.0 verification

## Baseline

Before source edits, the 2.0 source and build were archived. The unchanged strict TypeScript/Vite build passed, followed by 14 Vitest cases and 9 Playwright cases. Additional baseline Chromium checks opened the field playground, inspected generator and syndrome controls and ran all four self-checks. No page error was observed during those checks.

## Release checks

| Command | Observed result |
|---|---|
| npm run build | Strict TypeScript, Vite static build and self-contained dist/QRX.html succeeded |
| npm test | 21 Vitest cases passed across four files |
| QRX_CHROMIUM=/usr/bin/chromium npm run test:browser | 11 Chromium browser cases passed |

Independent reference coverage includes 32 node-qrcode matrices across all supported levels and forced masks and 32 python-qrcode penalty values. The existing suite also covers the published parity vector, 280 seeded unknown-error trials, empty and maximum-capacity byte messages, invalid inputs, UTF-8 boundaries, BOM preservation and conflicting format information.

New mixed-correction tests exercised 1,212 seeded blocks across all feasible unknown-error and erasure counts for each level, including pure erasures, pure errors and exact-bound cases. Additional fixtures cover duplicate, fractional, negative and out-of-block addresses, zero-magnitude identified symbols, an excessive erasure budget and a beyond-bound miscorrection. The comparison at M changed eight distinct words. The blind decode failed; the same grid with the eight planned addresses produced a verified match.

New interface coverage traverses the ten encoding stages, switches explanation levels, reads all eight source excerpts, records a prediction, runs the same matrix with and without address hints, transfers its damage into the lab, and checks corner damage. Unit checks validate deterministic footprints for every preset, distinguish covered from changed cells, and invert all source colors to verify that selected hint addresses are independent of original values.

The inherited regression suite covers pointer, touch and keyboard edits, live decoding, undo/redo/reset, level switching and challenge scoring. It also covers X-Ray, recovery animation, tour navigation, worker cancellation/restart, CSV export, trial replay and scanned-pixel equivalence of PNG/SVG for all three matrix states. The application was loaded at a static project subpath. The standalone HTML, supplied as one local response under offline network emulation, completed its worker trials.

## Reproduced and fixed during development

When new explanatory text expanded above the edit grid, a horizontal drag changed five modules where the test expected four. The matrix moved vertically while the pointer was held. Moving variable-height results below the instrument and reserving space for the opening readout restored a stable paint surface. The original assertion passes.

Desktop (1440 × 900) and mobile (375 × 812) Chromium checks exercised the default prediction comparison and captured screenshots under screenshots/. Document widths matched the viewports. No console or uncaught runtime errors were observed in these checks.

## Scope of verification

The decoder expects an aligned Version 1 QR matrix in byte mode. It does not implement camera detection or perspective correction. Its UTF-8 payload has no ECI header. The trace and deterministic presets describe these controlled conditions. Beyond the algebraic bound, a result may be incorrect even if its syndromes vanish.

Physical phone scans, Windows Explorer double-click behavior, other browser engines, human accessibility sessions, independent interviews and a public deployment were not tested. The managed browser blocks direct file URLs; the offline single-response test verifies embedded functionality. Deployment steps are in README.md.
