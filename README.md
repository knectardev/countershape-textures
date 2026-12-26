# Countershape textures (test)

A test version of [Countershape](https://github.com/knectardev/countershape) where players can draw their own fill textures. It has its own repo, site and drawings. Nothing played here reaches the main game.

A call-and-response drawing game in which the picture grows. You draw a line, give it a pattern, a fill and a color, and it swells into a territory. The next player answers with a territory that grows out of yours. Play against Auto or another person. Twelve turns finish a drawing.

## Rules

A turn is one whole territory. Every choice in it changes the line you just drew, never the other player's.

- **Draw a line and pick its pattern:** draw freehand, then pick how the line expands: swell, tendril, crag, fan, lattice or stair. A new line starts on the drawing and must reach blank space. A stair climbs over whatever is under it; the others grow around it.
- **Pick its fill:** pick what expands inside it: contours, ribs, weave, cells, shatter, whorl or maze. Or draw a fill texture by hand (below).
- **Color it by a rule:** neighbors never match, flip at every line, drift from the rim to the heart, or stay sparse. The first player picks the box of markers.
- **Resting:** the pattern and the fill used in the turn just before yours rest, so you cannot answer in kind.
- **The call:** an instruction taken from the last turn, such as "Keep it short. Make a bud." You may ignore it. The record shows who answered.

Twelve turns make twelve territories.

The four functions of the first edition live on in the fillings: ribs, weave and cells repeat, a whorl rotates, contours loop, and the color rule colors.

## Textures drawn by hand

"Draw your own texture" opens a small square to draw in, by finger, pen, mouse or arrow keys. A line stays a line, a loop that closes becomes a shape that takes color, and a tap makes a dot. The pen (fine, medium or bold) sets the thickness of lines and outlines, and the size of dots. The square repeats across the territory, and a preview shows it as a fill.

- **Sharing:** playing a turn with your texture adds it to the fills of that drawing, for both players. It is named after the turn that drew it. Until then it waits in your browser.
- **Resting:** a drawn texture rests for one turn after it was used, like any fill. A new one never rests. An exact copy of one already in the drawing is refused.
- **Auto** never draws a texture, but it often borrows the players' ones.
- **Shuffle** changes how the copies sit: in rows, like bricks, mirrored or turned. "Finer" changes their size, and the color rule colors shapes and dots.

The strokes are saved in the turn that first uses them, so they are signed and replayed with it. `lib/texture.js` holds the limits.

## Who drew what

Every turn is its own git commit, with the player as the commit author.

- `games/<game>/turns/004.json` holds the turn. `git log games/<game>` shows its history.
- `games/<game>/drawing.svg` is the drawing so far. Each piece is labeled with its turn and author.
- A player's browser signs each turn with a private key that it cannot export. The player ID is a fingerprint of the public key.
- Each turn includes the hash of the one before it, so an edited turn breaks the chain.
- Auto has no hidden state. Its move is computed from the previous hash, so anyone can replay it.

`npm run verify` replays every game and checks all of this. The build runs it first, so a tampered record never goes live. Names are self-chosen: an ID proves that the same browser drew the turns, not who the person is.

Shapes are computed from the saved line and the previous hash, not stored. If you change the rules or anything in `lib` that grows, fills or colors, older games may look different or stop verifying. Raise `VERSION` in `lib/rules.js` and keep the old logic for old games, as `lib/v1` does for the first edition. In edition 2 a turn filled the previous player's territory; the few places that differ check the turn's `v`. Edition 4 added drawn textures. An edition 3 drawing can still be continued, without them; drawings from editions 1 and 2 stay viewable but take no new turns.

## How a turn is published

1. The browser signs the turn and sends it to `api/turn`.
2. The function checks it, computes Auto's answer if needed, and pushes one commit per turn to `main`.
3. Vercel rebuilds the site from that push.

If two people draw at once, git accepts the first push and the other player sees the newer drawing. When you play Auto, your turn and its answer are two commits in one push, so they share one deployment. When turns arrive faster than Vercel can build, it may cancel a build and go straight to a newer one. That build holds every turn so far, and the commits are never skipped.

## Run it

```sh
npm install
npm run dev    # http://127.0.0.1:4174, saves to .local/ and publishes nothing
npm test
```

The hosted app needs two settings:

| Setting | Value |
| --- | --- |
| `GAME_REPO` | `owner/name` |
| `GAME_DEPLOY_KEY` | A write-enabled deploy key for that repo only, base64 encoded |

`DAILY_TURNS` is optional (default 90). Vercel's free plan allows 100 deployments a day, so the game stops accepting turns before that.
