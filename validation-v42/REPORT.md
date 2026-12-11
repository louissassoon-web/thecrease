# Revision 42 validation, 11 December 2026

Source: GitHub master `96057fc` (revision 40), revision 41 as recorded in `validation-v41/`, then the work described under "Revision 42" in `PROJECT_NOTES.md`. Built page: `dist/index.html`, sha256 in `RELEASE.json`; `node tools/build.mjs --check` reproduces it.

## What was run

On the final source, each exit 0:

| Check | Result | Output |
|---|---|---|
| Offline shell | 12 of 12 | `offline.txt` |
| Portable review groups | 175 of 175 (7 in `check-r42.cjs`) | `review.txt` |
| Balance contract, unedited | 48 of 48 | `balance.txt` |
| Revision 38 acceptance, unedited | 51 of 51 | `balance-r38.txt` |

`balance.txt` and `balance-r38.txt` are byte for byte the files in `validation-v41/` and `validation-v40/`: this revision changes how the bowler is drawn and nothing the engine reads.

## Main figures

| Measure | Value | Tool |
|---|---|---|
| Film: frames tracked, frames with a pose | 271, 271 | `tools/motion/filmtrack.py` |
| Film: frames from take-off to follow-through read back to front and corrected | 31 of 112 | `tools/motion/filmfrontal.py` |
| Rig against film, landing to just after release: lean, shoulder tilt | 3.3, 4.3 degrees mean difference | `tools/motion/bowlfit.cjs` |
| the same: front wrist, bowling wrist | 0.05, 0.18 trunk lengths | |
| Lean at release as the film's camera sees it: film, rig | 36, 27 degrees | |
| Held hand against the height the release reads, every ms from 450 to 1,400, four bowlers | equal to the last digit | `check-r42.cjs` |
| Held hand against the line of the release point | within 1e-12 m | |
| Held hand along the pitch from the release point: yorker (690 ms), good length, long hop (1,135 ms) | 0.23 m short, within 0.08 m, 0.33 m past | |
| Manual balls bowled through the interface and compared with the frozen revision 40 engine | 4 of 4 identical in height, line and root | |
| Planted feet: movement of the back foot, of the front foot | 0, under 12 mm | |
| Limb lengths through the action | exact | |
| Bowling view: back foot down, front foot down, arm level, earliest release, arm upright | 176, 291, 372, 450, 933 ms after the touch | |

## Seen

Headless Chrome, 412 by 839, fake clock. Bowling view, a right-arm fast bowler in a Test at the MCG: fourteen moments from 110 ms after the touch to 530 ms after release. Batting view, a Test at the club ground: the run-up, leap, delivery and follow-through at twice size.

## Not verified

No phone or tablet. Left-arm bowlers, spinners and round the wicket were checked on rig sheets (`tools/motion/bowlsheet.cjs`) and by numbers, not on screen. The WebGL renderer was not seen. Batting strokes, throws, pick-ups and walking are unchanged and were not looked at again.
