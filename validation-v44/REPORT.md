# Revision 44 validation, 14 December 2026

Source: GitHub master `f8c98f4` (revision 43), then the work described under "Revision 44" in `PROJECT_NOTES.md`. Built page: `dist/index.html`, sha256 in `RELEASE.json`; `node tools/build.mjs --check` reproduces it.

## What was run

On the final source, the five commands of `npm run check` in its order, in one run, exit 0:

| Check | Result | Output |
|---|---|---|
| Offline shell | 12 of 12 | `offline.txt` |
| Portable review groups | 189 of 189 (8 in `check-r44.cjs`) | `review.txt` |
| Balance contract, unedited | 48 of 48 | `balance.txt` |
| Revision 38 acceptance, unedited | 51 of 51 | `balance-r38.txt` |

This revision changes nothing the engine reads. `balance.txt` and `balance-r38.txt` are, byte for byte, the files in `validation-v43/`; so is `offline.txt`.

## Main figures

The engine and the old figures, against the frozen revision 43 engine (`review-fixtures/core-v43.js`), all in `check-r44.cjs`:

| Measure | Value |
|---|---|
| Balls prepared, played by the computer, resolved for three inputs each (its stroke, the same played late, none) and applied | 240 Test balls and 115 T20 balls, identical |
| A career packed by this build and by revision 43's | identical; schema 5 |
| A save holding a ball of version 43; of 44 | accepted; refused |
| The wicketkeeper without `keeping`, a slip, a fielder picking up and the umpire, posed at three times each | identical to revision 43 |
| The bowler at the release and at eight moments from 0.05 s after it, right arm and left | within a billionth of a metre of revision 43, every joint |
| The bowler in his run-up, at five moments | the same figure 0.38 m further back |

The fifty (a four that takes a Twenty20 batter past fifty, driven through the interface):

| Measure | Value |
|---|---|
| While the four's banner shows | no salute, the picture as it was |
| While the fifty's banner shows, 3.5 s | one close shot throughout, 6.05 m from the batter (the view from the crease is 23 m from the far end); the batter's feet above the lowest quarter of the picture; `data-salute` true; he salutes standing tall |
| After it | back to the view from the crease |
| The same ball with motion reduced | no salute, no close shot, banner where it was |
| A team's hundred | no salute, no close shot |
| Batters who had run when a milestone came, in 4,310 simulated T20 balls | 28 of 28 (fours 677 of 678, sixes 196 of 196) |

The wicketkeeper, against the film (Pexels video 15061640; 114 frames, 111 with a pose; `tools/motion/keeper-film.json`):

| Measure | Film, at the rig's size | Revision 44 | Revision 43 |
|---|---|---|---|
| Feet apart, down | 0.82 m (2.6 shoulder widths) | 0.80 m | 0.26 m, standing |
| Hips above the ground, down | 0.59 m (0.61 of standing) | 0.575 m | 0.71 m |
| Shoulders, as a share of their height standing straight | 0.58 | 0.585 | |
| Trunk from upright, down | | 55 degrees | |
| Gloves, down | on his knees, a shoulder width apart | together, 0.32 m off the ground | on his hips |
| Knees, down | | 96 degrees | |
| A take at 0.25, 0.9, 1.5 m: hips | | 0.56, 0.76, 0.86 m on a base of 0.77 m | where the ball met the gloves, feet together |
| The give | | up to 0.22 m towards the body in 0.25 s | none |

The bowler, against the side film (iStock video 848620040, a watermarked preview; 134 frames, 134 with a pose; `tools/motion/bowl-side-film.json`):

| Measure | Film | Revision 44 | Revision 43 |
|---|---|---|---|
| Back foot lands, front heel lands, seconds before release | 0.354, 0.142 (at five times slower than life) | 0.35, 0.15 | the same |
| Slowing of the film, by the fall of hips, chest, rough centre of mass | 5.2, 5.8, 4.8; taken as 5 | | |
| Delivery stride, ankle to ankle | 1.20 m in the picture: 1.33 to 1.50 m along the pitch at the rig's size | 1.35 m | 1.02 m |
| Hips behind the back foot at its landing | 0.37 m at the rig's size if nothing lies across the pitch | 0.27 m | 0.22 m |
| Hips' travel from that landing to the release | 1.53 m, on the same footing | 1.50 m | 1.12 m |
| Hips' speed in the run-up; through the stride; from 0.05 s after the front foot lands | 5.0; 4.8; 3.3 m/s | 5.2; 4.95; 3.0 m/s | 5.2; 3.5; 2.85 m/s |
| Front knee at landing; reach ahead of the hips; hips' height | 6 to 8 degrees as seen; hips 0.74 m up at the rig's size | 2 degrees; 0.63 m; 0.74 m | 20 degrees; 0.54 m; 0.79 m |
| Front knee 0.1 s before release; at release | 30 to 35 degrees; still bent | 33 degrees; 2 degrees | 22 degrees; 2 degrees |
| Back knee 0.08 s after its landing | 60 to 68 degrees | 59 degrees | 59 degrees |
| Through the film's camera, landing to landing, mean distance from the film: hips, back ankle, front ankle | | 0.16, 0.11, 0.21 m | 0.39, 0.37, 0.26 m |
| Wrist above the ankle at release, at the rig's size | 1.74 m | 2.08 m | 2.08 m |
| Back foot behind the bowling crease; front ankle behind the popping crease | | 0.41 m; 0.28 m | 0.08 m; 0.28 m |
| Nearest he passes the umpire | | 0.72 m | 0.83 m |

How the film was placed: the stumps found by colour in 35 frames and the pan by following corners in the trees agree to 0.4 px (rms); scale about 174 px to the metre from the stumps' height; camera 34 degrees in front of square from the stumps' spread. `tools/motion/README.md` has the commands, and they reproduce the stored track and table exactly.

## Fixtures

New: `review-fixtures/core-v43.js`. Changed: one line of `check-r42.cjs`, which asked that the back foot land within 0.25 m of the bowling crease and now asks for the film's stride (1.35 m, back foot 0.25 to 0.55 m behind the bowling crease, front foot behind the popping crease as before). `review-check.cjs` runs `check-r44.cjs` and counts 189. Reasons are in `PROJECT_NOTES.md`.

## Seen

Headless Chrome, 412 by 839, fake clock. In this build: a four that brings up a fifty in a Twenty20, at fifteen moments from the four's banner through the close shot and back, no page errors; the bowler's delivery from the batter's end at twelve moments from 0.45 s before release to 0.10 s after, and from behind his arm at twelve moments through a ball bowled by hand, each beside revision 43's build; the wicketkeeper in those same frames from behind the bowler's arm, standing where revision 43's stands and going down from about 450 ms into the action. In the build before the bowler was refitted (the keeper's code has not changed since): the replay of a catch behind.

From either end the bowler's longer stride is hard to see: it lies along the line of sight. From the side he was seen as stick figures only, the rig drawn over the film's joints (`tools/motion/bowlsidesheet.py`).

## Not verified

No phone or tablet. A hundred, 150 and 200, a left-hander's salute and a salute by a batter who had not run were not seen on screen. The keeper was not seen taking a ball down the leg side or above his head on screen; those rest on rig sheets and numbers. The WebGL renderer was not seen. One camera cannot separate distance along the pitch from distance across it, so the stride is good to about a tenth of a metre; the film's speed is good to about a tenth. The film's bowler and keeper cannot be shown to be adults by any record: both are plainly grown men. Whether iStock's terms allow a preview to be measured is not something this report can settle; `PROJECT_NOTES.md` sets out what was done.
