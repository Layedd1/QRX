# QRX architecture

## Data flow

```text
Text and correction level
  → UTF-8 bytes → Version 1 data codewords → Reed–Solomon parity
  → functional layout + zigzag payload + mask → original grid and metadata
  → pointer stroke, keyboard edit, or seeded pattern → damaged grid
  → BCH format selection → unmask → codewords → Reed–Solomon correction
  → byte-mode parser → recovered text and rebuilt grid
  → comparison against original text for experimental verification
```

- `src/engine/gf.ts` implements finite-field operations and polynomial utilities.
- `src/engine/rs.ts` generates parity and returns the decoder trace alongside any corrected block.
- `src/engine/qr.ts` packs messages, chooses a candidate matrix and parses received data. matrixLayout.ts owns Version 1 layout, metadata, masks, penalties and format BCH logic.
- `src/engine/damage.ts` implements reproducible spatial damage and manual brushes. Random and shape tools choose distinct modules. Rectangle and burst grow outward from a seeded center, and scratch follows a seeded line.
- `src/engine/experiment.ts` emits the outcomes of individual trials. Each level encodes the selected experiment message once and reuses the corresponding matrix.
- `Lab.tsx` owns edit history and the current generated symbol. Pointer edits collect a draft and commit a single history entry per stroke. Reset creates a reversible history entry.
- `Learn.tsx` reads metadata and the decoder's trace from the lab. `Experiment.tsx` starts and cancels the inline Web Worker, renders the recovery chart on Canvas, provides a numeric heatmap table and exports the actual trial rows.
- `Matrix.tsx` renders the original, damaged and rebuilt symbols as SVG. A four-module quiet zone surrounds each matrix.

The ordinary lab passes only the damaged grid to `decode`. The prediction simulator can additionally supply planned erasure addresses. Comparison and changed-codeword counts are outer instrumentation. Finder, timing, separator and fixed-dark modules are rebuilt from layout rules once the decoder obtains a valid block. Format information has its own BCH protection. The rebuilt view marks changed codeword bits in green and restored structural modules in blue. When decoding lands on a different valid block, the message comparison exposes the mismatch.

## Version 1 block layout

| Level | Data codewords | Parity codewords | Max UTF-8 bytes | Unknown symbol errors guaranteed |
|---|---:|---:|---:|---:|
| L | 19 | 7 | 17 | 3 |
| M | 16 | 10 | 14 | 5 |
| Q | 13 | 13 | 11 | 6 |
| H | 9 | 17 | 7 | 8 |

Each block has 26 codewords. The code reserves 4 bits for mode, 8 for byte count, and up to 4 for termination. The remaining space is filled with alternating QR pad bytes.

## Exhibits and state

Cinematic.tsx consumes the exact decoder trace. It animates the encoder's placement order, which is shared by all Version 1 masks and levels. A pauseable timer selects a position or byte. The user can scrub when motion is reduced. X-Ray joins those same positions to the received and corrected arrays. Decode failures retain available intermediate evidence.

The lab's draft grid is copied at most once per animation frame. A completed stroke adds one history entry. ExportGrid renders only boolean values, using a four-module quiet zone independent of teaching overlays. The judge tour runs its own real encoder/decoder instance so its clock never overwrites a visitor's edits.

The experiment worker sends completed trial batches. The UI discards messages from superseded workers. The standalone export inlines the Vite bundle, including its worker, into one HTML file.

## 3.0 learning path

Encoding.tsx reads the exact packed fields and imports source text with Vite raw imports. Simulation.tsx asks for a prediction before decoding. presets.ts selects locations independently of the original colors and returns the chosen address list. The erasure-aware decoder consumes addresses and values from the damaged grid. Only the experiment measures changes against the original.
