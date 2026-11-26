# The mathematics behind QRX

## From modules to symbols

An image pixel renders part of a square module. A payload module stores one masked bit. Read eight unmasked bits in placement order to get a QR codeword, which is one Reed–Solomon symbol. Altering seven bits in one codeword costs one symbol error. Altering one bit in seven different codewords costs seven.

## Arithmetic with bytes

A byte can represent a polynomial over GF(2). Addition is XOR because coefficient sums are taken modulo two. For example, `0x53 XOR 0xCA = 0x99`. Multiplication is polynomial multiplication reduced modulo `x⁸ + x⁴ + x³ + x² + 1` (`0x11D`). Powers of α = 2 enumerate all 255 nonzero elements, so multiplying nonzero field values adds their exponents modulo 255. Division subtracts exponents.

## Parity and syndromes

For r parity symbols, build the generator from the factors `(x − αⁱ)` for i from 0 to r − 1. Multiply the data polynomial by `xʳ`, divide by the generator, and append the remainder. Subtraction and addition coincide in this field, so the final block is divisible by the generator. It evaluates to zero at every generator root. Those evaluations on the received block are the syndromes.

## Locate, solve and verify

With errors present, the syndrome sequence satisfies a recurrence. Berlekamp–Massey derives the shortest candidate recurrence and its locator polynomial. Chien search evaluates that polynomial at the inverses of the candidate location values. For a codeword index p in a block of n symbols, the location value is `X = α^(n−1−p)`.

Given locations, solve the finite-field equations `Sᵢ = Σ Eⱼ Xⱼⁱ` for XOR magnitudes E. QRX uses Gaussian elimination on the first e equations for e located errors, applies the magnitudes, then recomputes all r syndromes.

## The bound

For e unknown-location symbol errors and s known-location erasures, the guarantee is `2e + s ≤ r`. A known erasure supplies the symbol address. An unknown error requires locating the address as well as solving for the magnitude. The main lab uses unknown errors. The prediction simulator additionally supports explicit erasure addresses. The guarantee applies to Reed–Solomon symbols within a block and assumes the decoder reads usable format information.

Beyond the guarantee the solver can fail, or its candidate can be closer to another valid block. Zero syndromes show membership in the code. QRX compares recovered text to the original separately to evaluate the experiment.

- [Thonky error correction coding](https://www.thonky.com/qr-code-tutorial/error-correction-coding)
- [NASA Reed–Solomon tutorial](https://ntrs.nasa.gov/citations/19900019023)

## One concrete recovery in the exhibit

At level M the demonstration flips ten bits, grouped 1 + 2 + 3 + 4, in words 2, 5, 8 and 11 (zero-based). The level supplies ten parity bytes. Four unknown errors require at most eight parity constraints, so they are within the guarantee. The cinematic displays the received byte, magnitude and corrected byte for each position. The byte values depend on the message. Word positions in this example do not.

In the equal-damage comparison, both grids have ten changed bits and identical functional patterns. The concentrated indices 12 through 21 touch two bytes. The distributed case touches one bit in each of ten bytes. A deterministic search tests the distributed pattern at level H. The selected indices are then reused at every level, and each displayed outcome is independently decoded.

## Reading experiment intervals

Consecutive-seed runs report observed fractions. Optional pseudorandom seed draws expose a model-based Wilson interval per cell. With z = 1.96, n draws and observed fraction p, the center is (p + z²/2n)/(1 + z²/n). The radius is z√(p(1−p)/n + z²/4n²)/(1 + z²/n). Coverage is approximate under a binomial sampling model. Reusing the same draws across levels permits paired comparisons. Timing is measured separately and varies by browser.
