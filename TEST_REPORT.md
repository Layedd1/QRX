# QRX 2.0 verification report

## Baseline and reproduced defects

Before modifying the application, the Version 1 production build, all 9 engine tests and all 4 Chromium browser tests passed. A copy of the old source and build was archived separately. The previously delivered Version 1 HTML was retained.

Three additional checks against the old production build exposed defects outside the old tests.

| Action in Version 1 | Observed behavior | Version 2 regression check |
|---|---|---|
| Generate 123456789 at M, then select H | The input became QRX | Keep the input and the active symbol at M and show H's seven-byte limit |
| Hold the pointer down after flipping a finder module | The changed-module readout stayed at zero until release | Wait for the live count of one before releasing the pointer |
| Start the challenge and flip the top-left finder module | Best score became one with zero changed codewords | Structural count becomes one and best verified codeword score stays zero |

The original Version 1 selector offered one option. It was removed in favor of the static version and grid dimensions. Structural repairs and payload repairs now have different overlay colors and an explicit explanation.

## Final checks

| Executed check | Result |
|---|---|
| npm run build | Strict TypeScript check, Vite bundle, inline worker and standalone HTML produced |
| npm test | 14 Vitest cases passed |
| QRX_CHROMIUM=/usr/bin/chromium npm run test:browser | 9 Playwright cases passed |

The engine suite tests 32 independent node-qrcode matrix comparisons, all 32 independent python-qrcode penalty scores, a published parity vector, 280 seeded recovery cases, theoretical boundaries and a constructed miscorrection. It checks UTF-8 byte counts, empty and maximum messages, BOM handling, both conflicting format copies and three damaged bits in each copy. All four levels produce recoverable opening examples. Ten concentrated changes span two codewords and the distributed changes span ten.

Chromium exercised touch, mouse, keyboard, live painting, history, challenge scoring, capacity warnings, numeric validation, the cinematic, two-way X-Ray selection, judge navigation, worker cancellation/restart, configuration-preserving CSV export and per-trial replay. PNG and SVG for all three matrix states were rendered back to pixels. All 841 module-center samples per export, including the quiet zone, matched the clean boolean scan view.

The production application worked at the simulated /QRX/ static subpath. The self-contained HTML was supplied as a single intercepted HTML response with networking offline. Its worker finished a 24-trial run. Managed Chromium blocks direct file URL navigation, so a Windows Explorer double-click was not tested.

## Visual inspection and limits

Desktop (1440 × 900) and mobile (375 × 812) screenshots of the lab and cinematic are in the release archive. During inspection, a 406-pixel mobile overflow at 375 pixels was corrected by allowing the comparison grid's table container to shrink. The regression test confirms a final 375-pixel document width.

This release was tested in Chromium. Physical phone camera scans, assistive-technology sessions with human users, external hosting, and independent team review remain unverified. Real-world scan results depend on image detection and the reader's byte encoding assumptions.
