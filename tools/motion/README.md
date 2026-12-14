# Motion tools

The running stride in `src/core.js` (`Gait.run`) comes from one motion-capture recording. These tools rebuild it. None of them is
needed to build or check the game; they need Python 3 with numpy, and Pillow for the pictures.

## Source

Carnegie Mellon University Graphics Lab Motion Capture Database, mocap.cs.cmu.edu, subject 16, trial 45 ("run/jog" in its index), in Bruce Hahne's
BVH conversion of 2010 (file `16_45.bvh`, 120 frames a second, first frame an added T pose). The database is free for research and
commercial use. Its authors ask for this acknowledgement, which the game carries in Settings: "The data used in this project was
obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217." The recording is not kept in this
repository; the numbers derived from it are.

## Rebuilding the stride

    python3 tools/motion/survey.py 16_45.bvh                    # speed, stride and cadence of a recording
    python3 tools/motion/extract.py 16_45.bvh run.json 24       # one closed, symmetric cycle in the rig's frame
    python3 tools/motion/emit.py run.json run.js.txt            # the constant pasted into Gait.run
    python3 tools/motion/sticks.py run.json run.png             # the cycle as stick figures

`extract.py` takes the cycle between two successive moments at which the left foot passes the right, removes the runner's travel,
closes the small gap between the last frame and the first, averages the cycle with its own mirror image half a cycle later, and
scales the skeleton so that thigh and shin together measure the rig's 0.88 m. `emit.py` writes millimetres, with the lowest ankle
at the rig's resting 0.055 m, and refuses a cycle that is not symmetric.

## Looking at the result

    node tools/build.mjs
    node tools/motion/rigsheet.cjs rig.json && python3 tools/motion/rigsheet.py rig.json rig.png

draws a running fielder and a running batter from the side and from the front, as revision 40 drew them and with the captured
stride. `check-r41.cjs` holds what must stay true of the stride.

## The bowler's action

`Bowl` in `src/core.js` is shaped on one film: Pexels video 15806484, an adult left-arm bowler in a net, filmed from behind in portrait
at 30 frames a second and slowed about four times, so a frame is 1/120 s of his action. Pexels's licence allows its videos to be used
free of charge without attribution; Settings credits the film as a courtesy. The film is not kept in this repository. The measurements
taken from it are, in `bowl-film.json`.

What the film gives is the order and timing of events and the shape of the action as seen from behind. What it cannot give, from
behind, is how far each joint is ahead of or behind the body. Revision 42 set that by hand in the tracks of `Bowl`; revision 44
measured the stride and the hips' path from a second film, taken from the side (below).

    python3 tools/motion/filmtrack.py clip.mp4 track.json 4.5 13.5 .08 .33 .92 .76     # pose landmarks, frame by frame
    python3 tools/motion/filmfrontal.py track.json 7.6 9.9 9.02 arms.json              # from the landing: arms, shoulders, ankles
    python3 tools/motion/filmfrontal.py track.json 6.9 10.6 9.02 all.json              # from earlier: the trunk's lean throughout
    python3 tools/motion/filmtable.py arms.json all.json 4 22.5 tools/motion/bowl-film.json

`filmtrack.py` needs Python 3.11 with `mediapipe==0.10.21` and OpenCV; the other two need nothing beyond Python. The numbers after the
track are the stretch of film in seconds and the crop that holds the bowler; 9.02 s is the frame in which the ball leaves the hand; 4 is
how many times the film is slowed, read from the rhythm of his steps; 22.5 is the angle between the camera's line and the pitch's, read
from where the net's posts vanish. The estimator sometimes takes a back for a front and swaps left and right: `filmfrontal.py` keeps
each limb on its own side by continuity, which is why the arms are measured from the landing, where the sides are certain.

    node tools/build.mjs
    node tools/motion/bowlfit.cjs                                                      # the rig beside the film, as its camera saw him
    node tools/motion/bowlsheet.cjs bowl.json && python3 tools/motion/bowlsheet.py bowl.json bowl.png   # the action from behind and from the side

`check-r42.cjs` holds the rig to the film: the mean differences in lean, shoulder tilt and wrist position, the moment the arm is level
and the order in which the feet land.

## The striker

For balls of scoring version 43, `BatterRig` in `src/core.js` is shaped on two films of batters: Pexels video 15172075, a batter in a
net seen from the off side with the camera moving from point round towards cover, and Pexels video 16592759, a batter in a net seen
from behind. A third, 15061640, was looked at and not measured. None is kept in this repository; `bat-film.json` holds what was
measured, with the second bowling film's timing and the reason the bowler was left alone.

    python3 tools/motion/filmtrack.py side.mp4 side.json                       # the whole frame, the whole clip
    python3 tools/motion/batmeasure.py side.json 0.4 5.8 0.3 rows.json         # the rows kept in bat-film.json
    python3 tools/motion/filmtrack.py behind.mp4 behind.json
    python3 tools/motion/batmeasure.py behind.json 0.3 6.0 0.3 rows.json

What the films give is posture: from the side, the height of the hips, the spread of the feet, both knee bends and the trunk's angle
in the stance, through the stride, at contact (5.2 s) and in the follow-through; from behind, how far the head is over towards the off
side in the stance and the lean of the lunge. No timing was taken from them: the stroke keeps the clock it had. From behind the
estimator takes a back for a front and places the shoulders badly, so little was read from that film. The knee bends and the trunk's
angle come from the estimator's three-dimensional joints, which are its least certain output, and are quoted to the degree only
because the rig has to be set to something.

What they do not give is the stance the rig uses at rest. Both batters stand tall with the bat held up; the rig's striker waits bent
over a grounded bat, because he taps it, and stands up into the films' posture as the bowler reaches the crease.

    node tools/build.mjs
    node tools/motion/batsheet.cjs drive.json 43 && python3 tools/motion/batsheet.py drive.png drive.json    # a stroke from behind and from the off side
    node tools/motion/batbody.cjs                                              # what the new figure changes for a ball that beats the bat

`batsheet.cjs` takes a version, a mode (`ground`, `loft`, `defend`), an angle and a length, so the old figure (version 41) and other
strokes can be drawn beside the new. `check-r43.cjs` holds the figure to the film at contact and holds everything of version 41 and
earlier to what revision 42 drew.

    python3 tools/motion/filmtrack.py bowler.mp4 run.json 1.7 3.95 .3 .3 1 .95   # the second bowling film: the run-up
    python3 tools/motion/cadence.py run.json                                     # his foot strikes: 3.9 steps a second against the game's 3.25

## The bowler's stride, from the side

The length of the delivery stride, the path of the hips over it and the front leg at landing come from one film taken from the side:
iStock video 848620040, an adult right-arm bowler on a club ground, 768 by 432 at 24 frames a second and slowed about five times,
filmed from his left and about 34 degrees in front of square by a camera on a tripod that pans with him. What was measured is the
watermarked preview iStock shows before a clip is bought, on the owner's instruction of 11 December 2026 to use it for the mechanics
and not to show it. Nothing of the clip is in the game or in this repository; whether iStock's terms allow a preview to be used so
is the owner's question, and `PROJECT_NOTES.md` says so under revision 44. `bowl-side-film.json` holds the joints measured from it.

    python3 tools/motion/filmtrack.py clip.mp4 track.json 3.0 8.58                 # the first shot, the whole frame
    python3 tools/motion/filmpan.py clip.mp4 3.0 8.58 pan.json 60                  # where the stumps are in every frame
    python3 tools/motion/filmside.py track.json pan.json tools/motion/bowl-side-film.json 174 422 5.208 6.146 7.208 7.917 5 34 0.915 right "<source>"

`filmpan.py` needs OpenCV and numpy. The camera pans, so it finds the stumps by their colour where they stand clear, measures the pan
by following corners in the far trees from each frame to the next, and puts the two together to place the stumps while the bowler
stands in front of them. The numbers after the pan in `filmside.py`'s line were read from the film and are its to reproduce:

- 174 pixels to the metre and the ground at row 422 of frame 60, from an enlarged frame: the stumps stand 125.5 px tall with their
  bails, 0.724 m. `filmpan.py` prints the height of the colour it found, which is less, because the colour stops at the makers' marks
  and runs into a dry pitch.
- 5.208, 6.146, 7.208 and 7.917 s: the front foot's toe leaves the ground, the back foot lands, the front heel lands, the ball leaves
  the hand. Read from the feet's heights frame by frame and from enlarged frames round the release.
- 5: how many times the film is slowed. `filmside.py` prints what his fall makes it while he is off the ground: 5.2 by his hips, 5.8 by
  his chest, 4.8 by a rough centre of mass. A camera at 120 frames a second played at 24 gives 5.
- 34: degrees in front of square, from how far apart the outer stumps are seen (19 px where they would be 33 px seen along the pitch).
- 0.915: his thigh and shin together, in metres at the film's scale, from the longest each is seen.

Everything in the file is in the plane of the picture: along, towards the batter, and up, about the place his front ankle stays once
planted. The camera is not square, so "along" is distance along the pitch times 0.83 plus 0.56 of anything across it, and one camera
cannot tell the two apart. The rig is therefore compared with the film through the film's own camera, not the other way about:

    node tools/build.mjs
    node tools/motion/bowlside.cjs                                                     # the rig through that camera, beside the film
    node tools/motion/bowlside.cjs tools/motion/bowl-side-film.json both.json && python3 tools/motion/bowlsidesheet.py both.json both.png

`bowlside.cjs` scales the film by the rig's leg over the bowler's and lays the film's own moments on the rig's. The stride comes out
at 1.33 to 1.50 m for this rig according to how his feet lie across the pitch, which the film cannot show; `Bowl` has 1.35 m. What
the film shows and the rig does not follow (a lower release with the front knee bent and the arm past upright, a longer leap, the
front foot carried low, the arm wound in a long circle) is listed in `PROJECT_NOTES.md`. `check-r44.cjs` holds the stride, the hips'
path and the front leg, compares the fit through the film's camera with revision 43's, and holds the release to what it was.

## The wicketkeeper

`Keeper` in `src/core.js` is shaped on Pexels video 15061640, an adult wicketkeeper in a net filmed from behind at 60 frames a second;
the film is not kept here and `keeper-film.json` holds what was measured.

    python3 tools/motion/filmtrack.py keeper.mp4 keeper.json 5.05 6.95 .3 .4 1 1
    python3 tools/motion/keepmeasure.py keeper.json 5.4 6.9 0.05 rows.json           # the rows kept in keeper-film.json, from 5.45 s on

The unit is his shoulder width in the picture, which holds while his back is square to the camera. In his crouch his feet are 2.6
shoulder widths apart, his hips 1.7 above the ankle and his shoulders 2.55; standing straight they are 2.8 and 4.45. The rig's down
posture is set from those ratios. His gloves rest on his knees in the crouch and are hidden from behind for much of the time; the
rig holds its gloves together in front, and no glove height was taken from the film. The camera is still moving until about 5.4 s.

    node tools/build.mjs
    node tools/motion/keepsheet.cjs keep.json && python3 tools/motion/rigsheet.py keep.json keep.png    # the keeper before and after: easy, set, down, and three takes

`check-r44.cjs` holds the down posture to the film's ratios and holds the keeper without `keeping`, and everyone else, to revision 43.
