# ShotCam

Camera shot tracker that runs in your phone's browser. No account, no API keys, no cost. Works offline after the first load.

**Tracks:** makes, misses, FG%, current streak, best streak, cold streak, shot spot and distance, zone (paint, mid, corner 3s, wing 3s, top 3), shot chart, history, CSV export.

## How it works
- **Ball:** colour + motion tracking at up to 60 fps (learns your ball's colour in the current light when you tap it). Long-static orange things like an orange rim or a cone are ignored automatically.
- **Make/miss:** you tap the two edges of the rim once. A make is the ball dropping down through the rim and continuing below it. A miss is anything else (off the rim, airball, timeout).
- **Shot spot:** you tap the 4 lane corners once. Your feet are found by an on-device AI person detector (COCO-SSD, bundled in `vendor/`), or, as a fallback, the bottom of your last dribble. That point is mapped onto the court. **Lock spot** sets it by hand for spot shooting or courts without lines.
- **Fixes:** every call shows a banner with **Flip** and **Delete**; **+ Make / + Miss** add shots by hand.

## Publish it (GitHub Pages, free)
1. GitHub → this repo → **Settings → Pages**.
2. **Source:** Deploy from a branch. **Branch:** `claude/all-in-one-app`, folder `/ (root)`. Save.
3. After about a minute, open **https://isaacbsmith9-create.github.io/jarvis-demo/shotcam/** on your phone.
4. iPhone: Share → **Add to Home Screen**. Android: menu → **Install app**.

The repo is public, so the app's link is public; your shots stay on your phone.

## Files
`index.html` screens · `style.css` · `tracker.js` detection logic (pure, unit-testable) · `app.js` camera, setup, live loop, storage · `sw.js` offline cache · `vendor/` TensorFlow.js, COCO-SSD and its model weights.
