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
behind, is how far each joint is ahead of or behind the body: that is set by hand in the tracks of `Bowl`.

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
