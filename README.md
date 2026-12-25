# Snowfall | Christmas village assets

![Winter cast](previews/Portraits.jpg)

[Full views](previews/Views.jpg) · [Levels](previews/Levels.jpg) · [Sampled actions](previews/Actions.jpg) · [Integration and backlog](CLAUDE.md)

## Play the game

![The village square](previews/game/square.jpg)

Needs Node 24. There is no build step.

~~~sh
npm start        # open http://localhost:5180
npm run phone    # also lets devices on the same Wi-Fi connect, and prints the address
~~~

### Two players

~~~sh
npm run together      # game plus live rooms on this computer: http://localhost:5181
npx wrangler@4 login  # once, with a free Cloudflare account
npm run deploy        # puts the game online and prints its address
~~~

The first player taps **Play together** and is the man. The invite link he shares seats her as the woman. Each link belongs to one private room, and found presents are remembered there. Anyone holding the link can join, so share it only with her.

`server/worker.js` is the relay, `game/net.js` is the connection. Everything in `game/` is publicly readable once deployed, including the notes in `game/story.js`.

- All in-game words are in `game/story.js`.
- `npm run pack` rebuilds `game/assets` and `vendor` after a model changes (run `npm ci` first). `python tools/textures.py` rebuilds the village surfaces.
- [Progress](PROGRESS.md) and [asset requests](ASSET_REQUESTS.md)

## Inventory

| Asset | Height | Triangles at LOD0 / LOD1 / LOD2 | Materials | Maps | Clips |
| --- | --- | --- | --- | --- | --- |
| Woman in red wool | 1.63 m | 33,520 / 13,306 / 4,051 | 4 | 2048 | 11 |
| Clean-shaven man with raised hood | 1.76 m | 33,037 / 13,241 / 4,050 | 4 | 2048 | 11 |
| [Square fir](previews/square_fir_LOD0_dusk_front.png) | 6.129 m | 23,216 / 9,348 / 2,807 | 1 | 1024 | 0 |
| [Wall lantern](previews/Lantern-preview.png) | 0.60 m | 1,500 / 598 / 180 | 2 | 1024 | 0 |

All maps are square and embedded in the GLBs. Base color, tangent normals and packed occlusion, roughness and metalness are included. The tree and lantern also use emission. The tree totals include 12 collision triangles.

All delivered meshes and textures are original. The creator's Vail project provided style references. These block characters use original geometry and rigs. No MakeHuman data is in this release. No external art or audio is required.

## Quick check

Use Node 24 with npm. Run these commands from the repository root.

~~~sh
npm ci
npm test
~~~

The test validates every GLB, decodes its textures, loads it in Three.js, checks scale and rig consistency, and samples each clip. It runs without a GPU. Blender renders show selected frames. Test playback and performance separately on the intended devices.

## Rebuilding

The ready-to-load GLBs live in models. Only copy the GLBs needed by the game. To regenerate them, use Python 3.12 from models/source. Rebuilding overwrites corresponding outputs.

~~~sh
python -m pip install -r requirements.txt
python texture.py
python texture.py man
python compact.py
python export.py
python export.py man
python fir.py
python lantern_maps.py
python lantern.py
~~~

The optional Blender 4.5 preview scripts use Cycles with OptiX. For example, run blender -b -P final.py -- 0 man and blender -b -P pose.py -- man from models/source. Repeat with woman and the other levels. Run python tools/gallery.py from the root after generating the individual frames. The contact sheets use Segoe UI on Windows.
