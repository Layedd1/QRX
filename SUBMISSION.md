# QRX submission draft

**One-line summary**  
QRX lets you damage a real QR code and see how Reed–Solomon reconstructs its message.

**Project description**  
QRX reveals the mathematics hidden inside a Version 1 QR code. Visitors generate a symbol, damage its modules, and observe a decoder infer and repair corrupted codewords. A synchronized anatomy view links module positions to data, parity and structural patterns. The microscope uses the same decoder's trace to expose each recovery stage. Seeded trials let visitors compare correction levels and spatial patterns under controlled conditions.

**Team**  
The Four Musketeers · Semey Bilim-Innovation Lyceum, Kazakhstan  
Global Virtual Hackathon 2026 · Senior Division · Unveiling Technology

**Stack and audience**  
React, strict TypeScript, Vite, SVG, Canvas, Vitest and Playwright. Designed for secondary-school students and visitors curious about how digital information survives physical damage.

## 90-second presentation script

Press **90-second demo**. Pause and skip are available throughout.

| Time | Action and narration |
|---|---|
| 0–15 s | Show “QRX” encoded at M. “This 21-square-wide symbol carries 16 data bytes and ten extra parity bytes. What survives if we change ten bits?” |
| 15–30 s | Show the damaged symbol. “Ten squares changed across just four bytes. The decoder receives the damaged grid, reads its format and reverses its mask.” |
| 30–55 s | Follow the seven computed stages. “The zigzag read produces bytes. Nonzero syndromes reveal inconsistent parity. The locator identifies word addresses and the solver finds the XOR change for each byte.” |
| 55–75 s | Switch between Concentrated and Distributed. “Both contain ten flipped bits. One touches two words and the other ten. Compare their measured outcomes and change the parity level.” |
| 75–90 s | Show the rebuilt symbol. “Zero final syndromes verify a valid block. Comparing its decoded text with our original separately verifies the match. A camera still has to locate a grid before it can do this.” |

Use the ordinary lab after the presentation so judges can choose a message and damage it themselves.

Optional advanced demonstration: choose Predict, retain Distributed bytes and eight address hints at M, predict a result and run it. Read the two outcomes for the same matrix. The eight locations were selected from the footprint before looking at any changed values.
