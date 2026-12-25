# Three.js handoff

Build the Christmas Eve village around the supplied character pair. The current art direction is the user's Vail cast style with expressive faces, block hands, detailed wool and hair. Keep the man clean-shaven with his green hood up. Keep the woman's cream hat, scarf and long waves. The gift is a mobile and tablet exploration game.

## Start here

Serve models/*.glb at /models/ and import snowfall.mjs in the app. The optional helper expects Three.js with its addons. It was checked against the version in package-lock.json. A minimal setup inside an existing render loop follows.

~~~js
import { loadAsset } from './snowfall.mjs'
const player = await loadAsset('woman', 1)
scene.add(player.root)
player.play('Idle')
// Each frame, call player.update(deltaSeconds).
// On a state change, call player.play('Walk') once.
~~~

- Asset keys are woman, man, square_fir and prop_lantern_wall. Level 0 is close, 1 is medium and 2 is distant. The helper selects one level. It does not schedule distance switching.
- All models use metres, Y up, +Z forward and a base-centred origin. The lantern's rear wall plane is at local Z = -0.218 m. A small warm light at (0, 0.268, 0) can illuminate the wall. Its flame is static.
- The lantern stores three alternative scenes in one file. The other assets use standalone GLBs per level. Each contains its own textures. Avoid retaining all levels on mobile. When swapping, transfer the actor transform and clip phase. Release GPU resources when no longer shared. The helper's detach method only removes the root and stops its mixer.
- Use the tree's hidden square_fir_COL for collision. Its star, lights, garland, grouped ornaments, stand and boughs have separate nodes. Individual baubles are batched. Use instancing or shared geometry for repeated props. Add environment lighting for metallic surfaces.
- Both actors have 51 matching joint names and at most four weight slots per vertex. Their bind heights differ. Play each actor's own clips. Finger chains are present, but the fists have one block silhouette and cannot perform independent finger gestures.
- Loop Idle, ColdIdle, Walk and Run. Play Wave, PickUp, OpenPresent, Laugh, Hug, Sit and WarmHands once. Sit holds its final pose. Return to Idle explicitly when an action ends. Samples are at 30 fps. Drive world movement in game.
- The face mesh carries Blink, Smile, Laugh, Surprise, Sad and OpenMouth. Clips write morph weights. Apply manual overrides after mixer updates.

## Integration checks still needed

Check six-inch screen readability, GPU memory, glass sorting, foot sliding, hair and coat clearance, and continuous playback. Match partner positions for Hug and attach objects for PickUp and OpenPresent. Place seat height to match Sit. These are standalone motion clips. No gameplay code, final lighting or device profiling is included.

## Remaining art batches

1. Square beyond the tree and lantern. Frozen fountain, wet cobbles, steps, low walls, bridge, bandstand, benches, signpost and fire pit.
2. Modular bakery, toymaker, clockmaker, cottage and chapel, with furnished bakery and cottage interiors and hinged doors.
3. Six villagers, their activities, a rigged dog and cat.
4. Market stalls, street tools, carts, food service props, snowman, garlands, wreaths, lights, candles and toy train.
5. Eight treats, eight openable presents and the letter keepsake box.
6. Three landscape firs, two bare trees, bushes, rocks, icicles, drifts and mountains.
