# Revision 40 validation, 3 December 2026

Source: GitHub master `6bc53ec` (revision 39), then ChatGPT's checkpoint of 15:44 on 3 December 2026, then the work described under "Revision 40" in `PROJECT_NOTES.md`. Built page: `dist/index.html`, sha256 in `RELEASE.json`.

## What was run

`npm run check` on the final source, in one run, exit 0:

| Check | Result | Output |
|---|---|---|
| Offline shell | 12 of 12 | `offline.txt` |
| Portable review groups | 157 of 157 (12 new in `check-r40.cjs`, 4 in `check-film-r40.cjs`) | `review.txt` |
| Balance contract, unedited | 48 of 48 | `balance.txt` |
| Revision 38 acceptance, unedited | 51 of 51 | `balance-r38.txt` |

`node tools/measure-r40.cjs` on the frozen revision 39 engine and on this one: `measures-before.txt` and `measures-after.txt`.

## Main figures

| Measure | Revision 39 | Revision 40 |
|---|---|---|
| Computer five-day Tests (120): first-innings mean | 375.4 | 364.4 |
| runs an over, balls per wicket | 3.93, 57.4 | 3.82, 55.1 |
| bowled, lbw, share of dismissals | 27.0%, 14.2% | 14.9%, 12.8% |
| won batting last, drawn | 46.7%, 10.8% | 48.3%, 9.2% |
| rain delays a match | 0 | 1.84 |
| Computer three-day Tests (72): drawn, won batting last | not offered | 31.9%, 56.9% |
| runs an over, balls per wicket | | 5.28, 46.5 |
| Computer Twenty20 (120): first-innings mean, wickets | 166.9, 8.3 | 172.1, 8.0 |
| lbw share, rain delays a match | 4.6%, 0 | 7.4%, 0.18 |
| False strokes per 100 balls, Tests and Twenty20 | 8.8, 19.6 | 11.0, 20.8 |
| Player's pace in a Test, runs per wicket: good off stump | 52.4 | 27.4 |
| good fourth stump | 73.6 | 39.2 |
| full | 29.9 | 44.4 |
| yorker attempts | 34.5 | 46.7 |
| Player's spin in a Test, runs per wicket: good length | 57.9 | 52.4 |
| full | 31.3 | 107.3 |
| very full | 47.0 | 121.1 |
| A yorker that lands, runs per 100 balls | 7.6 | 15.9 |
| Contract Test batter, balls per wicket | 77.9 | 60.2 |
| Overs with reverse swing: grass, true, dry pitch | none | 0%, 11%, 40% |

The plans are 16 innings each against the top order with 25 ms of release noise; they are samples of 4,300 to 4,800 balls and the wicket counts behind an average are between 12 and 130, so the larger averages are rough.

## Seen in a browser

Headless Chrome 158 at 412 by 839 with a fake clock, driven through saved matches: saves made by the revision 39 engine resumed in a Test batting, a Test bowling and a Twenty20 bowling; a boundary through to the next ball; four byes with the follow camera; a return throw to a chosen end; the bowled, lbw, run-out, edge and slip-catch films; an early, a late and a beaten stroke; a delivery bowled by hand with the computer's stroke; the pause screen, forecast, pitch report, recorder across one ball and settings; all five grounds. No page error was raised in any of them.

## Not verified

- No phone or tablet. Touch, sound, Safari and an installed copy were not tested.
- The hosted game at the address in `RELEASE.json` was not updated and still serves revision 39.
- The bundled Three.js build builds (`npm run build:bundle`) but was not run. The checkpoint gave it the new grounds; the rest of the revision 40 presentation is not in it.
- The film of a catch in the outfield and the umpire's-call variants of a review were not looked at after their framing changed; `check-film-r40.cjs` covers their timing, not their look.
- Rain was exercised in computer matches and in the checks, not played through by hand, and a Twenty20 reduced by rain was not seen on screen.
- At least two edits ChatGPT made after 15:44 are missing from its checkpoint and from this revision.
