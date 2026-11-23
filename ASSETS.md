# Assets

Every file in this repo that isn't code, where it came from and its licence. Credits shown to players are in `CREDITS.md` (the build copies it into the game) and on the Credits page of the game's menu. What the released game has that this repo doesn't is in [MISSING_ASSETS.md](MISSING_ASSETS.md).

## Music: Kevin MacLeod, CC BY 4.0

From Patch's asset library. Converted from MP3 to Ogg Vorbis, with the credit added to the file's comments. Credit required: keep the lines in `CREDITS.md`.

| File | Piece | Source |
| --- | --- | --- |
| `public/sound/music-casa_bossa_nova.ogg` | "Casa Bossa Nova" (the title) | https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600012 |
| `public/sound/music-bossabossa.ogg` | "BossaBossa" (the title, the other choice) | https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600055 |
| `public/sound/music-beachfront_celebration.ogg` | "Beachfront Celebration" (a match) | https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1200022 |
| `public/sound/music-samba_isobel.ogg` | "Samba Isobel" (a match) | https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1700071 |
| `public/sound/music-blobby_samba.ogg` | "Blobby Samba" (a match) | https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1200058 |

The licence's text is `public/LICENSES/CC-BY-4.0.txt`.

## The place: generated for this game, CC0 1.0

Each piece was drawn alone from the game's concept picture by an image model (Nano Banana 2.1), turned into a model by an image-to-3D model (Meshy 7.1), then sized and packed by us (WebP textures, meshopt). Every piece comes twice: in full (about 22,000 to 27,000 triangles), and light (`-far`, about 1,200 to 2,500) for what stands further off and for the lower graphics levels.

| Files | What |
| --- | --- |
| `public/place/stack.glb`, `row.glb`, `house.glb`, `low.glb`, `tall.glb`, `bar.glb`, `twin.glb`, `climb.glb`, `brick.glb`, `shed.glb`, `corner.glb`, `shop.glb`, `long.glb`, `tower.glb`, and each one's `-far.glb` | Fourteen houses |
| `public/place/stairs.glb`, `stairs-far.glb` | A stairway between houses |
| `public/place/tree.glb`, `palms.glb`, `banana.glb`, and each one's `-far.glb` | A tree, palms and a banana plant |

The paintings were generated the same way, as pictures:

| File | What |
| --- | --- |
| `public/place/court.jpg` | The court's painted concrete (its lines are drawn on top in code) |
| `public/place/mural-0.jpg` to `mural-14.jpg` | Fifteen stretches of the low wall, each with hand-painted murals |
| `public/place/backdrop.jpg` | The far sky, mountains and bay, all the way round |
| `public/place/bay.jpg` | The bay far below, as it is seen from the side |
| `public/place/ground.jpg` | A painted ground, not used at present (the ground is one plain colour) |
| `public/ui/pitch.jpg` | The loading picture: a still of the game's own title (`node tools/still.mjs` takes it again) |

## The players: generated for this game, CC0 1.0

Six players, each drawn alone by the image model, modelled by the image-to-3D model at 16,000 triangles, then stood up, measured and cut by us along planes into a body (head and hair included), two upper arms, two forearms, two thighs and two shins, each cut closed with a dome so a joint stays whole at any bend. Where each joint is, and where the face goes, is in each file's extras. Whatever is white in the texture is recoloured in the game to the side's colour; the faces and shirt numbers are drawn in code.

| File | Who |
| --- | --- |
| `public/players/afro.glb` | A big afro and a headband |
| `public/players/tache.glb` | A moustache |
| `public/players/dreads.glb` | Dreadlocks |
| `public/players/bucket.glb` | A bucket hat |
| `public/players/bolt.glb` | A shaved head with a lightning stripe |
| `public/players/pony.glb` | A ponytail and freckles |

## Other files

| File | What |
| --- | --- |
| `public/RAPIER-LICENSE.txt` | Rapier's Apache-2.0 licence, which its package doesn't carry |
| `public/LICENSES/CC-BY-4.0.txt` | The music's licence |

The build adds `THIRD-PARTY-NOTICES.md` to `dist/` with the notices of the libraries it bundles.
