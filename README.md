# Flux — Jenga: how the code is put together

An interactive postcard from Turning Point, built with three.js r169. It is plain HTML and JavaScript with no build step and runs as it is from this folder.

When the site links here through `explorations/flux-jenga/index.html`, an Explore link appears that goes back to `../../index.html#explore`.

## Folder

```
index.html          the page: the card, the rail (Explore, ?), the help panel, the two passages' places, and the scripts in order
favicon.svg         the site's icon
assets/
  index.css         all the styling (the card, the passages, the rail, the help panel, the phone layout)
  frame.js          the card's size and place (TPX), the rail beside it, the help panel
  main.js           the piece itself
  three/            three.js r169 and its glTF loader, kept here so nothing loads from outside but the fonts
data/
  structure.glb.json  the sculpture's model (the .glb, as base64 in JSON, for hosts that won't serve .glb)
  atlas.json          where each arm's faces sit in the painted atlases
  col-1.webp … col-4.webp  the painted atlases, one per column (only column 1 is shown; the others stand behind as wireframes)
```

Each script and the stylesheet are loaded with their own version (`main.js?v=…` in `index.html`), so a browser never keeps an old copy. If you change one by hand, change its `?v=` too (anything new will do).

## What happens

1. **The column.** One twisting cor-ten column of Turning Point (column 1, 23 arms) stands at the waterline, nothing below it yet. The other three columns stand behind as faint wireframes, reflected in the water.
2. **The pull.** Grab an arm and drag it along its length. It is tight: it comes in jerks (stick and slip) while the column above it trembles, more the further it comes.
3. **It comes out.** The arm falls into the water and keeps going, right through and out of the bottom of the picture. The rest of the column lets go, arm by arm, nearest the gap first, falls slowly to the waterline and passes through it, gathering again on the other side, closed up with no gap, in the order it stood. A passage appears beside it: Babur's, for a pull from the column above.
4. **From the other side.** The next pull is from the column below. Its arm falls the other way, up through the surface and out of the top, and the rest pours back up. Humayun's passage answers. And so on, back and forth, one arm fewer each time.
5. **Over.** When there is nothing left to pull, the fallen arms rise back into their places and the column stands where it began.

Drag the empty space to walk around it. The view is orthographic, looking very slightly down.

## The card

- **Wide screens:** a 3:2 postcard as large as fits, the rail to its left. The passage sits to the right of the column; the picture shifts left to make room.
- **Tall screens:** a 2:3 card.
- **Phones held upright (narrower than 700px):** the whole screen. The hourglass, the column and the other side of the water, fills the top 58%; the passage is set in the band below it. The rail moves to the top left.

The passages are set on the picture itself, at the largest size at which the whole passage fits its space (`fit` in `main.js`), so they never scroll.

## Where to change things

All in the `tune freely` block at the top of `main.js`:

- **The column on show:** `COL` (1 is the tallest).
- **Colours:** `HAZE` (above the water), `WATER` (below), `BG_LINE` (the wireframes' opacity).
- **The view's tilt:** `PITCH`.
- **The pull:** `OUT` (how far out an arm is out, × its length), `RESIST` and `STICK` (how tight).
- **The falls:** `SINK_G` (the pulled arm), `FALL_G` (the rest). How slowly the rest crosses: `d1` and `d2` where a pour starts (`a.pour = …`).
- **The passages:** `PASSAGES` (Babur, with a pull from above) and `PASSAGES_BELOW` (Humayun, from below). Each is a list; one is drawn at random each time. A paragraph in brackets is set as the attribution.

The textures: paint the atlases in the sculpture's own project (`tools/make_atlas.py`, `tools/publish_atlas.py`) and copy the `.webp` files and `atlas.json` here into `data/`, keeping their names.
