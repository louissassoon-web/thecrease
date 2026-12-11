# Revision 41 validation, 11 December 2026

Source: GitHub master `96057fc` (revision 40), then the work described under "Revision 41" in `PROJECT_NOTES.md`. Built page: `dist/index.html`, sha256 in `RELEASE.json`; `node tools/build.mjs --check` reproduces it.

## What was run

On the final source, each exit 0:

| Check | Result | Output |
|---|---|---|
| Offline shell | 12 of 12 | `offline.txt` |
| Portable review groups | 168 of 168 (11 in `check-r41.cjs`) | `review.txt` |
| Balance contract, unedited | 48 of 48 | `balance.txt` |
| Revision 38 acceptance, unedited | 51 of 51 | `balance-r38.txt` |

`balance.txt` and `balance-r38.txt` are byte for byte the files in `validation-v40/`: the one engine rule applies to the player's own stroke, which neither harness plays.

## Main figures

| Measure | Revision 40 | Revision 41 | Tool |
|---|---|---|---|
| Player's attacking stroke at spin, 240 ms late: contact | 10% | 94% | `tools/r41/late.cjs` |
| the same: off the body, lbw | 45%, 12% | 3%, 1% | |
| the same, 280 ms late: contact | 0% | 63% | |
| Late cut at spin, 180 ms late: contact | 71 to 81% | 88 to 95% | `tools/r41/lateangle.cjs` |
| Computer's batters, pace, the early side, defence | | unchanged | `check-r41.cjs` |
| Catches in which the catcher waits with his back to the ball | 182 of 300 | 65 of 300, for 0.01 s | `tools/r41/waiting.cjs` |
| time with his back to it, of 1.01 s waiting | 0.57 s | 0.01 s | |
| Chase behind the keeper, 8 balls, 2,687 frames: camera jumps of over 2.5 m in a frame | 24 | 0 | `tools/r41/judder.cjs` |
| the same: frames with a sharp change of speed | 15 | 3 | |
| Lifted views with the camera outside the rope, of 36 from the bowler's end: Lord's | 16 | 11, none with a stand in the way | `tools/r41/lifted.cjs` |
| the same: MCG | 16 | 4, none with a stand in the way | |
| Sightscreens, distance from the middle (rope at 70 m) | 69 m | 72.6 m | |
| A running batter's blade, nearest approach to a leg | 10.9 cm | 17.5 cm | `check-r41.cjs` |

The 240 ms and 280 ms rows are 273 balls of spin from a computer Test with strokes in three directions. The revision 40 column was measured on `review-fixtures/core-v40.js`.

## The running stride

Carnegie Mellon University Graphics Lab Motion Capture Database, subject 16, trial 45: 3.97 m/s, a cycle of 0.69 s, 2.75 m to a pair of strides. `tools/motion/extract.py` and `emit.py` rebuild `Gait.run` from the recording byte for byte. `check-r41.cjs` holds that every bone keeps its length, both feet stay on or above the ground, the cycle closes after 3.2 m, left mirrors right half a cycle apart, and that without `motion: 41` every pose is revision 40's.

## Seen in a browser

Headless Chrome at 412 by 839 with a fake clock, driven through saved matches: the lifted view of a straight boundary from the Nursery End at Lord's, before and after; a chase to the straight boundary at the MCG and one behind square at Lord's, from the batting side; a run-out chance in the field at Newlands, with the end chosen in time and with the chance left to pass; the screens before the toss in a Test at Lord's; a catch in the deep and its replay; fielders and batters running.

## Not verified

- No phone or tablet. Touch, sound, Safari and an installed copy were not tested.
- The stroke that is too early to count and a batter pulling up after a dead ball were not looked at on screen; `check-r41.cjs` covers both.
- The catcher's turn was confirmed by the direction the rig faces, in play and in the replay. At the replay's distance the figure's front and back are hard to tell apart by eye.
- The bundled Three.js build builds and was not run. It is 1.39 MB, 492 kB more than the plain build, as in revision 40, and over the 1.2 MB in `CLAUDE.md`.
- The hosted game at the address in `RELEASE.json` was not updated.
- The steep lifted view was judged from four pictures. It is close to a plan view and may want a lower limit than 73 degrees.
- The chase and false-start thresholds are first values and have not been played.
