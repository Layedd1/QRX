# Team study guide

Before the interview, each team member should be able to navigate the source and explain the complete recovery loop independently.

1. **Encoding.** Encode `QRX` at level M. Point to the mode and count fields, then trace one byte into the data codewords and one codeword into the module grid.
2. **Parity.** Use the microscope to find the level M generator and parity. Explain what evaluates to zero and why. Work out an XOR by hand and use the field table recurrence for the first few powers of α.
3. **Recovery.** Flip one payload module. Find its containing codeword in Anatomy and compare with the locator position and XOR magnitude. Explain why one flipped bit still counts as a whole symbol error.
4. **Experiment.** Run 30 trials per point with seed 42, then repeat with a different pattern. Compare the measured rates and codeword counts. Explain why those results depend on the trial design and cannot predict universal camera-scan success.

## Questions to practice

- **How do you know the original is not used to correct the code?** Follow the function signature and call site. `decode` takes a grid. The surrounding lab or experiment compares the returned text afterwards.
- **What does level H trade away?** It provides 17 parity bytes but leaves 9 data bytes, including the encoding overhead.
- **What if the finder pattern disappears?** Grid coordinates are supplied to QRX. A camera-based reader may fail before it reaches format decoding or parity correction.
- **Why can the decoder report success on a wrong message?** The damaged input can be within correction distance of a different valid block when the original-block bound is exceeded.
- **Does Erase mean erasure-aware decoding?** The brush paints modules white. No location list is passed to the decoder.

Try changing the seeded test parameters and reproducing the over-budget miscorrection example. Audit the QR capacity and format constants against the cited specification references before submitting.

## Questions for the 2.0 demonstration

- **Why does a missing finder square score zero?** The known grid already supplies module addresses. A finder square has no Reed–Solomon codeword index. Explain the separate structural count, then flip a real data bit.
- **Why do ten bit flips have two outcomes?** Identify the highlighted bytes in X-Ray. Compare the number of distinct symbol addresses to the per-block parity bound.
- **What does the green repaired byte prove?** Walk through received XOR magnitude, show the final syndromes, then check the experimental message comparison. Explain why the last check needs the original and the preceding algorithm does not.
- **Can we reproduce a trial or its runtime?** Reload its message, level, pattern, scope, intensity and seed. The changed matrix and result repeat. Timing depends on hardware and scheduling.
- **How would you demonstrate this to a phone camera?** Use Scan view for Original, Damaged or Reconstructed. Explain the quiet zone, then discuss why damaged finder patterns and missing ECI can affect external readers.
