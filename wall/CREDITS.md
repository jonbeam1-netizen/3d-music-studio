# Whose sound engines are in the giant cable synth

`sound/wall.wasm` is our own instrument (`sound/wall.cpp`) with a few engines by another author inside, unchanged.
All of them may be used in games, free or sold, as long as the texts in `licenses/` travel with the game.
Nobody named here has endorsed this project, and none of these names is shown in the game.

| Module in the wall | Engine | Who | Licence | Version | Licence text |
|---|---|---|---|---|---|
| STRINGS + BOWLS | Rings (resonator, strings, plucker) from pichenettes/eurorack | Emilie Gillet | MIT | `f4cfa769` | `Rings-Clouds-Warps-MIT.txt` |
| CLOUD | Clouds (granular processor) | Emilie Gillet | MIT | `f4cfa769` | the same |
| CROSS | Warps (modulator, vocoder) | Emilie Gillet | MIT | `f4cfa769` | the same |
| KICK, SNARE | drum models of Plaits, and the helper library stmlib | Emilie Gillet | MIT | `f4cfa769`, stmlib `d18def81` | `Plaits-stmlib-MIT.txt` |
| all | parts of the C and C++ libraries the compiler adds | their authors | MIT, Apache 2.0 with LLVM exception | ziglang 0.17.1 | `wasi-libc.txt`, `libcxx-Apache-2.0-LLVM.txt`, `zig-MIT.txt` |

Everything else is ours: tones, chord, swarm, wind, hats, tock, filter, mouth, fold, echo, room, mixers, every
control and beat module, the cables, the key, the last stage that keeps it soft on the ears, and all patches.

Left out on purpose: `stmlib/fft/shy_fft.h` is not in the downloaded library. Only Clouds' spectral mode needs it, and
we do not use that mode; `sound/stand_in/` holds an empty stand-in of our own.

Build again: `python tools/wall_build.py <python with ziglang 0.17.1>`. The game only needs `sound/wall.wasm`.
