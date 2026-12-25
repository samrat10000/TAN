# Asset requests for Codex

Everything below currently has a working stand-in built in code (`game/village.js`, `game/presents.js`). Each delivery replaces one stand-in. The list is in priority order.

## Rules for every asset

- `.glb`, metres, Y up, facing +Z, transforms applied, base-centred origin. Match the existing cast and tree in style.
- Three levels: 100%, about 40%, about 12%, named `<id>_LOD0.glb`, `<id>_LOD1.glb`, `<id>_LOD2.glb` in `models/`.
- Embedded base colour, normal and packed occlusion/roughness/metalness maps. Use the image names `albedo`, `normal`, `orm`, `emission`, because `tools/pack.mjs` relies on them.
- Use identical textures and material names in all three levels, so the game can share them.
- Maximum two materials per prop. No directional light or shadow baked into base colour.
- Add a hidden `<id>_COL` box or low hull to anything the player can bump into.
- All designs original. No brands or existing characters.

## 1. Presents (3 designs)

| | |
| --- | --- |
| Ids | `present_red`, `present_cream`, `present_navy` |
| Size | 0.34 x 0.24, 0.30 x 0.30 and 0.40 x 0.20 m (width x height), square footprint |
| Budget | 3,000 triangles at LOD0, 1024 px maps |
| Nodes | `Base` and `Lid` as separate nodes. `Lid` pivot at the centre of its underside |
| Notes | Folded paper edges, tape, fabric ribbon, gift tag. The inside must be modelled, because the lid lifts off in close-up |

## 2. Five buildings

Front doors face +Z. Origin at ground level, centre of the front wall.

| Id | Width x depth x ridge height | Door centre X |
| --- | --- | --- |
| `house_bakery` | 6.8 x 5.8 x 7.7 m | -1.50 |
| `house_toymaker` | 5.8 x 5.4 x 7.2 m | -1.28 |
| `house_clockmaker` | 5.6 x 5.4 x 7.4 m | -1.23 |
| `house_cottage` | 5.6 x 5.6 x 7.0 m | -1.23 |
| `house_cocoa` | 5.7 x 5.4 x 7.1 m | -1.25 |

- 20,000 triangles at LOD0. One shared 2048 px trim sheet for all five.
- Nodes: `Shell`, `Roof`, `Door` (hinged pivot), `Glass`, and `Interior` for bakery and cottage. Window glow in the emission map.
- Empty nodes `Lantern_Anchor`, `Chimney_Anchor` and `Sign_Anchor` where the game attaches light, smoke and signs.
- Doorway at least 1.1 x 2.1 m clear.

## 3. Six villagers

- Ids: `villager_baker`, `villager_toymaker`, `villager_accordion`, `villager_chestnut`, `villager_dancer_a`, `villager_dancer_b`. All adults, with varied ages and builds.
- Same 51-joint skeleton, face morph names and block style as the current pair. 15,000 triangles at LOD0, 1024 px maps.
- Looping clips: `Idle`, `Walk` and one activity (`Knead`, `Carve`, `PlayAccordion`, `Roast`, `Dance`). One-shot clips: `Wave`, `Laugh`.
- Both dancers need matching `Dance` clips that start together, with partner spacing stated in metres.

## 4. Square props

| Id | Size | LOD0 triangles | Notes |
| --- | --- | --- | --- |
| `prop_bench` | 1.7 m wide, seat 0.36 m high | 3,000 | Seat height must stay, to match `Sit` |
| `prop_firepit` | 1.3 m wide | 4,000 | Stones and logs only. The game draws the flame |
| `prop_lamp_post` | 3.3 m tall | 3,000 | Bracket for the wall lantern at 1.95 m, garland included |
| `prop_snowman` | 2.1 m tall | 4,000 | |
| `prop_fountain` | 2.4 m wide | 5,000 | Frozen, with icicles |
| `prop_barrel`, `prop_crate`, `prop_logpile` | 0.85, 0.5, 1.0 m tall | 1,500 each | |

## 5. Treats (8)

Gingerbread, iced biscuit, cinnamon roll, candy cane, fudge, sugared almonds, plum cake, cocoa with marshmallow. Each 0.12 to 0.2 m, 3,000 triangles, all sharing one 1024 px atlas. Ids: `treat_<name>`.

## 6. Animation additions for the current pair

- `StandUp`, 1 second, starting from the final pose of `Sit`. The game blends for now.
- `WalkHoldingHands`, looping, a matched pair. State the partner spacing in metres.

## 7. Dog and cat

`animal_dog` (0.5 m at the shoulder) and `animal_cat` (0.28 m). 8,000 triangles. Clips: `Idle`, `Walk`, `Sit`, `BePetted`. The dog also needs `Run`.
