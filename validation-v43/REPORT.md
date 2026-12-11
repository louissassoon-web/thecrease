# Revision 43 validation, 11 December 2026

Source: GitHub master `96057fc` (revision 40), revisions 41 and 42 as recorded in `validation-v41/` and `validation-v42/`, then the work described under "Revision 43" in `PROJECT_NOTES.md`. Built page: `dist/index.html`, sha256 in `RELEASE.json`; `node tools/build.mjs --check` reproduces it.

## What was run

On the final source, in one run of `npm run check`, exit 0:

| Check | Result | Output |
|---|---|---|
| Offline shell | 12 of 12 | `offline.txt` |
| Portable review groups | 181 of 181 (6 in `check-r43.cjs`) | `review.txt` |
| Balance contract, unedited | 48 of 48 | `balance.txt` |
| Revision 38 acceptance, unedited | 51 of 51 | `balance-r38.txt` |

This revision changes what the engine reads, so the balance figures are not those of revision 42. Every band is as it was. What moved in the contract:

| Measure | Revision 42 | Revision 43 | Band |
|---|---|---|---|
| T20 ground strokes, 130 ms timing sd: balls per wicket | 26.32 | 27.57 | 12 to 40 |
| AI T20 first-innings mean | 172.09 | 171.8 | 150 to 180 |
| AI T20 first-innings wickets | 7.99 | 8.06 | 5 to 8.5 |
| AI T20 lbw, % of dismissals | 7.43 | 8.16 | 4 to 20 |
| AI Test first-innings mean | 364.39 | 365.29 | 280 to 400 |
| AI Test bowled, % of dismissals | 14.86 | 14.5 | 10 to 30 |
| AI Test lbw, % of dismissals | 12.84 | 13.22 | 8 to 25 |
| AI Test won by the side batting last, % | 48.33 | 44.17 | 30 to 65 |
| Spin v pace, 130 ms ground strokes: balls-per-wicket ratio | 0.82 | 0.8 | 0.6 to 1.6 |

In the acceptance harness the largest movements are Test attacking pace edges that reach the rope (10.43% to 12.28%, band 6 to 19) and Test slow short wide balls left alone (9.58% to 10%, band 0 to 12). Nearest a band's edge: AI T20 first-innings wickets at 8.06 of 8.5, and those leaves at 10 of 12.

## Main figures

| Measure | Value | Tool |
|---|---|---|
| Films tracked: frames, frames with a pose | side-on 597, 597; from behind 369, 368 | `tools/motion/filmtrack.py` |
| Drive at contact, front and back knee bend: film, version 43, version 41 | 60 and 32; 59 and 28; 44 and 30 degrees | `tools/motion/batmeasure.py`, `check-r43.cjs` |
| the same, ankles apart | film 1.08 leg lengths (0.95 m); rig 0.955 m, as before | |
| the same, trunk from upright | film 28; version 43 29; version 41 25 degrees | |
| the same, hips above the ankles in leg lengths | film 0.86 at contact and 0.83 a third of a second later; version 43 0.83; version 41 0.86 | |
| Waiting with the bat up, head to the off side of the hips | from-behind film 0.26 to 0.33 m; version 43 0.27 m; version 41 0.18 m | |
| Stance at rest, version 43: trunk from upright, knees, trunk length, bat's toe above the ground | 48 degrees; 38 and 39 degrees; 0.43 m; 17 mm | `check-r43.cjs` |
| Stance at rest, version 41 | 24 degrees; 32 and 28 degrees; 0.35 m; 85 mm | |
| The films' stances, for comparison: hips above the ankles, knees | 0.96 to 1.00 leg lengths, 12 to 28 degrees, bat held up | `tools/motion/bat-film.json` |
| Tap: the toe's height at the bottom and top | 17 and 90 mm (version 41: 85 and 156 mm, never on the ground) | |
| Bones through every stroke, hand and age (19,440 poses) | exact; feet on the ground; bat never below it (version 41: 3 mm into it) | |
| Hands' fastest movement in a hundredth of a second, front-foot drives | 3.8 to 5.0 cm (version 41: 3.4 to 4.2; before the hands were carried in front of the chest: 4.7 to 9.3) | |
| Elbows, the same | 5.6 to 6.6 cm (version 41: 6.4 to 9.5) | |
| Hands ahead of the chest's line 140 ms after contact on a straight drive | 0.18 m (version 41: 0.08 m behind it) | |
| Balls of version 41 resolved by this engine and by revision 42's, four inputs each (the computer's stroke, late, early, none) | 260 Test balls and 115 T20 balls, identical | `check-r43.cjs` |
| Poses of versions 4 to 41 against revision 42's | identical, 15 strokes, both hands, 31 ages, 8 versions | |
| Saves holding a ball of version 40, 41, 43; of 42, 44 | accepted; refused | |

What the new figure changes for a ball that beats the bat, on 2,269 balls from six simulated innings (`node tools/motion/batbody.cjs`):

| Case | Same verdict as version 41 | Something in the way: version 41 | version 43 |
|---|---|---|---|
| Nothing offered | 95.5% | 14.4% | 15.1% |
| The computer's stroke | 90.6% | 60.8% | 67.7% |
| Played 120 ms late | 90.2% | 60.9% | 67.8% |
| Played 150 ms early | 90.6% | 62.0% | 68.2% |

With the computer's stroke, by part, version 41 then 43: body 498 and 564, pad 543 and 579, thigh 110 and 127, arm 114 and 128, helmet 35 and 48. He is further forward and lower, so more of him is in the line.

The second bowling film (Pexels video 15061608, real time at 120 frames a second), read by eye from frames 0.025 s apart, against the film `Bowl` is shaped on:

| Event, seconds before release | Second film | First film |
|---|---|---|
| Back foot lands | 0.165 | 0.35 |
| Front foot lands | 0.085 | 0.15 |
| Bowling arm level | 0.07 | 0.07 |

His run-up, from `tools/motion/cadence.py`: a pair of steps every 0.46 to 0.61 s, mean 0.51 s, 3.9 steps a second. The game's bowler takes 3.25 (a 3.2 m pair of strides at 5.2 m/s).

## Seen

Headless Chrome, 412 by 839, fake clock, batting view in a Test: a left-hander waiting in his stance while the bowler runs in and beginning to lift the bat with the ball in the air, at fourteen moments; a right-hander's lofted drive from the stride to the follow-through and the ball's flight, at fourteen moments. In a Twenty20, a right-hander's stance before the first ball of an innings. After the pull request was opened: a square cut, a pull, a forward defence and a left-hander's drive, seven moments each; the striker's stance and lift from the bowler's end, in the bowling view; and a four that brings up a fifty, through both banners. No page errors in any of them. On rig sheets, from behind and from the off side: straight drive, on drive, lofted drive, forward defence, square cut, pull, back-foot punch, each beside revision 42's where it changed, and the salute.

## Not verified

No phone or tablet. The sweep, the back-foot punch and the dug-out yorker were not seen on screen and rest on rig sheets and numbers. The salute cannot be judged on a screen this size: the milestone banner covers the batter while he raises his bat, as it did before this revision. The WebGL renderer was not seen. The films' batters cannot be shown to be adults: both are adult-sized and nothing suggests otherwise, a clip that showed a child was set aside in revision 42, and only measurements were taken. The knee bends and trunk angles from the films come from a pose estimator's three-dimensional joints and could be several degrees out.
