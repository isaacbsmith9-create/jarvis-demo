# ShotCam tests
Run from this folder (outputs land here; .y4m/.mp4 are git-ignored).
1. `node sim.js` - unit tests of the shot state machine (6 synthetic trajectories, all PASS).
2. `python3 genvid.py && ffmpeg -loglevel error -y -i court.y4m -c:v libx264 -pix_fmt yuv420p court.mp4` - easy video (8 shots: MMxMxMxM).
3. `python3 genvid2.py && ffmpeg -loglevel error -y -i court2.y4m -c:v libx264 -pix_fmt yuv420p court2.mp4` - hard video (12 shots incl. rim in-and-outs, short in front of the rim, bank, dim light, 15 fps drops).
4. `timeout 120 node sc-file.mjs` (easy) / `timeout 170 node sc-hard.mjs` (hard): uploads the video in Analyze-a-video mode with Playwright and prints truth vs got. Current: 8/8 and 12/12.
