# Missing assets

The released game has 30 sounds and 5 pieces of music. The music is in this repo (CC BY 4.0). The 30 sounds aren't, because they are cut from the **Sonniss GDC Game Audio Bundles**, whose licence lets anyone use the sounds in a game but not pass them on as sound files. This file lists each one so you can get it and put it back.

Everything else the game has is here: the code, the houses, the players, the paintings and the music.

## What happens without them

The game builds and plays. The build writes `public/sound/have.json`, the list of the sounds that are there, and the game only asks for those, so nothing fails to load. With none of the 30:

- A match is nearly silent: no kicks, bounces, posts, net, footsteps, tackles, falls, whistle, cheer, or the street around the court. The one sound left is the swish of the net, which the game makes itself.
- The menus make no sound when you move through them (they use six of the same recordings).
- The music plays as it should, at the title and, if it's turned on, in a match.

## Where to get them

- **Source:** the Sonniss GDC Game Audio Bundles, free from Sonniss, one bundle per year: https://sonniss.com/gameaudiogdc/ (this game uses the 2016, 2017, 2018 and 2019 bundles). Each bundle is a set of libraries, one folder per library, named `<Publisher> - <Library>`.
- **Licence:** https://sonniss.com/gdc-bundle-license/. Royalty-free, for commercial and non-commercial projects, no credit required (the game credits the libraries in `CREDITS.md` anyway). You may use the sounds inside your game; you may not share, sell or give away the sound files themselves, on their own or in a collection. So keep them out of git, out of Patch's asset library and away from AI services, and a released game that ships them keeps a proprietary art licence, as this game's release does.

## How to put them back

1. Download the bundles for the years below and unzip them into one folder, laid out `<year>/<library folder>/<file>`, for example `sonniss/2016/Stuart Duffield - Soccer SFX/Ball_Net_01.wav`. A folder named `sonniss/` at the top of this repo is where the script looks, and `.gitignore` keeps it out of git. Some library folders have a double space after the dash, as in the bundle; the script finds each library by the start of its name and each file by part of its name, so a small difference is fine.
2. Install [ffmpeg](https://ffmpeg.org) (with ffprobe and libvorbis).
3. Run `node tools/sounds.mjs`, or `SONNISS_DIR=<that folder> node tools/sounds.mjs` if the bundles are somewhere else. It cuts each sound out of its recording, fades its ends, levels it, and writes `public/sound/<name>.ogg`, and `public/sound/sounds.json` with how long each is. `node tools/sounds.mjs --list` only says which recording each sound comes from. It stops at the first recording it can't find, saying which.
4. `npm run build`. The build lists what's in `public/sound/` and the game plays it.

The rebuilt files won't be byte-identical to the released game's, since encoders differ, but they are the same cuts at the same loudness. `.gitignore` already keeps every `.ogg` in `public/sound/` out of git except the music.

## The files

Each row is one sound. The times are the part of the recording that's used.

| File | What it is | Recording (bundle year, library, file) |
| --- | --- | --- |
| `public/sound/kick.ogg` | The ball being struck | 2016, Stuart Duffield - Soccer SFX, `Ball_Pass_03.wav` (all of it) |
| `public/sound/thump.ogg` | A heavy strike | 2016, Stuart Duffield - Soccer SFX, `Keeper_Punch_01.wav` (all of it) |
| `public/sound/board.ogg` | The ball on the wall | 2016, Stuart Duffield - Soccer SFX, `Ball_Ad_Board_Metal.wav` (all of it) |
| `public/sound/net.ogg` | The ball in the net | 2016, Stuart Duffield - Soccer SFX, `Ball_Net_01.wav` (all of it) |
| `public/sound/post1.ogg` | The ball on a post or the cage | 2017, Sound Ex Machina - BASKETBALL GAME ULTRA, `Basketball street game - Basketball hits backboard hoop multiple times and catching it with two hands, outdoors 01.wav` (0 to 0.58 s) |
| `public/sound/post2.ogg` | The same, another hit | the same recording (2.2 to 2.77 s) |
| `public/sound/post3.ogg` | The same, another hit | the same recording (4.11 to 4.69 s) |
| `public/sound/bounce1.ogg` | The ball bouncing on concrete | 2017, Sound Ex Machina - BASKETBALL GAME ULTRA, `Basketball street game - Multiple middle paced dribbles on cement, shoe scraps 08.wav` (0.725 to 0.925 s) |
| `public/sound/bounce2.ogg` | The same, another bounce | the same recording (1.385 to 1.585 s) |
| `public/sound/bounce3.ogg` | The same, another bounce | the same recording (1.905 to 2.105 s) |
| `public/sound/bounce4.ogg` | The same, another bounce | the same recording (5.645 to 5.815 s) |
| `public/sound/scrape.ogg` | A shoe scraping on concrete | the same recording (6.33 to 6.77 s) |
| `public/sound/whoosh1.ogg` | A whoosh, cloth | 2016, SoundBits - Just Whoosh 3 - Whoosh Essentials, `Whoosh_Cloth_Leather_Fight_174.wav` (all of it) |
| `public/sound/whoosh2.ogg` | A whoosh, sharper | 2016, SoundBits - Just Whoosh 3 - Whoosh Essentials, `Whoosh_Rod_Pole_022.wav` (all of it) |
| `public/sound/fall1.ogg` | A body hitting the ground | 2019, Red Libraries - Bodyfall, `RL_bodyfall_Concrete_Generic_Feet_Mid_Mono_Med_Impact_02.wav` (all of it) |
| `public/sound/fall2.ogg` | The same, harder | 2019, Red Libraries - Bodyfall, `RL_bodyfall_Dirt_M4_Close_Stereo_Hard_Impact_10.wav` (all of it) |
| `public/sound/hit1.ogg` | A tackle landing | 2017, Gamemaster Audio - Punch Sound Pack, `punch_general_body_impact_03.wav` (all of it) |
| `public/sound/hit2.ogg` | A knock | 2017, Gamemaster Audio - Punch Sound Pack, `punch_blocked_02.wav` (all of it) |
| `public/sound/whistle1.ogg` | A samba whistle, one note | 2018, The Chris Alan - Musical Oddities - Bells, Whistles, Horns, Percussion and More, `WHISTLE SAMABA SINGLE LONG NOTES VARIOUS STRENGTHS LENGTHS 02.wav` (2.8 to 4.16 s) |
| `public/sound/whistle2.ogg` | The same, a longer note | the same recording (11.24 to 13.34 s) |
| `public/sound/whistle3.ogg` | The same, another note | the same recording (0 to 1.7 s) |
| `public/sound/ooh1.ogg` | Children reacting to a hard fall | 2018, DsoundE - Babies & Kids - The Ultimate Collection, `Group kids uhh ahh.wav` (11.6 to 14.4 s) |
| `public/sound/ooh2.ogg` | The same, another reaction | the same recording (0.45 to 3.25 s) |
| `public/sound/cheer.ogg` | A small crowd cheering a goal | 2016, Game Audio Factory - GAFSFX03 - Small Crowds Outdoors, `GAF SFX03 - Audience Reactions - Small Crowd Men, Cheer Applause, Long, Decrescendo, Crescendo, EN - ORTF.wav` (0.2 to 6.7 s) |
| `public/sound/drums.ogg` | Drums and clapping after a goal | 2017, Sound Ex Machina - BASKETBALL GAME ULTRA, `International basketball game - drum beat, excited crowd clapping in unison 03.wav` (0.3 to 7.8 s) |
| `public/sound/step1.ogg` | A footstep | 2016, Levan Nadashvili - Civilian Footsteps, `FS Ground Civilian Walk N03.wav` (0 to 0.5 s) |
| `public/sound/step2.ogg` | Another footstep | 2016, Levan Nadashvili - Civilian Footsteps, `FS Ground Civilian Walk N05.wav` (0 to 0.5 s) |
| `public/sound/slide.ogg` | A slide along the ground | 2019, Studio 23 - Ultimate Footstep Collection, `S23_SFX_Footsteps_Extras_Doormat_Scrapes_01.wav` (0.05 to 0.8 s) |
| `public/sound/amb-street.ogg` | The street around the court, a loop | 2016, Monte Sound - Atmospheres of Rio de Janeiro, `010_AMB_External_Rio_Subburb_Birds_Dogs_MonkeysT.wav` (20 to 83 s, its end faded under its beginning) |
| `public/sound/amb-play.ogg` | People playing nearby, a loop | 2018, GainWalkers - Spanish Crowd Ambiences, `SPANISH CROWD_Beach_20-25 People_Playing Football.wav` (1 to 62 s, its end faded under its beginning) |
