# Progress

## Phase 1: playable vertical slice, complete

- Supplied woman, man, tree and lantern load unmodified. Slim web copies in `game/assets` keep identical geometry and clips.
- Third-person movement with idle, walk and run blending. The walk and run cycles are generated in `game/gait.js` from each character's leg length, so planted feet stay planted. The supplied models and clips are unchanged.
- Following camera with swipe, pinch, wall collision and framed shots for scenes.
- Village square: five houses, lamp posts, string lights, fire pit, bench, snowman, chapel, boundary wall, forest and mountains.
- Dusk sky, moonlight shadows, snowfall, chimney smoke, flickering lanterns, footprints, fog. Bloom on high quality.
- Companion: waves, talks, hugs, walks with the player or waits.
- Eight hidden presents with notes you can reopen, a finale, warming hands at the fire, sitting on the bench.
- Touch joystick, swipe, contextual buttons, keyboard and mouse.
- Synthesised wind, fire, footsteps and an improvised music box.
- Three graphics levels, automatic resolution scaling, character and tree LOD switching.
- Progress saved in the browser.

## Phase 2: two players, live on Cloudflare

- Private room by invite link: he hosts as the man, she joins as the woman. One seat each.
- Live movement, waves, laughs, hearts, sitting side by side, and a hug both screens play together.
- Shared present hunt. Only one player can open each present, and the room remembers what was found.
- Full night by default, lit only by lanterns, windows, string lights, tree and fire, with stars and an occasional shooting star. Settings can switch back to dusk.
- Clean screen: only a chat and a settings icon. Action buttons appear nearby, the joystick while touched.
- Settings and chat are full pages in a snowy cherry blossom style, closed by the phone's back gesture. Lettering is Yuji Boku and Klee One (`game/ui/OFL.txt`). `tools/branch.mjs` draws the branches.
- Chat with stickers of the two characters, one-tap emoji and text, shown at the top of the partner's screen. Heart, laugh and wave also animate the character.
- One YouTube song for both. Village sounds fall silent on both sides while it plays and have their own switch. It has shared play, pause and stop. Late arrivals join mid-song.
- Reconnects by itself. A silent or sleeping phone counts as away after ten seconds.
- Runs on a Cloudflare Worker and Durable Object, inside the free plan. Solo play still works.

## Checked

- Two separate browsers against the local relay: joining, movement, hug, both asking for a hug at once, both opening one present at once, leaving, returning, dropped connection and full hunt.
- The relay refuses other sites, malformed rooms and junk messages.

- `npm test` passes on the original models.
- Automated runs in Chrome: every interaction, touch input at 390 x 844, saving and reloading, and running into walls, props and the tree from 24 directions.
- Frame time at 1280 x 720 on Intel Iris Xe: about 11 ms on medium, 21 ms on high. First-view draw calls: 58 low, 75 medium, 96 high.

## Known issues

- The YouTube player sits on the settings page and keeps playing when that closes. YouTube's terms ask for a visible player.
- Some phones block sound until the player is tapped once. Settings opens by itself when that is detected.
- Songs need videos that allow embedding. Ads can put the players out of step until the next sync.
- Two-player play is untested over the real internet or mobile data.
- The companion's spoken lines appear only in solo play.
- A finished hunt cannot be restarted. A new room starts a new one.
- Not yet tested on a real phone or tablet, or in Safari.
- Houses, presents and props are code-built stand-ins. See `ASSET_REQUESTS.md`.
- House doors do not open and there are no interiors.
- Lamp posts can briefly pass in front of the normal camera.
- Changing the graphics level reloads the page. Position and progress are kept.
- Automatic quality lowers resolution, but does not change level by itself.

## Next

1. Test on the actual phone and tablet, then tune the medium level.
2. Replace `game/story.js` text with personal words.
3. Swap in Codex's presents and buildings.
4. Villagers with activities, then treats to collect together.
