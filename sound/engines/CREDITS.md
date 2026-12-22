# Whose sound engines these are

The instruments in this folder play engines written by other people, turned into WebAssembly.
All of them may be used in games, free or sold, as long as the texts in `licenses/` travel with the game.
Nobody named here has endorsed this project.

| File | Engine | Who | Licence | Version | Licence text |
|---|---|---|---|---|---|
| `drums.wasm`, `strings.wasm` | Plaits (drum models, string tone, ensemble) from pichenettes/eurorack, and its helper library stmlib | Emilie Gillet | MIT | `f4cfa769`, stmlib `d18def81` | `Plaits-stmlib-MIT.txt` |
| `acid.wasm` | Open303 | Robin Schmidt | MIT | `313bf0d9` | `Open303-MIT.txt` |
| `ladder.wasm` | RKSimulation ladder filter, from MoogLadders | Miller Puckette | BSD, 2 clauses | `a968ec6d` | `RKSimulation-BSD-2.txt` |
| `ladder.wasm` | Improved ladder filter, from MoogLadders | Stefano D'Angelo | ISC | `a968ec6d` | `Improved-ladder-ISC.txt` |
| `ladder.wasm` | Krajeski ladder filter, from MoogLadders | Aaron Krajeski | public domain | `a968ec6d` | none needed |
| `ladder.wasm` | the two small shared headers of MoogLadders | Dimitri Diakopoulos | Unlicense (public domain) | `a968ec6d` | `MoogLadders-Unlicense.txt` |
| `fm.wasm` | msfa, "music synthesizer for Android" | Google Inc. | Apache 2.0 | `f67d41d3` | `msfa-Apache-2.0.txt` |
| `calc.wasm` | VL1-emulator | PolyValens, Jean Pierre Cimalando | CC0 or MIT, our choice: MIT | `892545cf` | `VL1-emulator-MIT.txt`, `VL1-emulator-CC0.txt` |
| `finish.wasm` | Airwindows: Density, ToTape6, ButterComp2, Console7Channel, Console7Buss | Chris Johnson | MIT | `2b01569f` | `Airwindows-MIT.txt` |
| all | parts of the C and C++ libraries the compiler adds: wasi-libc with musl, libc++, zig's runtime | their authors | MIT, Apache 2.0 with LLVM exception | ziglang 0.17.1 | `wasi-libc.txt`, `libcxx-Apache-2.0-LLVM.txt`, `zig-MIT.txt` |

The engine files are compiled as they were downloaded, with two exceptions made for speed:
- `ladder.wasm`: `src/ladder.cpp` holds our own faster versions of the RKSimulation and Improved filters, written after the originals
  above, so their licence texts stay.
- `finish.wasm` also holds our whole live desk (`src/desk.h`: channels, rooms, echo, limiter). Three Airwindows stages (Density, Console7, ToTape6) are written again there with left and right side by side; same sound to about -90 dB. The Airwindows files are untouched but call our quicker sine, arcsine and power (`src/quick.h`).

`chord.wasm` is entirely ours (`src/chord.cpp`). The code around the engines
(`src/`, all `.js` files) and every sound setting in `glassFm.js` are ours.

## Left out on purpose

- MoogLadders: Huovilainen (LGPL), Simplified, MusicDSP and the others (licence unclear or not allowed here).
- Open303: `fft4g.c` has no licence text. `src/acid_fft.cpp` is our own replacement for it.
- msfa: `synth_unit.cc`, because it carries a factory sound, and all Android parts.
- VL1-emulator: its demo song, sequencer, calculator, pictures and plugin code.
- Airwindows: everything that belongs to a plugin kit. `src/stand_in/audioeffectx.h` is our own.
- stmlib: `crc32.h` and `murmurhash3.h` (no licence head; not needed).

## Building again

`tools/engines_build.py` says how. The game only needs the `.wasm` files. `tools/engines_check.py` compares
them with a native build of the same sources.

## Recordings (not an engine)

The drum set in the amp den plays real hits, `sound/takes/`. Both sets are CC0 1.0; naming them is a thank you, not a duty. Proof and licence texts: `sound/takes/SOURCE.md`.

- Hits with sticks: Virtuosity Drums by Versilian Studios and Karoryfer Samples, played by Austin McMahon.
- Hits with brushes: Swirly Drums by Karoryfer Samples.
