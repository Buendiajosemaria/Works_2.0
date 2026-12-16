# Design notes: joseortega.work (V2)

References: XK Studio (full-bleed media, mono chips), Kühl & Han (case sheets), Dominik Fojcik (real-time 3D as the showpiece). The work carries the colour; the site stays neutral.

## Structure

1. **Showreel**: the site opens on the showreel (YouTube, muted) in a band across the top of the screen, and below it, on black, the name, a "Watch the showreel" button (theatre, with sound) and a scroll invitation listing the segments below. If YouTube cannot play within 3.5 s (blocked, offline, `?noyt`), a 17 s stand-in cut from the Aston Martin and AUDITIVA renders plays instead (`assets/video/reel-fallback.mp4`). The reel has big burnt-in captions around its middle, so nothing is laid over it but the header: the band covers the space the name and the segment list leave (at least 38% of the screen), the reel is cropped to cover it, and its lower edge fades into the black the name sits on. The player shows its own buttons whenever it isn't simply playing, and a playlist loop adds previous/next, so the reel loops by seeking back just before the end (no playlist), and the player is only shown once it has been playing for a moment; the poster sits behind it otherwise. A self-hosted MP4 of the reel would remove YouTube from the page altogether. The reel has its own pause/play button beside its tag (no sound toggle: José will re-edit the reel), and YouTube's picture only shows once it has played for 3 s, since YouTube draws its own button for a few seconds whenever playback starts or changes; a pause the viewer asks for keeps the picture.
2. **Seven project segments**, numbered 01–07 (five stages of 250–400vh of scroll, AUDITIVA, and WINGMAN):
   - 01 **Aston Martin**: the F1 car in burnout smoke on dark asphalt, lit like the film (`data-scene="smoke"`).
   - 02 **Andrea Lounge Chair**: the chair in a dark terracotta studio after the film's backdrop (`data-scene="studio"`).
   - 03 **XO Archviz**: the still life from the studio's short films, two vases on the side table and the chrome jack floating in front, in window light (`data-scene="still"`).
   - 04 **Kara Solar · Wiñajai**, one segment (`data-scene="kara"`, 400vh, six chapters), the film (Vimeo) on the backdrop throughout: the solar canoe bobbing in clear tropical water, then, as the scroll goes on, the day goes dark and the village of Sharamentsa comes up out of it as a point cloud from the drone survey. The points answer the pointer. "Visit Kara Solar ↗" sits beside "Watch the film" in the foot for the whole segment.
   - 05 **AUDITIVA**: no model survives, so the renders carry it (`assets/js/auditiva.js`, below).
   - 06 **Overpressure** (item 11).
   - 07 **WINGMAN** (post-production direction, Quito, 2024; no months shown — José: three months reads badly; its own section since 2026-12-07, it used to be a row in a text index): the strip shows the six brands' logos on dark tiles; opened, the role, a short text and a dark grid of six cards, one per brand, each linking to one video on Instagram with what José did on it (supervised three post-producers; El Cocinero post-produced himself). Six across on wide screens, three, then two on phones. Logos are grey until hover; `assets/img/brands/` holds versions with their dark ink turned light for the dark tiles. `#wingman` (the old case-sheet address) opens it.
   No section stops dead: each slows to a crawl (4% of the scroll) and never halts (see Crawl).
   Each stage holds one framing: the camera does not move. Scrolling turns the model gently (7° across the whole section, about twice the pointer's own sway) while the captions change. No close-ups: the web models do not hold detail up close.
   **Film first, model as a diorama** (José, 2026-12-15: the full-screen 3D models said "3D modeller first" and didn't hold up at that size; 2026-12-16, after a first try with the model in a boxed window: "too much negative space… each 3D model's floor becomes smaller, a microcosm of the scene, rather than an isolated box"; he chose mockup A, "if there is a subtle outline of the 3D scene that scales up slightly on hover"). Each project's film fills its stage, from under the header to the foot (`.stage-film`, the player covering it). The captions sit over its lower left on a dark shade. The real-time model sits over its lower right as a diorama (`.stage-model`, about a third of the content width, labelled "Real-time 3D"): a small version of its own scene with no box and no background, on a disc of its own floor that fades into the film, a fine ring marking the disc's edge (src/diorama.js). Pointing at it scales it up a little (1.06). Clicking the film (or Project page in the foot) opens the project page below it (item 13). "Watch the film" sits on the film's corner and opens the theatre. AUDITIVA follows the same frame: the wipe between its two render passes is its film, the TouchDesigner window sits over its lower right (it keeps a thin frame: it is a screen, not a scene), the round button on the film's top-right corner. Overpressure, which is live, is its own film, with no diorama.
3. **Project sidebar** (José, 2026-12-07: the text index below the stages read as the same list twice, so it went, and its hover previews with it). A list of the eight sections (01–07, 08 AI evaluation) in chips under the name in the header (`.side`, site.js). Wide screens (≥ 1100 px): fixed, in its own column (`--rail`, 236 px; project text starts at `--lead`), shown once the hero's own list has scrolled away and until the AI section has, the section across the line 40% down the screen marked in white; the film chip and the ASCII artefacts keep clear of it. Narrow screens: Work in the header drops it down; picking a project or tapping elsewhere puts it away. Links open the project.
4. **AI evaluation**: one row per role (Company / Role / Period). Hover shows an ASCII motion card with the role's highlights; click opens the full CV entry in the case sheet, with the same card animating in place of a film.
5. **Selected clients**: centred, logos in white, role underneath; each one takes you to the work done for it: SpaceX SI, Meta, Netflix and OpenAI scroll to their row in AI evaluation (SpaceX SI; Meta and OpenAI → Outlier; Netflix → Alignerr) and light it up, Kara Solar goes to its segment. SpaceX Super Intelligence (contractor, AI Tutor for Grok) replaces xAI.
6. **Info**: statement, portrait, bio, tools.
7. **Contact**: form (Formspree). Footer: name, city, LinkedIn, year (the Instagram link went on 2026-12-07: the account isn't kept up).
8. **Theatre**: full-screen dialog with the full film. It grows out of the preview's rectangle (or the button) that opened it, holds the still until the player reports ready, and falls back to a link to the film's page if the player never loads. "Project details" opens the case sheet.
9. **Display layer** (José, 2026-12-04: an overall filter like Dominik Fojcik's CRT, leaning into the ASCII display theme instead; then: the media planes stay as they were, the watery edge surrounds each project). The page uses the whole screen with a faint dot grid (12 px). Each project — the reel, the stages, AUDITIVA — plays full-bleed as before, and:
   - is framed by a vignette of that same grid (`.fx-vig`): black and dots everywhere but a soft window in the middle, whose edge is turbulence-displaced and blurred (`--window-edge`) and drifts slowly (`tide`, 26 s), like water. The window is at most 16:9 (`--window`), so on wide screens the vignette also covers the extra width and nothing reads stretched; a light shade along the top keeps the header clear;
   - small ASCII artefacts flicker up in the vignette now and then (site.js): a few characters from the AI section's ramp and greys scramble in, drift as a noise field for a second or two and dissolve, one at a time, in the upper part of whichever project is on screen;
   - red and blue pull apart down the sides of the window (`.fx-ca`: `backdrop-filter: url(#fx-ca-l / -r)`, SVG filters at the top of the body; Chromium only). The 4 px cell texture that used to run over the media went on 2026-12-07 (José: it filled every picture with noise).
   Text, chips and buttons sit above all of it, untouched. AUDITIVA's captions, foot and disc invert what's under them, so they keep inside the vignette (`--vig-in`).
10. **Projects open and close as you scroll** (José, 2026-12-07: collapsible for phone performance, then: open them automatically as the visitor reaches them and close them again to save memory). Every project section (`data-collapsible`: the four stages, AUDITIVA, Overpressure, WINGMAN) starts as a strip: its still under the display layer, its first chapter's tags and line, "Open ↓" (`.stage-head`). site.js, on scroll:
    - **Open / fold**: as a strip comes up into the lower part of the screen (its top past 85% of the screen's height) it opens in place, its picture fading up (`.is-entering`, 0.5 s); the page below it moves down, nothing above it moves. Scrolling back up, once its top drops back past 90%, it folds into its strip again; everything that changes is below the screen. Projects you have scrolled past stay open (asleep, if far enough away), so nothing above the screen ever changes height and the page never jumps.
    - **Run / sleep**: running is separate from open. A project runs (`stage:open`: stage.js boots its 3D, auditiva.js loads its frames and videos) while it is on or near the screen, and that includes the strip coming up next: its stage is laid out unseen behind the strip (`visibility: hidden`), loads and compiles there, and draws nothing until it opens (`stage:shown` / `stage:hidden`), so it opens ready instead of on a loading screen. Beyond that it is stopped and freed (`stage:close`: loop stopped, listeners removed, film player removed, renderer disposed and its context released, fresh canvas; AUDITIVA drops its frames and videos). Phones and tablets hold two at a time (the one on screen and the next), wider screens three. Only what's on screen starts mid-scroll; the rest starts and stops when the scroll pauses (160 ms), so booting a WebGL context never stutters the scroll. While a stage loads its still stands in (`.stage-poster`), fading out when the 3D is ready.
    - The strip's Open and the ✕ in the foot still work; a project closed with ✕ stays shut until it has left the screen. Links to `#s-…` (hero, sidebar, clients, address bar) open the project and go to it; the strips a jump passes stay shut until the scroll settles.
    Strip stills (`assets/img/strips/`; José: model renders don't do the work justice, take them from the films): two framings each, about 4:1 (`<name>-wide-<w>.webp`, for screens from 720 px; the subject placed with `--pos-wide`) and a 16:10-ish one (`<name>-<w>.webp`, for phones, placed with `--pos`), at several widths, so `srcset`/`sizes` let each browser fetch the width its screen and pixel density need (a 2560 screen gets the 2560 file, a retina laptop the 3200, a phone about 1920).
    - From the films: Aston Martin (`aston-film-*`, the final film at 21 s, 3840 × 2160 picture without the letterbox), Andrea Lounge Chair (`andrea-film-*`, the film's Vimeo poster frame, 1900 × 992: the largest the browser could capture), AUDITIVA (`auditiva-*`, the colour render `AuditivaCloseup02.mp4` at 21.69 s, 2560 × 1440).
    - Still from the stages, until there's footage: XO (its Vimeo poster is the logo card) and Kara Solar (its poster is a black frame), rendered in test mode (`?smoke=hi`, full pixel ratio) at 2×: 1920 × 480 and 1600 × 1000. Overpressure stays the real-time render: its only footage is the original renders, which can't be shown.
    - The 16:10 stage renders (`aston-<w>`, `andrea-<w>`, …) are also each stage's stand-in still while it loads or sleeps.
    On phones the aberration strips are off and the vignette stands still.
11. **06 Overpressure** (added 2026-12-07): a smoke study built from José's own simulation (`src/scenes/overpressure.js`, `assets/models/overpressure.bin.gz`, 3.5 MB: 94k particles, a key every 2 frames, delta-coded; packed by the Overpressure tools outside this repo). Rings of smoke drawn as streaks in one ivory; click or tap to fire one where you point, hold for more pressure (bigger, faster, a harder wave through the others), the cursor stirs, sideways drags turn the view (vertical ones scroll), never seen from straight above; on touch, holding a finger down to charge brings up no selection, menu or tap highlight (`user-select`, `-webkit-touch-callout`, `-webkit-tap-highlight-color`, `contextmenu` prevented), and phones draw at most 32k particles per ring; "Set one off", "Slow motion" and "Clear" in the foot. Keep it this way: one neutral colour, no disc, never from straight above, nothing named but the study itself.
12. **Case sheet**: full-screen dialog. Project, discipline, context; short text; full-width film (or ASCII card); for AI roles the full list of what was done; pipeline and tools (skills for AI roles); next project or role. Each case has its own address (`#xo-archviz`, `#spacex-super-intelligence`). Since the index went, the films' sheets open from the theatre's "Project details" (and their addresses); the AI roles' from their rows.

13. **Project pages** (José, 2026-12-15: "upon click, a more detailed project page below each video, displaying renders of each project and its detailed description"). One per film (`section.project#p-<slug>`, hidden until opened, right after its project): the tags and Back to the film; the hook; a facts strip; the brief beside the process steps; the renders (a wide one, then halves or thirds, `srcset` 960–3200 px); a caption saying where they come from; the numbers; credits; Watch the film, the project's site and Next. Opened by clicking the film, Project page in the foot, a `#<slug>` link or the theatre's Project details; one open at a time; folding a project closes its page. The sidebar marks the project while you read its page. Copy follows the CV and the earlier case sheets; nothing new is claimed.
    - Renders (`assets/img/renders/`): Aston Martin, 5 frames of the final 4K film; AUDITIVA, 7 frames of the 2560 colour and lighting renders and the TouchDesigner capture; Andrea Lounge Chair, Kara Solar and XO, frames captured from their Vimeo films in the browser (1900 px at most for the chair, 1402 for Kara, 558 per panel for XO's vertical film): replace with stills from the masters when José sends them; Overpressure, a real-time render (its original renders stay private).
    - The theatre's Project details now opens the page; the case-sheet dialog stays for the AI roles and the showreel.

Direction for 3D projects: each one gets a representative mesh of the work in its own real-time stage where possible, like the Aston Martin. The stage is driven by the JSON block in the page, so a new project needs a model, one framing, a film backdrop and captions.

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#0a0a0a` | Everything |
| `--fg` | `#ededed` | Text, active chips, buttons |
| `--dim` | `#8c8c8c` | Secondary text, idle index rows (5.9:1 on `--bg`) |
| `--line` | `#232323` | Section rules |
| `--ai` | `#56b4e9` | AI section only: ASCII cards, list markers (Okabe–Ito sky blue, the CV's AI colour) |

Type: **Instrument Sans** (variable, 400–700) for display and text, tight tracking on large sizes. **DM Mono** 400/500 for labels and chips, uppercase, +0.06em. Both self-hosted in `assets/fonts` (OFL).

## The 3D stages

- Source: `src/stage.js` (boots a stage when its project is opened, frees it when closed), `src/rig.js` (renderer, scroll, camera path, chapters, visibility), `src/preview.js` (the film preview), `src/scenes/{aston,chair,xo,kara,lagoon,cloud,overpressure}.js`. Build with `npm install`, then `npm run build`: it writes `assets/js/stage.min.js`, then `scripts/stamp.mjs` stamps every CSS/JS reference in `index.html` with a short content hash (`?v=…`). GitHub Pages caches files for ten minutes, so without the stamp a fresh page can arrive with the previous release's styles and scripts and fall apart. Run `npm run stamp` alone after editing `site.css`, `site.js`, `auditiva.js` or `ascii.js`; commit `index.html` with them.
- Shared JSON keys: `model`, `camera` (`pos`, `look`: the one framing), `turn` (degrees the model turns across the whole scroll, default 7), `lens` (fov wide / medium / narrow screens), `sway` (pointer parallax), `exposure`, `preview`. Narrow screens use a wider lens, pull the camera back and centre the subject.

### Films (site.js; `src/preview.js` and the 3D film backdrop went on 2026-12-15)

- Each `.stage-film` holds a poster still (`.film-poster`, from `assets/img/renders/`), the player once the project runs, a full-size button into the project page (`.film-hit`) and its bar (Watch the film, "Project page ↓" on hover).
- `data-video`: a muted loop we host. Aston Martin: `assets/video/aston-film.mp4`, 13 s of the final 4K film (8–21 s) at 1920 × 1080, 5.7 MB.
- `data-vimeo`: a Vimeo background player (Andrea Lounge Chair, XO, Kara Solar), sized to cover the film. XO's film is a vertical triptych: `data-panel` crops it to its middle shot (`--panel-c`, `--panel-a`).
- A player is made when its project starts running and removed when it stops (with the 3D), and plays only while the project is open and on screen, so a phone holds at most two.
- The film grows no further on hover (it already fills the stage); the round-12 hover-grow is gone.
- Everything is placed from the pin's bottom (`--anchor`: foot height + crawl − `--settle` + `--drift`), so the film, captions, diorama and foot move together as the stage crawls.

### Dioramas (`src/diorama.js`, 2026-12-16)

- When the canvas sits in `.stage-model`, the rig makes a transparent canvas (`alpha`, clear alpha 0) and tells the scene (`ctx.diorama`). The scene then drops its background and fog, fades its floor out by distance from the centre (`fadeFloor`: a radial alpha on the floor material through `onBeforeCompile`, from about half the disc to its edge) and adds `ring(disc)`, a thin faint white ring on the ground at the disc's edge: the subtle outline José asked for.
- `box` in each stage's JSON sets the diorama: `disc` (the floor's radius in metres), `camera` and `lens` (and `cloud.camera` for the village). Car 3.6 m; chair 0.85; XO 0.75; Kara's lagoon 6.2.
- Aston: the smoke composite has an alpha mode (smoke.js `uAlpha`): coverage = scene alpha × smoke transmittance + smoke opacity, tone-mapped straight, written premultiplied, no vignette. The embers fly a little past the disc.
- Kara: the lagoon's water fades to a disc round the boat (`uDisc`), deeper and darker than full-screen (`uDeep` 2.6, `uDim` 0.42) so it doesn't glare over the documentary; the sky isn't drawn. The village becomes a round patch (points fade by distance from its centre, `DIORAMA` define, radius 0.62 of its half-length), its ring at a low percentile of the ground's height, and fades into the film instead of the page's black. The crossfade between the two takes the lagoon away (it blends to transparent) instead of painting it black.
- The canvas also has a soft elliptical CSS mask at its edges, so nothing (smoke, embers, far points) ever cuts on a straight line.
- Reduced motion: film, diorama and captions stack; the diorama keeps its size, right-aligned under the film.

### Andrea Lounge Chair (`src/scenes/chair.js`)

- Model: the delivery GLB (11 MB) through `scripts/chair.mjs` (drops the frosted-glass panel and the three backdrop planes, removes the fabric's transmission) and `gltf-transform optimize` (meshopt, WebP textures at 1024): `assets/models/chair.glb`, 0.8 MB. Native metres, front toward +Z.
- Look: near-black studio with a terracotta floor (the film's backdrop colour, taken down), warm spot key front-left with soft shadows, cool rim behind-right, softbox environment for the lacquered frame. The textile uses sheen in place of the Cycles transmission. The frame is red like the upholstery (the delivery file had it blue; `chair.mjs` sets it).

### Crawl (`site.js`)

- The stages and AUDITIVA used to pin dead still. Now the pin keeps moving: normal speed as it arrives, easing down to 4% of the scroll over about a third of a screen, crawling, then easing back up as it leaves (speed `K + (1-K)·ramp²`, ramps of ~0.3 screen).
- The pin is taller than the screen by the distance it crawls (`--crawl`, S), so nothing shows beneath it; the section gives S back with a negative bottom margin, so the next section follows straight on. Captions, foot and disc sit S above the pin's bottom; 3D stages frame the screen-sized top of the taller canvas (`camera.setViewOffset`), and the extra strip shows more floor as the stage crawls up.
- Runs as a CSS scroll-driven animation (each section's view timeline, `cover <screen height>` for the pinned stretch) where supported, so it never lags the scroll; elsewhere it updates on scroll. Off with reduced motion.

### XO Archviz (`src/scenes/xo.js`)

- Model: the studio's side table (Unreal glTF with its dark wood textures) and two vases and the jack (FBX from the "Modern House" set, centimetres, Z-up, with collision hulls). The FBX files were converted in the browser with three's FBXLoader + GLTFExporter (no FBX tool runs here), then `scripts/xo.mjs` merges all four into one file (metres, hulls dropped) and `gltf-transform optimize` (meshopt, WebP at 2048, `--join false --flatten false` so the pieces stay separate): `assets/models/xo.glb`, 0.6 MB.
- Layout from the films: both vases side by side on the table, the jack floating in front of them, toward the camera; it bobs and turns slowly.
- Materials: the table keeps its wood; the vases came without textures (one pointed at a marble texture that wasn't included), so the curved one is lavender ceramic (José) and the straight one white marble (procedural veins); the jack is chrome, at 0.45 of the file's size (small in the films). `layout` in the stage JSON can override positions, `jackScale` and `lavender`.
- Light: a low warm sun through a window (the spot projects the panes), cool fill and rim, dark micro-concrete floor. The film (Vimeo) plays on the backdrop.

### Kara Solar · Wiñajai (`src/scenes/kara.js`)

- One stage, two worlds: the lagoon (`lagoon.js`) framed by the stage's camera, and the village (`cloud.js`) framed by its own camera (`cloud.camera` in the JSON), pulled back and centred on narrow screens the same way and swaying with the pointer. The village is framed as an object under the backdrop, like the other models, not a ground that fills the screen (camera 1.4× further out than at first, look point raised so it sits lower). `cloud.at` is the stretch of the scroll (fractions, default 0.22–0.46) over which one becomes the other: a veil in the page's black darkens the lagoon, then a ragged front crosses the village and the points light up as it reaches them. Before the stretch only the lagoon is drawn, after it only the village. The class `stage-bright` (daylight captions) is on while the lagoon leads.
- The film's backdrop is the same part of the screen in both: the village gets its own hole at its own depth, so the points in front of it still hide its lower edge.
- Chapters: Hook, Boat (the lagoon); Map, Globe, Integrate, Kara Solar (the village).
- Pointer: the cursor parts the points around it with a little turn and lights them; on phones a finger does the same while it scrolls (passive `touchmove`); a tap or click on the village sends a ripple out through it. A quiet note ("Move the cursor through the village" / "Touch the village") shows once the village is up, not on phones.

### The village (`src/scenes/cloud.js`)

- Source: the Metashape tie-point export of the drone survey (points.ply with track ids, tracks.ply with colours). `scripts/lidar.py` finds the ground plane (PCA, signed so the canopy is above the bare ground), drops outliers and stray points, shuffles, and packs 426k points as int16 positions + RGB: `assets/models/sharamentsa.bin`, 3.8 MB. Phones draw 60% of them.
- Seen at an angle from above, the village a floating island in the lower half, the film above and behind it; heights exaggerated 3×; a scan line sweeps it slowly, as on the film's opening flyover.
- The full dense cloud (3+ GB) is not for the web as is. A dense export subsampled to 1.5–2M points (about 15 MB in this format) would show roofs and the airstrip in more detail if wanted; the whole cloud would need streaming (Potree) and hosting beyond GitHub.

### The boat (`src/scenes/lagoon.js`)

- Model: the Unreal OBJ export (140 MB, one object, unwelded, no materials) through `scripts/boat-prep.py` (welds, splits into parts, classes each part: hull, canopy, metal, solar panel, seat, motor, fitting; drops duplicated panels; metres, hull bottom at 0, bow +Z) and `scripts/boat.mjs` (simplifies each part with an absolute error, creased normals, one mesh per class), then `gltf-transform meshopt`: `assets/models/boat.glb`, 0.36 MB, 36k triangles from 577k.
- Materials are set in the scene by class name; the solar cells are a canvas texture (6 × 10 cells, busbars).
- Water: Gerstner swell (4 waves, calm) plus scrolling ripple normals; Fresnel sky reflection from a cube capture of the sky; sun glint; refraction to a virtual sandy bed (deepening away from the boat) with caustics and the boat's shadow cast along the sun; the submerged hull seen through the surface from a first pass rendered without the water; absorption per channel for the turquoise. The water is not drawn inside the hull: the hull's waterline outline is measured from the mesh at load.
- The boat heaves, pitches and rolls from the swell height under bow, stern and both sides; the scroll adds the gentle turn. The film plays on the backdrop in the sky (a Vimeo player seen through the canvas; the sea in front of it hides its lower edge at the horizon).
- Sky: a clear tropical gradient with a sun glow (not Preetham, which washed out at the low angles these shots use).

### AUDITIVA (`assets/js/auditiva.js`)

- The project: driftwood overgrowing with leaves and flowers, rendered out of Unreal as an EXR sequence; a 100+ node TouchDesigner network plays the sequence live and reacts to 48 kHz audio at 60 fps.
- Section (420vh): scrolling grows the driftwood in the lighting-only pass (on black, like the page); a wipe, left to right, reveals the final colour of the same frame (the two renders are frame-matched: the lighting pass runs at half speed, so colour time × 1.94); the TouchDesigner window slides in with the screen recording; then the title and a round button (the live output in a disc, the label circling it) into the film.
- Frames: `assets/seq/auditiva/{l,c}00–71.webp`, 1280 × 720, 4 MB for both passes, loaded coarse to fine (every 8th frame first). Re-extract with the commands in the commit that added them, or: colour `-t 22 -vf fps=36/11`, lighting `-t 42.68 -vf setpts=PTS/1.94,fps=36/11` plus a lift of black to `#0a0a0a`.

### Aston Martin (`src/scenes/aston.js`)

- Settings live in the JSON block inside `index.html` (`data-stage`): model path, model rotation, the framing (`camera`), in a space where the model is scaled to 4.6 units long and sits on the floor at the origin.
- Length: 300vh (200vh of scroll for four captions). One framing, about 9.5 units from the car (José's first shot); the car turns 7° across the scroll.
- Model: the Aston Martin AMR (Blender export, 348 MB) reduced to `assets/models/hero.glb` (3 MB): body and four wheels only, textures 2048px WebP, about 225k triangles, meshopt geometry. The car's nose points along +X in the export, so `"modelRotationY": -90` turns it toward the first camera.
- Re-exporting: put the Blender .glb at `assets/models/source.glb` (git-ignored), run `npm run model`, then re-render the strip stills (see Collapsible projects) and the share image (`assets/img/stage-poster.jpg`, 1600 × 1000, overlays hidden). `scripts/clean-model.mjs` lists the node names it keeps; update it if the Blender scene renames them.
- Decal fix: the BOSS decal on the front-left wing endplate was warped by that face's UVs (the texture is clean). `clean-model.mjs` finds the face by the decal's patch in the atlas and replaces its UVs with one rotation + scale projection fitted to the old ones. Add an entry to `decals` there for any other warped decal; it logs what it changed or why it skipped.
- The model shows flaws up close, so do not add close-ups.
- Narrow screens: wider lens, camera 1.55× further back and the car centred, so the whole car stays in frame.
- Lighting (matched to the film): one warm overhead key, a spotlight slightly behind and left of the car (`keyDir` in `stage.js`), which makes the pool of light on the floor and casts the shadows. Warm studio environment for reflections, a warm rim from behind-right, a faint cool fill, fog into black.
- Floor: dark asphalt, procedural textures in `assets/img/floor/` (albedo, normal, roughness; regenerate with `python3 scripts/asphalt.py`).
- Embers: additive points drifting up through the smoke.

### Smoke (`src/smoke.js`)

The film's smoke is a 20 GB VDB, which cannot ship. The site raymarches its own smoke in real time instead:

- A 64³ tileable noise texture (Perlin-Worley + Worley) is baked on the GPU once at load. Density is that noise, domain-warped and drifted over time, shaped into a low bank that rolls off the rear wheels and banks around the car (`shape()`). The bank's top is shaped on the warped position, so it billows rather than ending flat, and low-frequency noise lifts some columns into taller plumes.
- Lighting: one key matching the spotlight (`uLightDir`, `uLightColor`), 4-step shadow ray, Henyey-Greenstein phase, a powder term, a small multiple-scattering lobe and a cool ambient that fades toward the floor. That gives cream tops and charcoal undersides, as in the film.
- Pipeline per frame: car and floor render to a half-float target with depth → smoke marches at reduced resolution, stopping at the scene depth, and also writes where along the ray it starts → temporal accumulation (new jitter each frame, history reprojected and clamped to the current neighbourhood) → composite: depth-aware upsample that drops smoke behind thin parts (wing slats), then ACES, vignette, dither.
- Shape and look are uniforms on `smoke.smokeMat` (`uSigma` density, `uCoverage`, `uBank` height, `uExtent`, `uCenter`, `uWheelL/R`). `stage.js` sets the wheel positions and bank height from the model's bounds after load.
- Quality tiers (`tiers` in `stage.js`): smoke resolution in CSS pixels and march steps, from 0.85 / 44 down to 0.42 / 20. Phones start at the third tier. If frames run over 26 ms for a while, the quality drops a tier.
- Test mode: `?smoke=hi` pins the top tier, disables camera easing and exposes `window.__stage` for tuning in the console. Software WebGL (SwiftShader) is slow but renders it correctly for screenshots.
- A possible upgrade is pre-rendered flipbooks of the real sim (EmberGen export with 6-way lighting) on camera-facing cards. They would look closer to the film, but the files would be large and the cards break up when the camera orbits.

### Performance and fallbacks

- Pixel ratio capped at 1.75 (1.5 on phones). Renders only while the stage is on screen and the tab is visible. The smoke keeps it animating while visible; with reduced motion it renders 16 frames for the smoke to settle, then stops.
- Fallbacks: no WebGL2 or a failed load shows the poster and lists the captions; `prefers-reduced-motion` keeps one still shot and lists the captions.

## Motion

- Camera eases toward the scroll position (exponential smoothing), with a small pointer parallax.
- Captions cross-fade with a 12px rise. Case sheet slides up 16px and fades in.
- Chips and buttons press to 0.97. Hover effects only on fine pointers.

## ASCII cards (`assets/js/ascii.js`)

Generative ASCII motion cards for the AI roles, after the look of ASCII Motion's community gallery: black ground, DM Mono, sky blue density ramp (` .,:;-=+*xo#%@`).

- Two character grids on one canvas. The ui grid (56 × 24) carries the frame, labels, the big number, figures and highlights at a readable size. The art grid sits behind it, 2× across and 3× down with glyphs about half the size (112 × 72 cells), so the scenes have enough resolution to read as pictures. Labels that sit over art get a black backing.
- Each card: title and dates in the frame, a live scene, one big number in a 5-pixel half-block font that counts up, supporting figures, three highlights, place in the bottom frame. Cards decode in (cells scramble through the ramp before settling) and run at about 24 frames a second; the busiest card costs about 4–6 ms a frame.
- Scenes. SpaceX Super Intelligence: four tiles, one per modality: a landscape resolving out of noise step by step, film running through a gate, a waveform passing a playhead, a shaded torus turning (after donut.c). Alignerr: a three-shot sequence in a full-width 2.4 : 1 viewer with a review overlay (shot, timecode, size, camera, depth of field, framing), a timeline with the cuts and the note being written. Shot 1, wide: a figure walks into a gallery towards a plinth with a small bust. Shot 2, full, tracking: the walk cycle past pilasters. Shot 3, close-up: the head of David turning slowly through the frontal view while the light comes up. Outlier: prompt → response → ratings, with the reward curve climbing.
- Walk cycle: a jointed side-view figure (tapered capsules for thighs, shins, feet, upper arms, forearms, hands; torso, neck, head) driven by gait curves per leg (hip flexion, a small loading knee bend after contact and a large swing bend, foot landing toes-up and peeling off heel first). Pelvis height keeps the lower foot on the floor (the bob); arms swing against the legs; root travel is integrated so the planted foot does not slide. Near limbs draw brightest, then the body, then the far side.
- David: `assets/models/david-head.bin` (≈48 KB: 2,706 vertices, 5,416 triangles, int16 positions), packed by `scripts/david.mjs` from a scan of SMK's plaster cast of the head of Michelangelo's David (SMK – Statens Museum for Kunst / Scan the World, CC0), optimised by Thomas Flynn (CC BY 4.0). The credit is on the page under the AI rows; keep it. `ascii.js` rasterises it in software into the art grid (z-buffer, smooth normals, 2 × 2 supersampling), lit almost from the camera, then smooths and equalises the bust's tones across the glyph ramp so the eye sockets, nose and mouth read; it uses a marble grey ramp instead of the blue. It loads when the AI section comes near (`AsciiCards.preload`), path resolved next to `ascii.js` or from `window.ASCII_ASSETS.david`.
- Sizes: hover card 12–14 px depending on the screen (about 400–470 px wide); in the case sheet it scales to the sheet, up to 16 px.
- Content rules: numbers and wording come from the CV only. No model versions, competitor names, codenames or eval-set sizes (SpaceX contract). Client names for Alignerr and Outlier repeat the Selected clients section. The Alignerr card and sheet do not mention Outlier.
- Box-drawing lines and block characters are drawn as rectangles, so frames join cleanly in any font. Reduced motion shows one finished frame per card (`still` in its spec).
- To add a card: add a spec to `SPECS` (title, dates, place, scene function, still time, big number or word, label column, figures, highlights) and a matching entry with `bullets` in the `ai` list in `site.js`. Scenes draw into the art grid with `field()` (a per-cell function, like a shader, with optional supersampling), `renderMesh()` or `shade()`. For review, `AsciiCards.mount(canvas).frame(slug, seconds)` draws one moment and stops.

## Hosting and preview

- GitHub Pages from `Buendiajosemaria/Works_2.0`, branch `main`, folder `/` (root): https://buendiajosemaria.github.io/Works_2.0/. All paths are relative, so the site works under that sub-path. `.nojekyll` skips Jekyll.
- Vimeo films play only on domains the Vimeo privacy settings allow: add `buendiajosemaria.github.io` (and `joseortega.work`) under each video's Embed → Where can this be embedded.
- Custom domain later: Pages → Custom domain `joseortega.work`, plus the DNS records GitHub lists.
