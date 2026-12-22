# The Wavehouse in the desk

Written by `tools/update_wavehouse.py`; do not edit. `desk/wavehouse/` is an untouched copy: never change a file in it.

| | |
|---|---|
| Wavehouse | play-test 0.016 of 2026-12-14 |
| Commit | 793b7730954fb250510e5b34ec504778d5417d48 |
| Copied on | 2026-12-21 |
| Files | 290, 5,367,677 bytes |
| Fingerprint | c1ff2661be3d56f7ca0178e609b8725c20acf2981d01d668fc29338aa3e537f2 |
| Self-test | passed on 2026-12-21 |
| Licences that came along | lib/peerjs.LICENSE.txt, lib/README.md |

- Bring in a newer one: `python tools/update_wavehouse.py`
- Is this still byte for byte the original? `python tools/update_wavehouse.py --check`
- Put the copy before back: `python tools/update_wavehouse.py --back`. Not after songs were made in the newer one: an older Wavehouse may not open them.
