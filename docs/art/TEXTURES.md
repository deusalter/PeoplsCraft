# The tiles and icons of Peopls Craft: direction

This is the whole direction for the world's tiles and for the item icons. A painter who has read nothing else paints from it, and every painter's tile must sit beside every other painter's. Where a diagram and a sentence disagree, the diagram stands. The interface's own direction (`docs/ui/DIRECTION.md`) stands over this one on anything they share: the palette, the light from the top left, the outline of icons.

Contents: Round 4 (read it first). 0 What is wrong now. 1 Stance. 2 Palette. 3 The pixel map. 4 Variants and rotation. 5 Relief and specular. 6 Motifs. 7 Glow. 8 Item icons. 9 The list. 10 How a tile is judged.

Words used throughout. A **tile** is one 16 by 16 picture with a name (`stone`, `oak_log_top`); the names never change. A **variant** is one of several pictures of one tile, chosen per block. A **step** is one colour of a ramp. The **ground tone** of a tile is the step that covers most of it. A **texel** is one pixel of a tile. **Turn** is a quarter-turn of the picture on a face; **mirror** is a left-right flip.

---

## Round 4

Read this before anything else in this document. Three rounds of critics scored the set at about 5 of 10, and thirty passes of repainting tile by tile did not move it, because every pass kept the same plan: one flat ground tone per tile with a few marks stamped on it, every variant carrying its own stamp. On a field those stamps come back one block apart and the ground reads as wallpaper; the edge rings and bevels draw the block grid; the colours are too sweet for this world; and many things are one drawing recoloured. Round 4 changes the plan, not the brush. Where this section and an older one disagree, this one stands.

### R4.1 The method, as a painter applies it

1. **Tone across blocks.** A natural ground tile (soil, turf, sand, snow, rock, mud, gravel, the deep rock, the hollow's and the islands' grounds, the ores' host rock) is written as *tone groups* of quiet variants. Which group a block shows is read from patches some 5 to 40 blocks across that the engine lays over the world by the block's position, on a field and on a cliff face alike, placed differently for every tile; inside a patch the block's own hash picks among that group's variants. Order the groups from light to dark: the patches are a smooth field cut in bands, so group 0 only ever meets group 1, group 1 meets 0 and 2, and so on. The groups of one tile differ by **how much of the neighbouring ramp step they hold**, not by marks and not by a new ground colour: in `stone` group 0 is the shade step with a quarter of its area in lit chips of the face step, group 1 a tenth lit and a tenth dark, group 2 a quarter dark, group 3 about half dark. A tile whose groups change the ground tone outright (group 3 drawn on the dark step) shows a hard edge along the block rows wherever two patches meet; that was the first thing that failed.
2. **A quiet majority and rare marks.** The quiet variants carry nothing the eye can find again: the material's grain, as lumps of 1 to 7 texels in the steps one either side of the ground, spread over the whole tile, edge included, none larger than the rest. A mark (an opened joint, a stone, a flower, a country's motif) lives only in a **rare** variant, shown on about one cell in 6 to 16, and there it is drawn large: 5 to 9 texels, two ramp steps from the ground, off the ring, so that it reads from 8 strides and its scarcity keeps it from forming a lattice.
3. **No frame.** A natural tile has no ring, bevel or darker row at its edge. Its grain runs across the edge and meets itself on the far side (the ring rule of 3.3 still holds on turning tiles: on the ring only the ground and the steps one either side). A tile with forms the eye can name (bricks, boards, a log end) is `none` or `mirror`, never mirrored into a kaleidoscope; a natural tile with no up is `turn`.
4. **One drawing per thing.** Each tier, each wood, each altar, each forge is drawn as itself: a different silhouette or a different arrangement of forms. A new colour on the same drawing is not a new thing (section 8's rule, which the critics found broken 19 times in the armour alone).
5. **Fewer, calmer colours, by the ramps.** Colour is fixed where it is set, in the world ramps (`src/render/tex/ramps.ts`) and the biome tints (`src/data/biomes.ts`), never tile by tile and never in the interface kit's 49 colours. A painter who finds a tile too loud uses a lower step or fewer texels of the loud step, not a new colour.

### R4.2 Groups and rarity in the pixel map

Two fields on a variant and one on the tile:

- `g: n` puts a variant in tone group `n`. Groups are written in order 0, 1, 2 .. with every variant of a group together, every group the same size, and `v[0]` in group 0 (icons, held blocks and drops show `v[0]`, so make it a fair picture of the tile). One group is no grouping: leave `g` out.
- `rare: true` makes a variant rare. Rare variants come after every grouped one.
- `rare: N` on the tile shows one of its rare variants on about one cell in `N` (2 to 63; use 6 to 16 for a mark).

At most 7 groups of 15 and 7 rare variants. A tile that declares no groups and no rare variant picks exactly as before (a variant at random per block). `tile()` refuses a malformed tile at page start, and `npm test -- texmap` checks the layout, that every variant is reached and the rarity.

`stone`, as it stands (four groups of two, one rare in ten). The palette runs one step darker than the old `stone`, so a cliff stays grey in the sun:

```ts
tile('stone', {
  kind: 'matte', rot: 'turn', rare: 10,
  pal: { h: 'stone.lt', l: 'stone.face', f: 'stone.sh', s: 'stone.dk', j: 'stone.pit' },
  v: [
    { g: 0,
      px: [                       h: [
        'fllfffffffffffff',         '4554444444444444',
        'fllffffffffhffff',         '4554444444454444',
        'ffffffffffflfffl',         '4444444444454445',
        'lfffffffllflffll',         '5444444455454455',
        'fffffffflhfllfff',         '4444444455455444',
        'fffffssfllffffff',         '4444433455444444',
        'fffffffffflllfff',         '4444444444555444',
        'fffffffffffllfff',         '4444444444455444',
        'ffffffffffffffff',         '4444444444444444',
        'ffffffflffllllhl',         '4444444544555555',
        'ffffffflfffllfff',         '4444444544455444',
        'ffffffffffffffff',         '4444444444444444',
        'lllfffllffffffff',         '5554445544444444',
        'lllfffhlffffffff',         '5554445544444444',
        'fffsffffffffllsf',         '4443444444445534',
        'fllfffffffffllff',         '4554444444445544',
      ],                          ],
    },
    { g: 0, px: [ /* v[1] */ ], h: [ ... ] },
    { g: 1, ... }, { g: 1, ... },          // v[2], v[3]
    { g: 2, ... }, { g: 2, ... },          // v[4], v[5]
    { g: 3, ... }, { g: 3, ... },          // v[6], v[7]
    { rare: true,
      px: [                       h: [
        'fffffffffffffllf',         '4444444444444554',
        'fffffffffffffllf',         '4444444444444554',
        'fffssssfffffffff',         '4443333444444444',
        'lfffsfffffffffff',         '5444344444444444',
        'lfffffhfffffffff',         '5444445444444444',
        'llfsjllfffssffll',         '5543255444334455',
        'llhfsjjlffssffll',         '5554322544334455',
        'fffffssjllhffsss',         '4444433255544333',
        'fjsffffsjjlffssf',         '4234444322544334',
        'sssfffffssjlffss',         '3334444433254433',
        'ffffffffffsjlfff',         '4444444444325444',
        'fffffffffffsffff',         '4444444444434444',
        'ffffffffffhfffff',         '4444444444544444',
        'fffffffffflfffff',         '4444444444544444',
        'llhlffffffffffff',         '5555444444444444',
        'ffffffffffffffff',         '4444444444444444',
      ],                          ],
    },
  ],
});
```

The seven variants between, colour rows only (heights follow the colour: `h` and `l` 5, `f` 4, `s` 3, `j` 2):

```
v[1] g: 0          v[2] g: 1          v[3] g: 1       
fllfffffffffffff   ffflfffllllfllls   fffffffffffffllf
fflfffffffffffff   fffllffffffflllf   fffffffffffffllf
flhfffffffffffff   ffffffffffffffff   fffssssfffffffff
fflffffflllflfff   ffffffffffffffff   lfffsfffffffffff
fffffffflhffllff   fffffffflhffffff   lfffffffffffffff
ffffffffffffffff   ffffffflllffffsf   llffffffffssffll
ffffffflfffffffs   ffffffffhlfffssf   llhfffffffssffll
fffffsllffffffff   fsjssfffffffffsf   fffffffffffffsss
ffflllllffffffff   fsffsfffffffffff   fjsffffffffffssf
ffffffllllhfffff   ssfffffhffffffff   sssffffffffssfss
lllffffffllfffff   ffffffllffffffff   fffffffffflfsfff
llffffffflffffff   ffffffffffffffff   fffffffffflfjfff
ffffffflllffffff   ffffffffffffffff   ffffffffffhfffff
fffffsllfhffffff   ffffffffffffffff   fffffffffflfffff
fffffsffffffffff   ffffjssssfffffff   llhlffffffffffff
flffffffffffffff   sfflssfllllfffls   ffffffffffffffff

v[4] g: 2          v[5] g: 2          v[6] g: 3       
fffffffffffffssf   ffffffssffssffff   ffffffffsfffffff
ffffffffffffffff   sfffffffffffssss   ffjfsssfsfffffss
fffffffffsffffff   fsjsffffffflffss   sfsfsssfffffssfs
ffsssffffsfssssf   ssfffffffssfffff   sssfffsfsssfssff
ffjsfjsffsffsssf   ssffffssffsfffff   ssffffssssssssff
ffsfffflffjffffl   ffffffsssssfssfl   ssffffsjffffsffs
ffsfffffffsfffff   ffffffffsssffsfl   sssfffffffsssffs
ffffffffffffffss   fffffffffsfffsjf   sjfjsfsfffssffff
lffffffsffffffss   fffffffffsffffff   sfffffsffssffffs
ffsssffsffffffsf   fffsssfffsffffff   ffsssfsfffffffss
ffffffffffffffff   fffsssfffffffflf   fsssffffssffffss
ffffsffffssfffff   fffssjsffjsfffff   fssjsfffssffsfff
ffffsssfssfjfsss   ffffffffsssssssf   fsffsfffffffssff
ffffsssfffssfsss   ffffffffffffsssf   ssfffsssffssffss
ffffffsssfffffff   sfffffssfffffffs   sfffffsfffjfffff
fffffffffffffssf   sfffffssffsssffs   fsssffsfsfffffff

v[7] g: 3       
ssfffsffssfsssff
ssjffsssfsssfssf
ssssffffffssfssf
sfffssffsfsfssss
sfsfssffsfssjsfs
sfssffffsffffsfs
fffjffffssfffsff
fffffffssffssssf
ssssffsfjffsssss
sfffssssfsfffffs
sfsjsffffssfssfs
ffsfsfsssfffffff
ffjsffssssffssff
ffssffffffffssff
fffsssffssfsssss
fffssfffsssssfss
```

What it obeys: every quiet variant is the shade step `f` (60 to 85% of it) broken by lumps of `l` (lit chips) and `s` (shade), with `h` and `j` as single texels touching their own neighbours (so the lightest and darkest steps stay under 8% and there is no orphan); no lump is bigger than 7 texels; the ring holds only `l f s`; the rare joint is 8 texels of `j`, two steps under the ground, lit along one lip with `l` and shaded under the other with `s`, and stops a texel inside the ring. The marked crags and peaks variants of `stone` (`MARKED` in `stone.ts`) are quiet variants of groups 2 with the mark drawn large into them, as a rare variant is.

`dirt` follows the same plan on `clay.dk` with `clay.sh` crumbs, `clay.pit` damp, `clay.face` and `timber.pit` as single texels, and a rare variant in fourteen with three stones the soil has given up.

### R4.3 How a natural tile is laid out

| Tile | Groups | Variants a group | Rare |
| --- | ---: | ---: | --- |
| Natural tops that cover the ground (`grass_top`, `dirt`, `sand`, `snow`, `stone`, `gloomstone`, `mycel_top`, `skyturf_top`, `riftstone`) | 4 | 2 | 1 or 2, one cell in 10 to 16 |
| Other natural rock and soil (`deepstone`, `gravel`, `clay`, `mud`, `skysoil`, `scoria`, `cobble`), the ores' host rock | 3 or 4 (`stone` and `deepstone` 6, R4.12) | 2 | 1, one cell in 8 to 14 (an ore's lode is its rare mark only where the ore is not the point of the block) |
| Turf and snow sides, bark | 3 | 2 | 0 or 1 |
| Leaves | 3 | 2 | 0 or 1 (a fruit, a seed cluster, the country's motif) |
| Made things, boards, bricks, plants, stations | none | as section 4 | none |

A country's marked variant (section 4.1, one block in fourteen of that country since the fourth round of critics: at one in eight the marks stood a block or two apart and read as a lattice on a peaks cliff) is drawn as a rare one: a quiet variant of a middle group with the mark drawn large. For a tile drawn to this plan this table stands over the counts of sections 4.1 and 9, and section 4.1's "one loud, three quiet" is replaced by the rare variant; `dirt` now turns (its ring holds one ramp). Section 3.3 rule 4 (three areas of twelve texels or more) does not apply to a grouped tile's quiet variants: the large areas are the patches.

### R4.4 How to judge it: the field and the three distances

`node scripts/texshot.mjs <folder> --field stone,dirt` lays each block named as a floor 64 by 80 and a cliff 64 wide and 40 high in open air at a fixed seed, at noon with the clouds off (their shadows lie on the field in patches and would be judged as the tile's), and writes seven pictures a block: `field-<block>-top40` (from 34 blocks up: the 40 by 40 under the view), `-low` (from 6 up, looking over the field), `-d2`, `-d8`, `-d30` (from eye height, looking down at 2, 8 and 30 strides), `-cliff` and `-cliff-low`. `?gallery` shows a grouped tile's field 24 by 24 as the shader picks it, and its label gives the groups and the rarity. Open every picture at full size and read:

- **top40:** broad uneven areas of tone with ragged edges, from 5 to 40 blocks across. No dot grid (one mark a block), no block grid (an edge or a frame round every block), no checkerboard (patches one block wide), no camouflage (patches with crisp smooth edges in strong contrast).
- **d8:** the grain reads as the material; a rare mark can be found and named; the next one is many blocks away.
- **d2:** no lump reads as a letter, a face or a sticker.
- **d30:** the tile is its material, not its average colour; no shimmer.
- **cliff:** the same patches on the face; nothing lines up with the block rows.

A rare mark at 8 strides is a shape of 5 to 9 texels about two texels wide, as big on screen as a fingernail at arm's length on a 1280 by 720 view, with its two-step contrast plainly darker or lighter than the grain round it, and with no other mark within about four blocks.

### R4.5 What the two tiles taught

- **Patch size.** Which group a block shows is a value noise of the block's position, computed in the chunk shader (`src/render/tex/tone.ts`, `OCT`, `CLUMP`, `SPREAD`, and `toneVariant` in `src/render/shaders.ts`): two eased octaves with lattices of 30 and 12 blocks (weights 1 and a half), and a value per square of two blocks, not eased, of weight 0.18, each row of squares set over by one block like a bond; a logistic through the noise's median and quartiles spreads it near evenly, so that n groups share the ground near evenly; and each block's own hash moves it a little across a border (`JITTER`). The position is put on the plane x + 0.6 y, z - 0.8 y first, so the noise stays two-dimensional and a top and both kinds of side all see it vary along the face; on a cliff the patches lean a little, like bedding. Patches run from about 6 to 30 blocks, which read as ground on the 40 by 40 field and on the cliff. What failed on the way: every spacing doubled left two or three patches in the 40 by 40, one of them most of the view; without the broad octave the patches fell to 5 to 15 blocks and read as a second texture over the first; the two octaves alone gave smooth oval stains, and on the cliff one soft blob; the two-block squares at weight 0.3, or on a straight grid, showed as a mosaic of squares along every border; a jitter of a tenth scattered single blocks of a lighter group as salt over a whole patch, while six hundredths keeps the border ragged and the patch whole. **Cost.** The first engine read a 3D table of 64 cells of two blocks (a quarter of a MiB) once a fragment; at the slow clock state it was 0.35 to 0.4 ms dearer on medium than the tree before it, the one fetch being the whole of it. In one page, alternating programs every second, the table read cost a median of about 0.2 ms on medium and 0.35 on high over no tone at all; two octaves computed in the shader cost about 0.15; a third eased octave (5 blocks) cost 0.6 on high and was dropped for the one-hash squares; a table of knots read at a computed index, to spread the noise exactly, cost a tenth more than the logistic. On the GPU timer, the tree before Round 4 and this one alternated five times under a load of 5 to 8, the chunk fragment pass's medians were 9.04 against 5.76 ms on medium and 3.86 against 3.64 on high (the clock state of this machine swings between about 5 and 9 ms on medium from run to run, so only medians of alternated runs mean anything). Each grouped tile a painter adds puts this cost on more of the screen: keep the noise to what is written here.
- **The step between groups.** Three groups, the last on a darker ground step, failed: the dark patch read as a hard-edged stain with stepped block edges (a camouflage pattern). Four groups changing only the share of the neighbouring step, the last at about half and half, read as ground. Keep neighbouring groups within about 15% of each other in how much of the other step they hold.
- **The grain.** Large areas inside the tile (planes of 20 to 50 texels) put one blob in every block and drew a dot grid from above, however irregular each blob was. Areas grown as random walks came out branching, read as lichen and camouflage. Compact lumps of 1 to 7 texels spread over the whole tile, at one step from the ground, left no grid at any distance. Straight-edged L, T and Z shapes read as falling-block pieces at 2 strides; lumps grown round a point do not.
- **The rare mark.** Clearing a square of plain ground round a mark to make it stand out showed as a flat square on one block in ten; clear only a texel round the mark itself.
- **Brightness.** The same grain on the face step read near white at noon; one step darker (the shade step as ground) keeps rock grey. Judge at noon, at dusk and by torch before choosing the ground step.
- **Colour, by the ramps.** The chroma (CIE a* and b*, lightness kept) of the world ramps the critics named was cut where it is set: `sky` to 45% (the islands' turf, cyan to a grey teal), `prism` to 55% (the candy pink of the island crystal), `sap` 75%, `gold` and `blossom` 80%, `pine`, `aether`, `straw` and `brick` 85%; `turf`, the kit's 49 colours and the ramps of the hollow are unchanged. The grass and foliage tints of the fourteen living countries keep their hue and lightness and lose two fifths of their chroma above 20, with a touch of yellow (plains grass #86c653 is now #97c26c, jungle #4cae3e #6ba957), so the living ground reads temperate and worn; the islands' and the hollow's tints are unchanged, strange but no longer sweet. Judged on the twelve texshot views before and after: the meadows lost their lime, the canopy its plastic green, the islands their sweetness, and nothing read worse; the sky ramp at 60% still read sweet and was cut further. Every step stays at least 4 from every kit colour and every ramp still falls in lightness. Bark (`timber`) and the rust under the grass fringe are kit colours or a tile's choice of step: they are the painters' to fix, by step, not by a new colour.
- **The counts.** Section 10.2's rule that the lightest and darkest steps cover at most 8% means a grouped tile must hold its outer steps as single chips and pits beside lumps of the steps next to them, which is also what makes the grain read as broken material rather than as noise.

### R4.6 What the fourth critics' list taught

- **Marks of a country** fall on one block in fourteen (`hb < 4096 / 14` in `tileTex`): at one in eight a mark drawn at the tile's centre stood a block or two apart and drew a lattice on a peaks cliff. Draw a country's mark off the centre, so that turned it lands in eight places, and in one step of contrast where a second would read as a hole (the peaks' stone is `stone.sh` only on the snow).
- **Turning.** Natural tops and leaves turn; bark does not mirror (`none`): a mirrored pair made a vase or a face at the seam, and one-direction grain mirrored read as hatching. A line one texel wide (a snow ridge, a mud lip) turned reads as a plaid of crosses: draw soft areas, not lines, on a tile that turns.
- **The ring** of a turning tile may hold a colour of another ramp within 12 of the ground's L* (a step's distance), and on `moss_stone` and `gravel` the pieces lying on the ground (moss, pebbles) may run off the block: kept a texel inside, the pebbles left a corridor of clay along every block edge that drew the grid.
- **A tile of one group with a rare mark** (boards with a knot) skips the tone noise in the shader; give it four or five quiet variants made from one stock of boards set along by different amounts, and its mark at one in twelve.
- **Groups by areas.** The darker groups of a rock take the step under the ground in two or three lumps of ten to twenty-five texels that run off the edge; that is what makes the patches show from 34 blocks up on bedrock, the fungal turf and the far ores. It did not help sand, whose pale group already stands a full step off and only gained a dot in every block.
- **Saturation in the sun.** A step that reads dark in the sheet reads light at noon: `cinder.sh` on scoria and `straw.dk` on mud turned orange and yellow. Judge the field at noon before choosing the steps, and go to the dark end of a ramp for a dark material.
- **Log ends are single things.** A log end is seen one at a time, at the top of a trunk or the end of a beam, so it is drawn as one sawn end: a bark rim (cut a texel or three into the corners where the round trunk leaves the square), the wood's rings a single step from the wood and never quite round, round a pith a texel off the middle that moves from variant to variant; `none`, three quiet variants and a check from the bark on one in ten. Each wood is its own drawing: oak rings two and a half texels apart with lit ray flecks, pine close rings with no heartwood, the pale tree two wide rings round a dark false heart, kapok two faint rings in thick bark, the blossom tree a wide dark heartwood, the island tree its pith thrown to one side and its rings crowding there. Drawn as lines on flat wood, with a ring only in a rare variant, a single log end read as a slash.
- **Leaves.** Clumps round centres that wrap across the edge, each lying over or under its neighbours and shaded only where one lies over it, lit on the side toward its own light (never round its middle); the lit side is a step that may cover a fifth of the tile, with the lightest step only at a few tips. Holes go in whole compact clusters at the places where three clumps part: holes grown texel by texel, or cut where a cluster crossed the ring, drew letters (an H, a row of dots). A second ramp in a leaf tile goes in the shade between clumps (the blossom tree's green), not in whole clumps, whose straight edges at the block's edge drew the grid. Pine needles are tufts of three to five strokes fanned from a twig point.
- **Bark and the island tree.** Bark is drawn on the dark end of a ramp of its own colour family: the pine's on `clay.pit` with `timber.pit` furrows (the brick ramp read as fired clay); the island tree's on `snow.face` with `snow.dk` lenticels and no step of the aether, whose saturated single texels read as blue dots. A fungus cap lit from above is `none`: mirrored, its folds made vases and faces down every cap.
- **Item drawings.** One slot, one kind of outline (a hood is an arch open at the throat, a skirt widens downward with folds, a circlet is a band with a stone), and each tier its own make inside it; the mask test holds every pair of a slot under 85%. A block whose thing is not a cube (the anvil) is drawn flat by `flat()` in `things.ts`.

### R4.7 What the third repaint of the fourth list taught

- **A step's distance at noon.** `clay.pit` to `clay.dk` reads in the sheet as one step and at noon as cream on mauve:
  in lumps of four to twelve texels over two fifths of the tile it was camouflage. Kept to crumbs of one to four texels
  standing apart, under a sixth of the tile, the same two steps read as soil. Neither a warm step of near the same
  lightness (`timber.dk`, orange at noon) nor `straw.dk` (mustard) nor the ground a step up (`clay.dk`, which read as
  sand) did better. Relief of one height on the ground's own colour does not show from eye height at noon.
- **`cairn_base` is `wardstone`**, texel for texel: the play plan (A.2, and a test) has the base whole and unremarkable
  from outside until the eighth is killed, so the critics' "two things, one drawing" is the design there; what they
  rightly found was the wardstone's short course jointed every two or three texels, now ashlar in a tall and a short
  course with drafted margins. Moss on bricks grows along the bed joints in runs of its own place and length, not as a
  tuft at a joint.
- **Made things are drawn as what they are**: gold as one cast block with a bevel (no grain), lumenite as cut gems in
  an iron setting (not gems in rock), the anvil's top as horn, face and holes, a great stone as the socket its charge
  sat in and the cut to the worn corner. A slot and a diagonal cut on one face read as the numeral 7; watch for letters.
- **Crystal** reads as crystal in a few large facets, each one step, with a lit ridge and a dark crease inside the tile;
  a large lit facet at full glow read as glare, so lit facets glow at 0.3 and the ridge at 1.

### R4.8 What the fourth repaint of the fourth list taught

- **Common rock is quiet.** `stone`'s quiet variants are the plain shade step with a few round lumps of two to six
  texels one step either side (at most 8% each, so each variant still spans 25 of L*), nothing two steps off, and no
  heights: single lit chips and pits, and relief on every lump, made a cliff salt and pepper at eight strides and a grey
  shimmer at thirty. Lumps grown by random walk came out as snakes and glyphs; lumps cut from small ellipses, kept only
  when they fill most of the box round them, read as pebbles. The patches stay faint by this, which is the price.
- **A country's mark on raw rock is not a tool mark.** Three strokes over a bar read as a grille on every fourteenth
  block of a crags cliff; tool marks belong to dressed stone. The crags' mark is a flat flake face, one step lit, cut
  square on its right, no lip of the lightest step (a lit lip over a dark cut read as a white badge).
- **Two blocks laid at random as one floor** (the eighth kind's floor is glass and deep rock half and half, by the
  world's builder, which drawing does not touch) must stand within one step of each other: black glass two steps under
  deep rock made the block grid the pattern. Glass now sits on `root.2` with ridges of `root.3`.
- **Gear drawings** were made fill-first and closed by a script (scratch only; the maps are written out whole). What
  held: a slot keeps one outline and the tiers differ in size, grip, hem and ornament, chosen so no two masks share
  more than 85%. Spades are an upright blade with square shoulders and a straight dark edge on a socket and a leaning
  haft (a blade turned 45 degrees is a diamond and reads as a gem); bows are one upper limb mirrored across the
  anti-diagonal with a salt string on a pure diagonal; totems keep the crossed bones whole and vary the bones' angle and
  the billet, as the bones' mask outweighs any billet; a mantle is a cape open down the front on its dark lining, since a
  yoke with a neck hole read as a pot.

### R4.9 What the fifth repaint of the fourth list taught

- **Block icons are shaded by face, not by step.** Stepping each texel one and two steps down its ramp clamped at the
  dark end, so soil, bark and the root came out with two sides of one colour and a near-black cube; the cold `root.4`
  rim laid round them to rescue it drew a blue frame on warm wood. The renderer (`things.ts`) now lays the top as
  painted (a step lighter when its commonest colour is under 80, never onto a step over 125, so deep rock stays dark),
  multiplies the left face by 0.8 and the right by 0.62, raises a top painted darker than its sides until it is not,
  and lifts a cube whose mean is still under 60. The 0.8 and 0.62 shades are the one place an icon holds a colour that
  is not a palette entry. The 2-by-1 texels of the top diamond are the iso cube's own and stay.
- **A face that no window can say is drawn again at seven by seven** (`face7`): each log's whole sawn end, the
  furnace's mouth, a coal seam, the ashlar courses. A bench whose top only changed colour stands its remains on its
  top (`topper`), breaking the cube's outline.
- **Draw what the shown name says.** Six trinkets and remains were drawn from their keys (a sigil, a crown, a warden):
  the Knuckle Band is four rings on a bar, the Wrist Scale a scale on a strap, the Shell a coiled shell, the Guhamāt
  Cap a piece of cap with young caps on it, Kankāl's remains a spine and ribs, the Dressed Plate a tooled slab.
- **A metal's make is in its steps as much as its outline.** The eclipse set on `sh` and `dk` was near-black on a
  slot; a step up with wine-dark lees veins (`rose.dk`) reads as the violet iron. The lumenite set on `lt` and `cyan.lt`
  flats was the loudest block on the sheet; on `lumen.sh` and `cyan.dk` with one bright cleaved facet it is a gem.
- **Lit leaves take the dark of a near-grey ramp.** The island tree's leaves give light, and lit full the snow ramp's
  blue steps were plastic sky-blue with royal-blue holes; iron greys with snow-lit tips read silver. The `rift` ramp
  lost two fifths of its chroma for the island undersides.
- **A dark ground takes no chips of a far lighter step.** The root's plates put one lit blob on every block; `root.4`
  chips on `root.2` read as salt. Crushed fibre in `root.3` and `root.1` lumps, with two `root.0` pits, does neither.

### R4.10 What the sixth repaint of the fourth list taught

- **Crumbs from a short list of shapes.** Lumps grown or cut at random came out as bars (a 3 by 1 crumb, turned, stripes a
  field) and pluses. The quiet grain of dirt, sand, snow, the sandstone top, the deep rock, the island soil and the ice
  is now cut from a fixed set: one texel, two, an ell of three, a square of four, and blocks of five to twelve with their
  corners off; never a run of three in a line and never a cross.
- **Both ends of a tile are rare.** The lightest and the darkest step each hold at most 8%, so a group that is darker
  overall gets there by more of the step next to the ground, and the far step stays a texel at the heart of the larger
  lumps. Where that far texel is near black beside its lump (root.1 in root.2) it does not read; where it stands off
  (snow.sh in snow.face, a salt chip on sand) it reads as one dot a lump and is left out, and the variant finds its
  range another way (the lit step in the sun's crust on the snow, the dip's wall toward the light in shade).
- **A dark ground takes its range from the dark end.** The deep rock's lit chips of iron.face read as salt; one
  root.1 texel inside each weathered lump gives the range and is not seen.
- **Strata belong to a group.** A side whose beds lay at one set of rows in every variant ruled a cliff like a page;
  each tone group of `sandstone` now lays its beds at its own rows, so inside a patch they run on across every seam and
  step only along a patch's ragged edge.
- **Rubble on the shade step.** Stones on the face step read near white at noon and the joints drew a tiled floor; a
  step down, with the joint on one side only, it is grey rubble and its tone groups show from 34 blocks up.
- **Cells that wrap.** Plates, stones and crust cut as cells of a pattern that wraps on the tile run on across the
  block's edge, and a variant with its own cells breaks the lattice that one plate a block with a dark heart drew.
- **Water and ice.** The water tint of the fourteen living countries keeps its hue and lightness and loses its chroma
  above 20 to 0.55 (`src/data/biomes.ts`); the tile is broad rounded swells, never flipped. Ice is on the snow ramp a
  step under the snow: on the aether it was the most saturated tile, on the snow's own steps a frozen lake read as a
  snowfield.
- **A mark that reads as a face or a jewel is no mark.** A crescent on a cloud read as an eyebrow, a round lit stone as
  a pearl, a forked crack as a letter Y. The cloud has no mark (a grouped tile may have no rare variant); the island
  soil holds a slab with a straight lit top; the ice's crack runs jagged across the sheet.
- **The rift ramp lost a further two fifths of its chroma** (to about a third of its first): the island soil at noon
  still read lavender on a cliff of turf sides. It is a grey with a violet cast now.
- **A path has no ruts.** It turns, and lies every way in the world; it is packed earth a step paler than the soil with
  loose crumbs on it and a boot print for its mark.

### R4.11 What the checker's fields taught

- **A patch must be big enough in tone to see.** With the step beside the ground held to about 8% in every group (R4.8),
  the groups of `stone` spanned 1.6 of L*, `deepstone` 0.9 and `dirt` 2.4, and from 34 blocks up the ground was one
  even speckle. The 8% of section 10.2 binds only the lightest and darkest steps a variant holds: the steps one either
  side of the ground may cover much more, so long as the far step is a texel or two inside them. `stone` and
  `deepstone` now take the step under the ground from 2% in group 0 to 28% in group 3, in two to five soft ellipses of
  8 to 24 texels that wrap across the edge, with the far step on the shaded margin of the largest (never at a lump's
  heart, where it read as an eye) and the lit chips as ells and squares of three or four (dashes of two read as
  confetti at noon); `dirt` its dry crumbs from 22% to 3%. The groups now span 5 to 6 of L* and the patches show from
  above, as the grass's 4.5 did.
- **Strata are not rows.** Beds laid at the same rows in every variant of a group still ruled a cliff at every block
  row inside a patch. `sandstone`'s side is round grain with its bedding a band where the darker grain crowds, at its own
  height in every variant, and it no longer mirrors.
- **Pools, not branches.** Damp ground drawn as branching patches, turned, wove `mud` like cloth from above; round soft
  pools in four groups read as wet ground.
- **A triad must be found.** Three dark texels on a pale scale could not be picked out on the teal cap; three glowing
  spores two texels square on its dark skin can, at night and in the hollow.
- **Noon grass.** The living countries' grass kept 68% of its tint's chroma and 90% of its lightness and turned 8 degrees
  toward green (the desert's and savanna's keep their hue); the meadow at noon is a mid green, not lime.
- **Every icon keeps the outline.** The outline test covers all icons, not only gear: five trinkets and remains ran onto
  the tile's outer ring and the water drop had one open texel.

### R4.12 What the second checker taught

- **A field shows what its own place holds.** The shader reads a block's position modulo 1024, so the texshot field
  (x 3968 to 4032, z 3930 to 4010) is x 896 to 960 to the noise. There `stone` with four groups fell 73% in group 0 and
  `deepstone` 80%: from 34 blocks up the view held one patch, and no change of grain could show another. Common rock
  now has **six groups of two**, so the same noise is cut in narrower bands and a 40-block view crosses several.
- **Groups by how thick the lumps lie.** The groups of `stone`, `deepstone` and `mud` are told apart as `dirt`'s are:
  by the share of small lumps (two to seven texels, never larger) of the step above and below the ground. `stone` runs
  from 30% lit lumps (stone.face, a stone.lt chip at the lit corner of the larger) to 32% dark (stone.dk, stone.pit
  on the shaded edge); `deepstone`, whose lit step may hold only 8%, from 7% iron.dk to 31% root.2. Larger soft areas
  (R4.11) put one blob in every block and averaged out from above. Judge it by blurring the top40 picture: the
  patches must be there when the speckle is gone.
- **Mud is pools at the scale of a patch.** Four groups from ground drying to a crust (14% clay.dk flakes with a clay.sh
  glint) to ground lying wet (34% straw.pit with a texel of the lees' umbra.pit at the lip of the larger pools); the
  wet patches are the pools. Its rare mark, one in fourteen, is the swamp's bog pearl, on umbra.face with an
  umbra.lt glint and umbra.pit shade: umbra.sh and umbra.dk are the mud's own lightness and could not be seen.
- **A mark on a glowing tile needs the darkest step round it.** A spire drawn in the crystal's shade step was swallowed
  by the glow of the blades and needles; outlined in the darkest step and widened to seven texels at its root it
  reads at four strides on every turn. The hollows' triad on the lamp fungus is three umbra.dk spores two texels
  square, as on the teal cap; on the glowing shroom's pale cap it is three texels of lumen.dk in the triad's figure.
- **A tinted tile is judged tinted.** The jungle's water drop in `kapok_leaves` (rare) and `fern` is untinted
  turf.hi over tinted leaves: invisible in an untinted render, plain under the jungle's foliage tint.

---

## 0. What is wrong now

Pictures of the game as it stood at b3a69cf were taken headless: the gallery (`?gallery=tiles&scale=4`, `?gallery=icons`) and the plains, desert, crags, taiga shore, bloomvale, a jungle cut and the hollow. Every tile today is painted at page start by a formula seeded by its name: value noise thresholded into a ramp, Worley cells, distance rings, a per-texel random tone. A formula has no idea what the material is, so it paints the same kind of mark everywhere, at an even density, and the same picture repeats on every block. These are the worst ten, as they look at pixel level.

1. **`stone`.** A flat pale field with three identical "shelf" marks (a light dash over a dark dash, three texels long) at the same three places in every block. Nothing in it is a joint, though the bible says common rock is jointed finer than a stride. On the crags cliff the dashes stand in lockstep rows a block apart, so the cliff reads as dashed wallpaper, not rock.
2. **`grass_top`.** Grey value noise multiplied by the plains tint: soft one-hue blobs and a darker swirl that is a contour line of the noise. It has no blade, no clump, no bare patch. The swirl falls on the same spot in every block, so a meadow seen from eye height is a green carpet with a faint regular watermark.
3. **`dirt`** (and **`grass_side`** under its fringe). Three-tone blotches with single light texels peppered at an even spacing. No clod, no stone, no root has a form. The grass fringe is a straight band two texels deep with square dips at fixed columns: a row of grass blocks shows one crenellated ribbon from end to end.
4. **`sand`.** A near-flat beige with sparse lighter blobs and lone dots; at range in the desert it is a flat colour carrying a faint lattice where the mirrored repeats meet. Nothing in it says the stone was eaten to grit.
5. **`cobble`.** Worley cells all of one size, each lit on the same corner, each ringed by the same dark tone. It reads as a diagram of cells, not as rubble broken along joints, and the cells cut at the tile edge show the block grid.
6. **`oak_leaves`** (the same painter for every leaf). An even speckle of four greys with dark "branch" blots placed by the formula; at ten blocks the canopy is a flat tinted mass, and the blots line up block to block.
7. **Log ends** (`oak_log_top`, `pine_log_top`, `kapok_log_top`, `rose_log_top`, ...). Perfect concentric rings drawn from a distance formula inside a square frame, 32 to 40 colours each. In the 2 by 2 repeat four framed targets sit side by side; no sawn end of a tree has a square border.
8. **`cactus`** (73 colours), **`bedroll_top`** (108), **`guestbed_top`**, **`iron_block`**: a random tone per texel. That is literally noise painted on, and it shimmers under mips.
9. **`crystal_violet`** (and the other crystals). Voronoi facets in saturated purples that the interface palette has no home for (mean distance 34 from the nearest kit colour), every texel glowing. It reads as a screen effect, and in the fungal cavern picture the violet glow drowns everything round it.
10. **`water`.** A near-white Worley web multiplied by the biome blue: one formula's caustic net on every block of every sea, the same net in the hollow's pools.

And across all of them: 2874 colours where the interface uses 49; only a quarter of the atlas within reach of a kit colour; bricks with a random tone per brick (`stone_bricks` 84 colours, `bricks` 88); every station and altar face glowing whether or not it is a light; 166 generated tier icons that are a handful of template shapes recoloured, which the interface's direction forbids outright ("no thing is another's picture in other tones").

---

## 1. Stance

These tiles are drawn by a hand, one texel at a time, for this ground. Each one starts from what the material is in the world bible and what happened to it: stone that parts along even joints, sand that is rock with the firmness eaten out, oak that was never cleared, snow that has never melted, the black wood of the root. A tile shows the material's own marks at the size a 16 by 16 block allows, in the same palette as the interface, lit from the same top left, so that a slot in the inventory and the ground under the player read as one made thing.

They are not noise, not a formula's texture, not a photograph, not another game's tiles, and not decoration. Rules a painter can check on their own picture:

1. **Every texel is written in the map.** Nothing is filled by a random number, a noise function, a gradient or a blur. Code may only copy, mirror and turn what is written.
2. **Palette only.** Every texel is a step from section 2 (or `.`, no texel, in a cut-out tile). No hex value appears in a family file.
3. **At most seven entries per tile**, from at most three ramps, and at most five steps of any one ramp.
4. **One ground tone covers at least 40% of the tile.** Marks sit on it; the material reads before the marks do.
5. **Every mark is something the material has** (a joint, a clod, a knot, a needle, a bite of the sand kinds). If the painter cannot say in one plain sentence what a mark is, it goes.
6. **No mark repeats inside the tile at a regular spacing**: no two marks of the same shape in one variant closer than six texels, no row or column of marks at even intervals, unless the material is laid that way (boards, brick courses, strata).
7. **No orphan texels.** A lone texel two or more steps away from all eight neighbours is noise. One step away is a fleck and is allowed.
8. **No pillow shading.** A shape is not darkened all round its rim and lit in its middle. Form comes from a plane (one side lighter than the other), from relief (section 5), or from a lit lip and a shadowed lip on opposite sides.
9. **Original.** Nothing is copied or traced, from memory or otherwise, from another game's tiles. Design each tile from the material; if a tile comes out looking like a famous tile, change its marks until it does not.
10. **Glow only where there is light.** Section 7 lists the tiles that may glow. No other tile has a glowing texel.

---

## 2. The palette

One table for the world and the interface. It is the kit's 49 colours (`src/ui/kit/palette.ts`, `DIRECTION.md` section 2), unchanged, plus nineteen world ramps the kit lacks. The kit's values are never changed and no tone is slipped inside a kit ramp. `blood.pit`, `grit.lt` and `grit.dk` are reserved by the interface for one use each and no tile or icon uses them.

### 2.1 The kit colours the world uses

| Ramp (kit) | Steps, light to dark | Used by |
| --- | --- | --- |
| `root` | `root.4` #8b92a8, `root.3` #454a5e, `root.2` #2a2d3c, `root.1` #191b26, `root.0` #0c0d13 | the root (`bedrock`), deep rock, black glass, nightglass, the ring of `forge5`, coal, the crack overlays; `root.0` is the outline of every icon |
| `clay` | `salt` #f7f2e3, `clay.lt` #e3d7ba, `clay.face` #c9b896, `clay.sh` #a68d6e, `clay.dk` #7d6756, `clay.pit` #4f403c | sand, sandstone, bone, salt crust, pale end grain, pale boards, hide, the clay pot; `clay.sh`/`clay.dk`/`clay.pit` in soil, `clay.dk`/`clay.pit` in mud |
| `timber` | `timber.hi` #f0c98d, `timber.lt` #d7a265, `timber.face` #b98049, `timber.sh` #8f5a36, `timber.dk` #663d2c, `timber.pit` #402625 | oak and kapok boards and end grain, the damp texels and pores of soil (`dk`, `pit` only), bark, hafts, chests, doors, benches |
| `stone` | `stone.hi` #e4e8dc, `stone.lt` #c3cab9, `stone.face` #9da695, `stone.sh` #6f7a76, `stone.dk` #4e585d, `stone.pit` #323844 | common rock, rubble, the first comers' dressed stone and bricks, the altars, clay of the shallows, the furnace |
| `ink` | `ink.faded` #5c4c56, `ink` #2b1f2e | pine bark, mud, scoria, charred wood |
| `blood` | `blood.lt` #f2785c, `blood` #c9372f, `blood.dk` #7c1c2b | the red flower, red mushroom, berries, the nest's core, raw meat |
| `ember` | `ember.hi` #ffe08a, `ember.lt` #f7b54a, `ember` #dd7a26, `ember.dk` #8a3a1a | fire, lava, flames in a forge mouth, the yellow flower, amber crystal, sporelamp, the dusk in a gate |
| `growth` | `growth.lt` #b5e36b, `growth` #63ad3c, `growth.dk` #235c34 | icons only (the green of plant remains and herbs); tiles take their greens from `turf`, `pine` and `sap` |
| `arm` | `arm.lt` #8fd3f5, `arm` #3d8fdb, `arm.dk` #28488f | azure crystal, the blue flower, the geode (`mana_ore`) |
| `cyan`, `violet` | `cyan.lt`, `cyan.dk`, `violet.lt`, `violet.dk` | as steps of the `lumen` and `eclipse` ramps below |
| `gilt.dk` | #6b4d08 | as a step of the `gold` ramp |

### 2.2 The world ramps

Each has six steps, `hi lt face sh dk pit` like the kit's slab ramps. A step written in italics is a kit colour taken into the ramp, not a new value.

| Ramp | hi | lt | face | sh | dk | pit | Used by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `turf` | #f1f2dc | #d5dcbc | #b3bf9d | #8e9c80 | #6b7a68 | #4b5752 | every tinted tile: grass top and fringe, tall grass, fern, oak and kapok leaves. Light warm grey-green so the biome tint multiplies it into each country's green |
| `pine` | #a9cf86 | #74a865 | #4b8156 | #2f5f4c | #1f4240 | #14292e | pine needles, flower stems, berry bushes, moss, cactus shade |
| `sap` | #eef5a8 | #c9df7a | #9fc25b | #76994a | #51703f | #344a31 | pale-tree leaves, cactus, reeds, moss light, the heartroot of the tinker bench |
| `blossom` | #fde8ee | #f3bccb | #dc8ea8 | #b46782 | #814762 | #512c46 | the blossom tree: bark, end grain, leaves, boards |
| `snow` | #f5f8fb | #dfe8f1 | #c1d0e2 | #9aaec9 | #7186a8 | #4b5b82 | snow, ice, cloud, the water tile (tinted), glass, star wood, the white flower's shade |
| `iron` | #f3f5f7 | #d3d8df | #a9b1bd | #7c8594 | #545b6a | *`stone.pit`* | iron in every form: blocks, the anvil, bands on chests, lanterns, iron tier icons |
| `gold` | #fff4b4 | #ffd95e | #e8ad2e | #b17b1d | *`gilt.dk`* | #3e2b0d | gold ore, the gold block, gilded bricks, gold icons, coins |
| `lumen` | #e9fffb | #a6f1e9 | *`cyan.lt`* | #2ea4a6 | *`cyan.dk`* | #08333d | `lumenite`, the hollow's cyan growth (glowshroom, frond, teal caps) |
| `cinder` | #ffb27a | #de6f3b | #a7462b | #6d2f25 | #44211f | #261418 | `cinder` ore and metal, the burrower's forge, scoria's warm specks |
| `umbra` | #dccbff | #aa8fe2 | #7c64b6 | #57468a | #3b2f61 | #231c3b | `umbrite`, the hollow's turf (`mycel`), the hollow gate's opening |
| `noct` | #bdf2da | #70cca9 | #3c9c85 | #256d66 | #174949 | #0e2b2f | `noctrium` ore and metal, the second gate's frame |
| `aether` | #f1f8ff | #badcf9 | #7eb7eb | #5087c7 | #355b95 | #233b66 | the islands' metal, star leaves, azure crystal's light side |
| `prism` | #fff1fa | #f7c2e3 | #e28ec6 | #b35e9b | #7b3c6f | #4a2346 | `prism` metal and ore, pale crystal, the islands' crucible |
| `eclipse` | #eadbff | *`violet.lt`* | #8b5edf | *`violet.dk`* | #3b2071 | #1f1340 | `eclipse` ore and metal, violet crystal, the violet caps, the eclipse forge |
| `gloom` | #aac6c8 | #7c9ea4 | #57797f | #3c5760 | #293d48 | #192530 | the hollow's rock (`gloomstone`), the capped fungus stems and boards, the ring of `forge3` |
| `rift` | #f3effa | #d7d0ec | #b9b1d6 | #9187b4 | #685f8c | #433d62 | the islands' rock and soil, the ring of `forge4`, the islands' gate |
| `sky` | #dafff1 | #a0f0d5 | #67d4b8 | #3fa896 | #2a7a73 | #1c4e51 | the islands' turf |
| `brick` | #ec9e7c | #c96a4b | #a64f39 | #7f3b2f | #592a27 | *`timber.pit`* | fired clay brick, pots in icons, iron ore's rust |
| `straw` | #fbeaa9 | #e7cb77 | #c6a751 | #987e3d | #695631 | #403424 | thatch, dry bramble, reeds' dry tips, bedroll fibre, the runeloom's strings, pine boards |

Measured: every new step lies at least 4 (CIE76) from every kit colour except where a kit colour is taken in; steps inside a ramp are 7 to 41 apart, lightness falls monotonically. The swatch picture is kept with the step's working pictures.

The tier metals of the icons take these ramps: wood `timber`, stone `stone`, iron `iron`, `lumenite` `lumen`, `cinder` `cinder`, `umbrite` `umbra`, `noctrium` `noct`, `aether` `aether`, `prism` `prism`, `eclipse` `eclipse`, the Cairn's relics `stone` with `ember.hi`. Gold takes `gold`. The creature and armour colours in `mobs.ts` and `items.ts` move onto these steps in the same pass as the icons.

### 2.3 How a ramp is shaded

- **Hue moves with light.** Lit steps lean toward warm yellow (the sun, and the interface's salt and ember); shadow steps lean toward cold blue-violet (the sky, and the root). The tables above already do it: `turf` goes from hue 63 at `hi` to 155 at `pit`, `timber` from orange to wine, `snow` from neutral to blue. A painter never makes a darker step by adding black or a lighter one by adding white: they take the next step.
- **How many steps.** A tile uses three to five steps of its main ramp. Two-step tiles read as flat; six steps in 256 texels read as noise.
- **Where the extremes sit.** The darkest step used by a tile covers at most 8% of it and sits only where light cannot reach: the bottom of a joint, between two boards, under a lip, inside a pore. The lightest covers at most 8% and sits only on a lip, an edge or a facet that faces up or (on tiles that never turn) up and left. `hi` and `pit` of one ramp never touch.
- **Value range.** The lightest and darkest steps a tile uses are at least 25 apart in lightness (L*), so the tile keeps its form at night and in caves; snow, sand and cloud at least 15.
- **Accents.** A second or third ramp enters a tile only as what the material holds (ore in rock, a flower on its stem, iron bands on wood), never to "liven up" a tile.

---

## 3. The pixel map

### 3.1 The format

Each family writes its tiles in one file under `src/render/tex/` (section 9). The engine supplies the types, the palette table of section 2 (`src/render/tex/ramps.ts`, which imports the kit's `palette.ts`) and the `tile()` helper. A tile is written as rows of characters that index a small palette of its own:

```ts
tile('stone', {
  kind: 'matte',                 // default surface kind of every texel (section 5)
  rot: 'turn',                   // 'turn' | 'mirror' | 'none' (section 4)
  tint: undefined,               // 'grass' | 'foliage' | 'water' for tinted tiles
  pal: {                         // one character to one palette entry; at most seven
    a: 'stone.lt', b: 'stone.face', c: 'stone.sh', d: 'stone.dk',
  },
  v: [                           // variants; v[0] is the one icons and the gallery's first column show
    { px: [ /* 16 rows of 16 characters */ ],
      h:  [ /* 16 rows of 16 digits, optional */ ],
      k:  [ /* 16 rows of 16 kind letters, optional */ ] },
  ],
});
```

- **`px`**, sixteen strings of sixteen characters, top row first, left to right, as the face is seen from outside with the tile upright. `.` is no texel and is allowed only in cut-out tiles. Any other character must be a key of `pal`.
- **`pal`** values are palette names: a kit colour (`'stone.face'`, `'salt'`, `'root.0'`) or a world step (`'turf.lt'`, `'gold.face'`). An entry may be an object instead: `{ c: 'turf.face', tint: true }` marks texels the biome tint multiplies; `{ c: 'ember.hi', glow: 1 }` marks texels that glow at full strength (`glow` 0.25 to 1). Only tiles in section 7's first list may have a `glow` entry, and only tinted tiles a `tint` entry; the build refuses anything else.
- **`h`**, optional, sixteen strings of sixteen digits 0 to 7: the height of each texel. 4 is the face of the block. Higher is nearer the viewer, lower is sunk. Omitted means every texel at 4 (no relief). The engine turns heights into a normal per texel with the edge wrapped, so a tile's relief meets its neighbour's without a seam if its edge rows meet.
- **`k`**, optional, sixteen strings of sixteen kind letters (`m w p t g c l k`, section 5) for tiles whose texels are of more than one kind: the glints of ore in matte rock, the iron bands on a chest. Omitted means every texel is `kind`.
- The engine paints nothing itself. It builds the colour layer from `px` and `pal`, and a second layer of the same size from `h`, `k` and the `glow`/`tint` flags (normal, surface kind, glow strength, tint mask). Alpha in the colour layer then means only coverage, which ends the three meanings it has today.

### 3.2 One tile written out in full

`stone`, variant 0. Common rock, jointed finer than a stride: three pieces meet here, one of them a shadowed plane sunk below the others, with a dark pit where two joints cross. It turns freely, so no light direction is painted into it; its form is in the planes and the heights.

```ts
tile('stone', {
  kind: 'matte', rot: 'turn',
  pal: { a: 'stone.lt', b: 'stone.face', c: 'stone.sh', d: 'stone.dk' },
  v: [{
    px: [                       h: [
      'bbbbbcbbbbbbbbbb',         '4444434444444444',
      'bbbbbcbbbbaabbbb',         '4444434444554444',
      'bbbbcbbbbabbbbbb',         '4444344445444444',
      'cccccbbbbbbbbbcb',         '3333344444444434',
      'aabbbcbbbbbbbbcb',         '5544434444444434',
      'abbbbbccbbbbbcbb',         '5444443344444344',
      'bbbbbbbbcddcccbb',         '4444444431133344',
      'bbbbbbbbcccccccc',         '4444444433333333',
      'bbccbbbbcccccccc',         '4433444433333333',
      'bbbbccbccccccccb',         '4444334333333334',
      'bbbbbbdcccccccbb',         '4444441333333344',
      'bbbbbbcccccccbbb',         '4444443333333444',
      'cbbbbbcbcccccbbb',         '3444443433333444',
      'bcbbbcbbbbbbbbab',         '4344434444444454',
      'bbcbcbbbbbbbbbbb',         '4434344444444444',
      'bbbccbbbbbbbbbbb',         '4443344444444444',
    ],                          ],
  }, /* v[1] .. v[3]: three quieter pieces of the same rock */ ],
});
```

What the example obeys: the ground tone `b` covers 58%; the darkest step `d` is 4 texels (1.6%), all inside joints and never on the outer ring; the outer ring uses only `a b c`, the ground tone and its two neighbours; the joint `c` that leaves the right edge on rows 7 and 8 meets the joint entering the left edge on row 3 only by one step, so any neighbour in any turn meets it at most one step apart; no mark shape repeats.

### 3.3 Edges: meeting without a seam or a grid

A field of one block must show neither seams (a line where two tiles disagree) nor a grid (an empty frame round every block, or one blob per block at the same place).

1. **The ring rule, for tiles that turn.** The outer ring (rows 0 and 15, columns 0 and 15) uses only the ground tone and the steps next to it in its ramp. Any two ring texels that can meet across an edge then differ by one step at most, whichever variant and turn the neighbour has.
2. **The ring is not a frame.** The ring carries as many flecks and joint ends as the inside does (count them: within a third either way). A ring of plain ground tone draws the block grid.
3. **Lines may run to the edge only in the neighbouring step.** A joint, a crack, a furrow drawn one step from the ground tone may leave the tile; anything two or more steps away stops at least one texel inside.
4. **Large tonal areas.** A natural tile has at least three areas of twelve or more texels in different steps, irregular, at least one of them reaching the ring. Marks scattered on one flat tone read as sprinkles on wallpaper (this was measured on a 12 by 12 field: see section 10).
5. **Grain tiles (rotation `none` or `mirror`).** Their grain lines (board seams, brick courses, strata, bark furrows) sit at fixed rows or columns that every variant of the tile shares, and cross the edge exactly: the texel in column 15 continues into column 0 of the next block. Boards are 4 texels (four boards) or 5 and 6 (three boards); brick courses are 4 texels. A joint that falls on an edge column (a head joint of a brick, the end of a board) makes the tile `none`: a mirror would double it against its neighbour.
6. **Turf and snow sides.** The fringe (the turf or snow that hangs over the soil) is identical in rows 0 and 1 of every variant, so a row of blocks shows one unbroken lip. Below row 1 each variant hangs its blades or drifts to different lengths, between 1 and 5 texels, with no period shorter than 16.

### 3.4 The light baked into colour

The interface lights everything from the top left, and so do the tiles, as far as a tile's freedom of turning allows. What a painter paints must agree with the relief they give it.

- **`none` tiles** (stations, bricks, boards, made things, anything with writing): light from the top left, one step. Upper and left lips one step lighter than the face, lower and right lips one step darker, a cast shadow at most one texel deep. On a top face "top left" is toward −x, −z in the world, which is a fixed direction, and that is accepted.
- **`mirror` tiles** (bark, strata, turf sides, plants): light from the top only. Upper lips lighter, lower lips darker, left and right the same, since a mirrored copy must still be right.
- **`turn` tiles** (natural ground and stone, leaves, crystals, ores): no light direction in the colour at all. Form comes from planes in different steps, pits in the darkest step, chips in the lightest, and from the heights, which the engine lights from the real sun.
- Heights agree with colour: a texel painted as a lit lip is higher than the face beside it, a pit is lower. Never paint a bump and give it a hollow's height.

### 3.5 Cut-out and see-through tiles

- **Leaves** (`oak_leaves`, `pine_leaves`, `pale_leaves`, `kapok_leaves`, `rose_leaves`, `star_leaves`): holes `.` cover 15 to 30% of the tile, in clusters of 1 to 4 texels, never a hole wider than 2 texels on the ring. A leaf mass is drawn as clumps of 5 to 12 texels with a lit step on the crown of each clump (on a turning tile: the crown of the clump, not its top-left side) and the darkest step in the gaps between clumps.
- **Cross plants** (grass, fern, flowers, bushes, mushrooms, reeds, the torch, fire, the frond): the stem stands on row 15 within columns 5 to 10; nothing touches columns 0 and 15; at least half the rows have a texel; a plant's silhouette is readable as that plant from its outline alone. Rotation `mirror`.
- **Glass**: the frame is 1 texel of the snow ramp on the ring with corners in a darker step; the pane is `.` except 3 to 6 texels of `snow.hi` in one or two short diagonal streaks. No glint pattern repeats on the same spot of two variants.
- **Ice and the gate openings** are see-through (blended). Their alpha is set per tile by the engine (ice 0.8, openings 0.75), not per texel; the painter paints them opaque.
- **The crack overlays** `crack0` to `crack7` are cut-outs in `root.0`: stage n has about 12 + 14 n texels of crack in branching lines from the centre, each stage containing the one before.

### 3.6 Tinted tiles

The biome tint multiplies a tinted texel. So a tinted texel is painted only in the `turf` ramp (or `snow` for water), and its entry is marked `tint: true`. The ramp is a light warm grey-green, so the plains tint (#86c653) turns `turf.face` into a mid grass green, the swamp's into a dull olive, and the hue shift of the ramp survives the multiply. Untinted accents on a tinted tile (a soil speck under the grass, a flower's petal) are ordinary entries and are not multiplied. The gallery and the icons tint with the plains values, as the world does on the plains.

---

## 4. Variants and rotation

### 4.1 How many variants

| Kind of tile | Variants |
| --- | ---: |
| Natural tops that cover the ground (`grass_top`, `dirt`, `sand`, `snow`, `stone`, `gloomstone`, `mycel_top`, `skyturf_top`, `riftstone`) | 4 |
| Other natural rock and soil, turf and snow sides, logs' bark, leaves, ores | 3 |
| Boards, bricks, log ends, crystal, caps, small plants, the rarer grounds | 2 |
| Stations, altars, frames, metal blocks, flowers, lamps, overlays, water, lava, anything built once | 1 |

The exact count of each tile is in section 9. Rules for a set of variants:

- **One loud, three quiet.** The loudest mark of a tile (a big pebble, a knot, a shadowed plane) is in at most one variant of four (one of three, one of two). The others carry the same material more quietly. That loud variant is the one the shader picks for one cell in four at random, so the eye never finds a rhythm in it.
- **Same tile, different picture.** Variants share the palette, the ground tone, the ring rule and the grain lines. They differ in where the marks are: no mark of variant 1 sits within three texels of the same mark's place in variant 0.
- **Country variants.** Four shared ground tops also carry, besides their own variants, one marked variant per country that uses them (section 6): `grass_top` for seven green countries, `sand` for three, `snow` for three, `stone` for two. A marked variant is a quiet variant with the country's mark drawn into it once.

### 4.2 Which tiles turn

| Rotation | Meaning | Who |
| --- | --- | --- |
| `turn` | any of four quarter-turns, and mirrored, on every face | anything with no grain, no top and no writing: natural rock and soil, clay, mud, ores, crystal, leaves, caps, the hollow's and the islands' grounds, the nest |
| `mirror` | left-right flip only | anything with a grain or an up: bark, strata (`deepstone`, `sandstone`), the root's grain (`bedrock`), sand ripples and snow drifts (one wind lays them all one way), gravel (each pebble lit from above), the moss stone (moss lies on the lips under its bed), turf and snow sides, thatch, cross plants, the torch, the lantern, fire |
| `none` | never changes | log ends and the fungus stem's cut end (one sawn end with its rim, Round 4), boards, bricks, every made block, every station face, altars, frames, doors, chests, metal blocks, the gate openings, lava (it moves on its own; water turns, since its two drifting copies are each picked per cell) |

A turn on a side face is allowed for `turn` tiles: stone has no up. Writing, mouths, rows and anything a viewer would see upside down are `none`.

### 4.3 How the mesher and shader pick them

- The variants of one tile are consecutive layers of the atlas. Layer numbers are not keys (blocks store ids, not layers), so the atlas order is rebuilt; tile names stay as they are.
- A table beside `T_VARY`, one entry per block face, holds the variant count (1 to 4), the rotation (`turn`, `mirror`, `none`) and whether the tile has country variants. It rides in the free bits of the vertex flags (`aPos.w` bits 9 to 15) and is constant over a block face, so greedy merging is untouched. For a tile with country variants the mesher also writes the column's country into those bits from the biome it already reads for tints; this splits merged quads only where two countries meet.
- The fragment shader picks per cell, as it mirrors today: `hash(cell)` gives the variant (the loud variant at one in four), a second hash the turn and the mirror where allowed, and one cell in fourteen of a tile with country variants takes the country's marked variant instead. The texel position and its derivatives are turned with the picture, and the relief normal with them by exactly the inverse (section 5).
- Icons, the held block and drops always use variant 0, unturned, so the inventory never flickers.
- **Test.** A 12 by 12 field of one block, from 40 blocks up and from eye height, under a low sun: no repeat can be found by eye and no grid of frames or of blobs shows. The same with the field on a wall.
- **Budget.** With every variant and country variant in section 9, the atlas has about 340 layers. The engine checks `MAX_ARRAY_TEXTURE_LAYERS` at start (2048 on every GPU this game runs on, 256 guaranteed by WebGL2) and falls back to variant 0 of every tile below the count it needs. The mesher's 10-bit layer field holds 1023.

---

## 5. Relief and specular

### 5.1 The surface kinds

Every texel has one kind (the tile's `kind`, or the letter in its `k` row). The kind sets how deep its heights read and how it answers the sun.

| Kind | Letter | What | Relief per height step (texels) | Specular strength | Tightness (Blinn) |
| --- | --- | --- | ---: | ---: | ---: |
| matte earth | `m` | soil, sand, dry rock, rubble, wood, bark, boards, straw, snow, cloud, turf, mycel | 0.35 | 0.03 | 6 |
| wet | `w` | mud, clay of the shallows, the water tile's own pass, gel | 0.20 | 0.35 | 40 |
| polished stone | `p` | the first comers' dressed faces: bricks, wardstone, altars, sandstone bricks | 0.25 | 0.20 | 28 |
| metal | `t` | iron, gold, the anvil, ore metal, bands and nails, frames of metal | 0.20 | 0.55, coloured by the texel | 60 |
| glass | `g` | glass, ice, nightglass, ash glass, glassed stone | 0 | 0.70 | 140 |
| crystal | `c` | standing crystal, gems in ore, the lumenite block's gems | 0.50 | 0.60 | 90 |
| leaf | `l` | leaves, grass blades, fronds, cactus skin | 0.30 | 0.10 | 14 |
| cloth | `k` | bedroll, beds, hide | 0.15 | 0 | none |

Rules:

- **Depth.** Heights run 0 to 7 around the face at 4. A painter keeps neighbouring texels within 2 steps of each other except at a crystal facet or the edge of a sunk joint; within 3 there. Relief deeper than that reads as a hole in the block.
- **What never shines.** Soil, sand, snow, wood, bark, boards, straw, turf, mycel, cloud, cloth, ash and every cut-out plant except leaf wax. Lava and fire glow and do not shine. Water keeps its own shader.
- **Specular only from the sky.** Highlights come from the sun (and the moon at an eighth of the sun) times the shadow and the sky light at the texel; none from block light. In caves and in the hollow, where the sky light is nothing, nothing shines, which keeps glow the only bright thing there.
- **Below the bloom.** Specular is clamped so that a lit texel plus its highlight never passes the bloom threshold. Shine never blooms; only glow does (section 7).
- **Readable at night and in caves.** The relief normal also bends the fixed face shade by up to 12%, and the block light by up to 30% toward the side its torch stands on (the way the smooth block light grows across the face, leaning out of it), so bumps show by torchlight and their lit side faces the flame. Every tile must also read with relief off: section 10 checks it flat.
- **Range.** Relief and specular fade out between 16 and 32 blocks (or from the second mip) and are skipped on cut-out foliage past 16, so the cost stays inside the budget: the chunk fragment pass may grow by at most 1 ms at 1280 by 720 on medium and on high (measured before at 5.6 and 4.3 ms).

### 5.2 Turned and mirrored relief

The engine transforms each texel's normal by exactly the inverse of what was done to its position (mirror, turn), then through the face's tangent frame (faces ±x: tangent +z, bitangent −y; ±y: +x, +z; ±z: +x, −y). Cross plants keep the up normal. A painter does not think about any of this: they paint heights as they see the tile upright. The engine builder tests it on a 3 by 3 by 3 cube of `stone` under a low sun from four sides before anything else; bumps lit from below on any face mean a sign is wrong.

---

## 6. Motifs

Each country and each of the two far places has one small mark that repeats in its own tiles. A mark is never an ornament. It is a thing the country's ground really shows, for the cause the bible gives that country, drawn at the size of a few texels. A walker who sees the mark learns something true about where they are. Where two places share a mark, it is because they share the cause.

The mark is drawn in the host tile's own ramp unless the line says otherwise: `#` is a texel of the mark, `.` is the host tile untouched. "Pressed" marks are one or two steps darker than the ground tone and lie lower in `h`; "standing" marks are lighter and higher.

**`ocean` (Samudda): a flint flake.** The sea floor is sand, clay and gravel, and there is flint in the gravel (03). Five texels, standing, `stone.sh` with one `stone.hi` edge. In `gravel`, and in the ocean's marked `sand` (the sea floor).
```
. # #
# # .
# . .
```

**`beach` (Vela): a salt cube.** Salt is dried in pans cut in the shore sandstone (03, 06.3). Six texels: `salt`, `clay.lt`, `clay.sh`. In `salt_crust`, `sandstone_top`, and the beach's marked `sand`.
```
W L .
L L S
. S .
```

**`plains` (Yavas): a cloven hoof print.** The flocks still graze it, and their grazing holds it open (03). Four texels, pressed: the two toes of a woolback's hoof. In the plains' marked `grass_top` and in `path_top` (flocks walk the village paths).
```
# . #
# . #
```

**`palewood` (Davalavan): a winged seed.** The pale tree is the first to seed into open ground (03). Four texels, standing, `clay.lt` wing with a `clay.dk` seed. In `pale_leaves` (seed clusters) and the palewood's marked `grass_top` (fallen seed).
```
# . #
. # .
. # .
```

**`forest` (Vana): a fallen oak leaf.** Old oak wood, never cleared or given up longest ago (03). Six texels, standing, in a dry step (`timber.sh` on the floor, a darker turf step in the canopy): the lobed leaf. In `oak_leaves`, `moss_stone` (the killing floor of the first stone is built of this country's stuff), and the forest's marked `grass_top`.
```
# . #
# # #
. # .
```

**`bloomvale` (Kusum) and `rift` (the island meadow): the island flower.** Bloomvale is where island growth took, carried home on feet through the first comers' gates (03); the flower is the island's. Five texels: four petals and a heart, `salt` or `arm.lt` petals round an `ember.hi` heart. In `flower_white`, `flower_blue`, `rose_leaves`, the bloomvale's marked `grass_top`, `skyturf_top`, `skyturf_side` and `star_leaves`.
```
. # .
# o #
. # .
```

**`swamp` (Panka): a bog pearl.** Lees that lies in mud sets as it does in rock, and the lurker swallows it with the mud (03). Four texels, standing, `umbra.sh` and `umbra.dk` with one `salt` glint. In `mud` and the swamp's marked `grass_top`.
```
o #
# #
```

**`taiga` (Tusāravan): a hanging needle tuft.** Cold pine wood (03). Three texels, the V of needles hanging from a twig. In `pine_leaves`, `pine_log` (the bark plates break in the same chevron), `pine_planks` (in one knot), and the taiga's marked `snow` (needles fallen on snow).
```
# . #
. # .
```

**`tundra` (Hima): a wind-cut ridge.** Snow that has lain and never melted is packed and carved (03). Five texels, standing: the crest in `snow.hi` over its shade. In `snowy_side`, `snow_prints`, and the tundra's marked `snow`.
```
. . # #
# # # .
```

**`desert` (Marudesha): a bite of the sand kinds.** Sand is rock with the firmness eaten out where the sand kinds feed in the open (03). Four texels, pressed: the crescent left where a piece of stone was eaten. In `sandstone` (bites in the faces) and the desert's marked `sand`.
```
# . . #
. # # .
```

**`savanna` (Kāsa): an axe notch.** The tree of the wet wood stands thin here because it has been cut for fuel as long as fires have burned on the sand (03). Four texels: a diagonal cut showing paler wood (`timber.lt`). In `kapok_log`, `kapok_planks`, `charred_planks`, and the savanna's marked `grass_top` (a chip on the ground).
```
# o .
. # .
. . #
```
(three texels of the cut on the diagonal in `timber.lt`, and `o` one `timber.hi` texel on the cut's lit side).

**`jungle` (Aranna): a drop of water.** Heat and water (03). Five texels, standing: a drop with its lit top, `turf.hi` on leaves, `snow.lt` on soil. In `kapok_leaves`, `fern`, and the jungle's marked `grass_top`.
```
. #
# #
# #
```

**`crags` (Pabbat): tooling.** Ward housings need hard stone, and the first comers dressed a great deal of it here (03); hard stone moves from the heights to wherever stone was dressed (03.8). Three strokes, pressed, one texel each with a gap: the chisel marks on dressed stone. In every face of the first comers' dressed hard stone (`stone_bricks`, `mossy_bricks`, `wardstone`, `cairn_base`, the altars) and in the crags' marked `stone` (a quarry face). So the mark of the crags is on every great stone in the world, because the stone came from there.
```
# . # . #
```

**`peaks` (Sānu): rime in a joint.** Above the snow: snow over stone (03). Three texels of `snow.hi` lodged in a joint. In the peaks' marked `stone` and the peaks' marked `snow`.
```
# .
# #
```

**`hollows` (the fungal country) and the fungal caverns: a spore triad.** Fungus grows on everything that dies there, and nothing is ever boiled down or burned (03.4); the same turf came through the gates into the deep rock (03.3). Three texels, `lumen.lt` on dark, `umbra.dk` on light: spores settled. In `mycel_top`, `mycel_side`, `gloomstone`, `gloom_stem`, `gloom_stem_top`, `gloom_planks`, both caps, `sporelamp`, `glowshroom`.
```
. # .
# . #
```

**`hollows_crystal` and the crystal caverns: a spire.** Crystal is old lees that lay uneaten and grew outward as it set (03, 06.3); the caverns of the living ground are the same and younger. Four texels, standing: a spire with its lit face. In `crystal_cyan`, `crystal_violet`, `crystal_amber`, `noctrium_ore`.
```
. # .
# # #
```

**`rift_shards`: a bitten spire.** The kinds of the islands feed on the crystal, and some spires are eaten down to stumps (03.5). Five texels: a spire whose tip is gone. In `prism_crystal` and `prismite_ore`.
```
# . #
# # #
```

The deep rock, the molten rock and the ores of the living ground lie under every country alike (03.1) and carry no country's mark. The village stuff (bricks, thatch, boards) carries none either: villages were raised by one people in seven countries of what the country had.

---

## 7. Glow

Glow is kept for things that are light. A glowing texel is marked in its tile's palette (`glow`), adds its own colour four times over to the lit colour, and is the only thing in the world that blooms.

**These glow, and only these.** Each glows on the texels named, never the whole face unless said.

| Tile | What glows | Why (bible) |
| --- | --- | --- |
| `lava` | the whole tile, breathing | the molten rock |
| `torch`, `great_fire` | the flame texels | fire |
| `lantern` | the lamp window | a lamp |
| `furnace_front_lit` | the fire in the mouth | a forge still has a fire in it (06.4) |
| `emberforge_front`, `voidkiln_front`, `crucible_front`, `eclforge_front` | the fire in the mouth only | the same |
| `mana_ore` | the geode's crystal texels | a geode gives the light of crystal (06.3) |
| `lumenite_ore`, `lumenite_block` | the gem texels only | a clear gem with a cold light (06.2) |
| `eclipsium_ore` | the lees texels set through the iron | a violet light (06.2) |
| `crystal_cyan`, `crystal_violet`, `crystal_amber`, `prism_crystal` | the lit faces of each spire at full, the shade faces at a quarter | standing crystal gives light (06.3) |
| `glowshroom`, `lumen_frond`, `gloomcap_teal`, `gloomcap_violet` | the lit growth: the caps' spots, the frond's tips, the shroom's cap | the hollow's growth (03.4) |
| `sporelamp` | the whole tile but its darkest step | the lamps of the hollow |
| `star_leaves` | the bright leaf texels | the island leaves give light (03.5) |
| `hollow_portal`, `rift_portal` | the whole opening at a quarter | the far side shows through, and it is lit: the hollow's growth, the islands' dusk |

**These glow today and must stop.** Their glowing texels are repainted as plain colour. The blocks' `light` values in `blocks.ts` are data the server reads and are not touched in this step; that a block still gives light where nothing glows is recorded for a later data change.

| Tile | Glowing today | Repainted as |
| --- | --- | --- |
| `cindrite_ore` | the iron clusters | dull heat colour, `cinder.lt` at most: still warm when cut, no light |
| `umbrite_ore`, `noctrium_ore`, `aetherium_ore`, `prismite_ore` | the metal clusters | metal with specular |
| `storm_block` | the bolt | glassed streaks in `snow` and `arm.lt`, specular |
| `brood_nest` | its red core | `blood.dk` and `blood`, no light |
| `hollow_frame`, `rift_frame` | the rune | a cut line in the frame's darkest step |
| `runeloom_side`, `runeloom_top` | strings and rune | straw strings, a cut line |
| `altar1` to `altar8`, `altar1_top` to `altar8_top` | glyph and ring | the glyph cut into the stone, its groove holding the residue of that kind's lees one step brighter than the stone; the great stones are dark (03.1) |
| `emberforge_side`, `emberforge_top`, `voidkiln_side`, `voidkiln_top`, `crucible_side`, `crucible_top`, `eclforge_side`, `eclforge_top` | vents and portholes | the ring stone and the remains, no fire shown |
| `lumenite_block` | the frame round the gems | only the gems glow |
| `furnace_side`, `furnace_top` and the stations' bottoms (`scoria`, `gloomstone`, `riftstone`, `nightglass`, `oak_planks`, `wardstone`, `cairn_base`) | nothing, but an alpha-0 texel would glow | no `glow` entry is allowed in any of them |

---

## 8. Item icons

One source for the world and the interface. Every drawn icon is a 16 by 16 pixel map in the format of section 3 (no `h`, no `k`), written in the two icon families' files. The game's sheet (`icons.ts`), the held item and drops (`itemModel.ts`, extruded from the same pixels) and the kit (through its `IconSource`, as a `PixelMap`: the kit imports nothing, the game hands the maps in) all read those maps. The kit's 24 stand-in pictures retire.

**Rules for every icon** (they are the interface's, `DIRECTION.md` 3 and 5):

- Palette only, from section 2. No glow, ever: an icon of a light source is drawn bright, not glowing.
- **Outline:** one texel of `root.0` all round the silhouette, written in the map as part of it. Inside the silhouette a line between two parts is the darker step of the nearer part, not `root.0`, unless the parts are separate objects (a gem on a ring).
- **Light from the top left.** Faces that look up or left take `hi`/`lt`; faces that look down or right take `sh`/`dk`. At most three `hi` texels as glints.
- **Size.** The thing fills 12 to 15 texels along its long axis; small things (a seed, a coin, a pearl) 8 to 10, centred.
- **No two things share an outline,** and no thing is another's picture in other tones. Within a template of today (sword, pick, flask, orb, ...) every item changes at least four texels of its silhouette from every other, for a reason in what it is.
- One thing per icon. No background, no frame, no shadow under it.

**Silhouettes by kind.**

- **Tools** (pick, axe, shovel): diagonal, haft from the bottom left to the head at the top right, haft 2 texels wide in the haft's ramp (`lt` and `sh`) inside its outline, head 3 texels at its thickest.
- **Blades:** blade 4 wide on the diagonal, guard and grip 2 wide (the kit's `blade`); a sword's length, guard and point follow its metal.
- **Bows:** the arc from top left to bottom right with the string straight on the inside; limbs differ by tier (a self bow of one stave, a backed bow, a recurve, a composite with horn tips, a crystal-tipped bow).
- **Staves:** the stave on the diagonal with lines cut along it (one darker step every other texel), the metal seat at the head and the crystal on the seat; **totems:** two carved bones crossed over a billet of the metal; **arrows:** the shaft on the diagonal with the tier's head and fletching.
- **Armour:** front view, centred, symmetric about the middle columns. Four styles have their own silhouettes for each slot: the melee plate (helm, chest, legs), the ranged hide (hood, jerkin, legs), the magic cloth (circlet, robe, skirt), the summoner's (mask, mantle, wraps).
- **Bars** (the interface's rule): an ingot with a top face 2 deep and a stamp 3 by 1 on its front, each metal at its own length and height and in its own ramp.
- **Gems and crystal:** facets in three steps with one glint, each gem cut its own way (`lumenite` cleaved flat, `mana_crystal` a spire, `shard` a splinter, `prism_heart` a set cluster). **Raw remains** are drawn as the part they are (a sac with its neck, a slab of gel that sags, a scale, a fang, dust in a heap), never a shaded ball recoloured.
- **Food:** the thing itself; cooked food differs in shape (a crust, a char line, a bone left bare), not only in tone.
- **Draughts:** each its own vessel for what it is: the salve a bound poultice, the tonic a flask, the greater tonic a bigger flask with a seal, the bark draught a bark cup, the flower tea a bowl, the cloud bottle a stoppered bottle with a pale wad.
- **Tier gear.** Each metal changes the make, not only the colour: wood lashed and rough; stone a knapped head bound on; iron forged straight with rivets; `lumenite` cleaved flats and a clear edge; `cinder` heavy and dark with a hot edge in `cinder.lt`; `umbrite` curved hollow-metal; `noctrium` thinner and harder, longer points; `aether` light and long, open work; `prism` crystal set through the metal; `eclipse` violet with lees veins; the Cairn's relics dressed stone with cut lines and `ember.hi`.
- **Block items:** drawn from the block's variant 0 as today's iso cube or flat sprite, but in the palette: the top face as painted, the left face each texel one step darker in its own ramp, the right face two steps darker, then the `root.0` outline round the whole. Plants, torches and doors are their tile with the outline added.

---

## 9. The list

Seven families. Each owns one source file under `src/render/tex/` and is painted by one painter, so tiles that lie side by side in the world are painted by one hand. The engine owns `src/render/tex/ramps.ts` (section 2 as data) and the `tile()` helper; no family edits another family's file.

| Family | File | Holds | Count |
| --- | --- | --- | ---: |
| ground | `src/render/tex/ground.ts` | the surface of the living countries: soils, turf, sand, snow, ice, water, mud and the ground marks of every country | 17 tiles |
| stone | `src/render/tex/stone.ts` | the rock of the living ground from the root up: rock, rubble, deep rock, molten rock, black glass, ores, standing crystal, the crack overlays | 28 tiles |
| wood | `src/render/tex/wood.ts` | the five trees of the living ground (bark, ends, leaves, boards) and every plant that grows on its ground | 35 tiles |
| made | `src/render/tex/made.ts` | everything built: bricks, dressed stone, the altars and the Cairn's base with their broken looks, stations, lamps, beds, doors, chests, metal blocks, gate frames and openings | 73 tiles and 3 broken looks |
| far | `src/render/tex/far.ts` | the hollow and the islands: their rock, turf, soil, timber, growth, ores, crystal and cloud | 25 tiles |
| gear | `src/render/tex/gear.ts` | every tool, weapon, arrow, staff, totem and piece of armour, by tier | 175 icons |
| things | `src/render/tex/things.ts` | every other drawn icon (materials, bars, gems, remains, food, draughts, trinkets, kits) and the block-item renderer for the 124 items drawn from their block's tiles | 100 icons and 124 block icons |

Columns: **ramps** (main ramp first), **kind** (section 5; a second letter is in the `k` row), **var** (variants; `+n` marked country variants), **rot** (`T` turn, `M` mirror, `N` none), **motif** (section 6).

### 9.1 ground (17)

| tile | ramps | kind | var | rot | motif |
| --- | --- | --- | --- | --- | --- |
| `dirt` | clay (pit ground, dk crumbs, sh crown), straw.pit, timber (the rare root) | m | 4 groups of 2 + 2 rare | T | — |
| `grass_top` | turf (tint), timber.dk | l | 4 +7 | T | plains, palewood, forest, bloomvale, swamp, savanna, jungle (marked) |
| `grass_side` | clay and timber as `dirt` (soil), turf (tint fringe) | m l | 3 | M | — |
| `sand` | clay (lt to dk) | m | 4 +3 | M | ocean, beach, desert (marked) |
| `sandstone` | clay (lt to dk) | m | 3 | M | desert |
| `sandstone_top` | clay, straw | m | 3 | T | beach |
| `gravel` | stone, root.3 | m | 3 | M | ocean (each pebble lit on its upper lip and shadowed under, so it mirrors only) |
| `clay` | stone (hi to dk) | w | 2 | T | — |
| `snow` | snow | m | 4 +3 | M | taiga, tundra, peaks (marked) |
| `ice` | snow (lt to pit) | g | 3 groups of 2 + 1 | T | — |
| `mud` | clay (dk, pit), ink, umbra (the pearl) | w | 3 | M | swamp (its water sheets cross the ring in another ramp, so it mirrors only) |
| `snowy_side` | snow (fringe), timber (soil) | m | 3 | M | tundra |
| `water` | snow (tint water) | w | 4 | N | — |
| `path_top` | timber, clay | m | 3 | T | plains |
| `salt_crust` | clay (salt, lt, face, sh) | m | 2 | T | beach |
| `snow_prints` | snow | m | 2 | T | tundra |
| `ash_glass` | root, ink, ember.dk | g | 2 | T | — |

### 9.2 stone (28)

| tile | ramps | kind | var | rot | motif |
| --- | --- | --- | --- | --- | --- |
| `bedrock` | root (3 to 0) | m | 3 | M | — (the black wood of the root: furrowed grain checked across into blocks, no edge marks) |
| `stone` | stone (lt to dk) | m | 4 +2 | T | crags, peaks (marked) |
| `cobble` | stone (hi to dk) | m | 3 | T | — |
| `deepstone` | root (3, 2, 0), stone.pit | m | 3 | M | — |
| `scoria` | clay (sh, dk, pit), ink, cinder.sh | m | 3 | T | — |
| `nightglass` | root (2 to 0), eclipse.pit | g | 2 | T | — |
| `lava` | cinder (pit to sh), ember (glow) | m | 3 groups of 4 + 1 | N | — (wrapping plates, each variant its own; R4.10) |
| `coal_ore` | stone, root.1, ink | m g | 3 | T | — |
| `iron_ore` | stone, brick (rust), iron | m t | 3 | T | — |
| `gold_ore` | stone, gold | m t | 3 | T | — |
| `mana_ore` | stone, arm (glow) | m c | 3 | T | — |
| `lumenite_ore` | root, lumen (glow) | m c | 3 | T | — |
| `cindrite_ore` | root, cinder | m t | 3 | T | — |
| `eclipsium_ore` | root, iron, eclipse (glow) | m t | 3 | T | — |
| `crystal_cyan` | aether, arm.dk (glow) | c | 2 | M | spire (standing columns, so it only mirrors) |
| `crystal_violet` | eclipse (glow) | c | 2 | T | spire |
| `crystal_amber` | ember, gold (glow) | c | 2 | T | spire |
| `moss_stone` | stone, pine, timber.sh (the leaf) | m | 3 | M | forest (moss lies in the bed and on the lips under it, so it mirrors only) |
| `bone_block` | clay (salt, lt, face) | m | 2 | T | — |
| `storm_block` | stone, snow, arm.lt | g | 2 | T | — |
| `crack0` | root.0 (cut-out) | — | 1 | N | — |
| `crack1` | root.0 (cut-out) | — | 1 | N | — |
| `crack2` | root.0 (cut-out) | — | 1 | N | — |
| `crack3` | root.0 (cut-out) | — | 1 | N | — |
| `crack4` | root.0 (cut-out) | — | 1 | N | — |
| `crack5` | root.0 (cut-out) | — | 1 | N | — |
| `crack6` | root.0 (cut-out) | — | 1 | N | — |
| `crack7` | root.0 (cut-out) | — | 1 | N | — |

### 9.3 wood (35)

| tile | ramps | kind | var | rot | motif |
| --- | --- | --- | --- | --- | --- |
| `oak_log` | timber (face to pit) | m | 3 | M | — |
| `oak_log_top` | timber | m | 2 | M | — (the cut is round with bark in the corners, so it mirrors only) |
| `oak_leaves` | turf (tint, cut-out) | l | 3 | T | forest |
| `oak_planks` | timber (hi to dk) | m | 3 | N | — |
| `pine_log` | timber (sh to pit), ink | m | 3 | M | taiga |
| `pine_log_top` | straw, timber | m | 2 | M | — (round cut, bark in the corners) |
| `pine_leaves` | pine (cut-out) | l | 3 | T | taiga |
| `pine_planks` | straw, timber | m | 3 | N | taiga |
| `pale_log` | stone (hi to sh), sap (lt, face: the inner bark where a plate has come away) | m | 3 | M | — |
| `pale_log_top` | clay, stone (bark) | m | 2 | M | — (round cut, bark in the corners) |
| `pale_leaves` | sap (cut-out) | l | 3 | T | palewood |
| `pale_planks` | clay (lt, face, sh) | m | 2 | N | — |
| `kapok_log` | timber, clay.dk | m | 3 | M | savanna |
| `kapok_log_top` | timber | m | 2 | T | — |
| `kapok_leaves` | turf (tint, cut-out) | l | 3 | T | jungle |
| `kapok_planks` | timber | m | 2 | N | savanna |
| `rose_log` | blossom (face to pit) | m | 3 | M | — |
| `rose_log_top` | blossom | m | 2 | T | — |
| `rose_leaves` | blossom, salt (cut-out) | l | 3 | T | bloomvale |
| `rose_planks` | blossom (lt to dk) | m | 2 | N | — |
| `tall_grass` | turf (tint, cut-out) | l | 2 | M | — |
| `fern` | turf (tint, cut-out) | l | 2 | M | jungle |
| `flower_red` | blood, pine (cut-out) | l | 1 | M | — |
| `flower_yellow` | ember, pine (cut-out) | l | 1 | M | — |
| `flower_blue` | arm, aether, pine (cut-out) | l | 1 | M | bloomvale |
| `flower_white` | salt, snow, pine (cut-out) | l | 1 | M | bloomvale |
| `dead_bush` | straw (sh, dk), timber.dk (cut-out) | m | 2 | M | — |
| `reeds` | sap, straw (cut-out) | l | 2 | M | — |
| `mushroom_brown` | timber, clay (cut-out) | m | 1 | M | — |
| `mushroom_red` | blood, salt (cut-out) | m | 1 | M | — |
| `cactus` | sap, pine | l | 2 | M | — |
| `cactus_top` | sap, pine | l | 2 | T | — |
| `berry_bush` | pine, blood (cut-out) | l | 1 | M | — |
| `berry_bush_empty` | pine (cut-out) | l | 1 | M | — |
| `charred_planks` | root, ink, ember.dk | m | 2 | N | savanna |

### 9.4 made (73 tiles, 3 broken looks)

| tile | ramps | kind | var | rot | motif |
| --- | --- | --- | --- | --- | --- |
| `stone_bricks` | stone | p | 2 | N | crags |
| `mossy_bricks` | stone, pine | p m | 2 groups of 2 + 1 rare | N | crags |
| `sandstone_bricks` | clay, straw | p | 2 | N | — |
| `bricks` | brick, clay.lt (mortar) | m | 2 | N | — |
| `glass` | snow (cut-out) | g | 3 | N | — |
| `wardstone` | stone (face to pit), root (joints) | p | 2 groups of 2 + 1 rare | N | crags |
| `torch` | timber (sh to pit), ink (the charred head), ember (glow) | m | 1 | M | — |
| `lantern` | iron, ember (glow) | t | 1 | M | — |
| `lantern_top` | iron | t | 1 | N | — |
| `workbench_side` | timber, iron | m t | 1 | N | — |
| `workbench_top` | timber | m | 1 | N | — |
| `furnace_side` | stone | m | 1 | N | — |
| `furnace_top` | stone | m | 1 | N | — |
| `furnace_front` | stone, root | m | 1 | N | — |
| `furnace_front_lit` | stone, root, ember (glow) | m | 1 | N | — |
| `chest_side` | timber, iron | m t | 1 | N | — |
| `chest_top` | timber, iron | m t | 1 | N | — |
| `chest_front` | timber, iron | m t | 1 | N | — |
| `anvil_side` | iron | t | 1 | N | — |
| `anvil_top` | iron | t | 1 | N | — |
| `emberforge_side` | root, cinder | m | 1 | N | — |
| `emberforge_top` | root, cinder | m | 1 | N | — |
| `emberforge_front` | root, cinder, ember (glow) | m | 1 | N | — |
| `voidkiln_side` | gloom, umbra | m | 1 | N | — |
| `voidkiln_top` | gloom, umbra | m | 1 | N | — |
| `voidkiln_front` | gloom, umbra, ember (glow) | m | 1 | N | — |
| `crucible_side` | rift, prism | m c | 1 | N | — |
| `crucible_top` | rift, prism | m c | 1 | N | — |
| `crucible_front` | rift, prism, ember (glow) | m c | 1 | N | — |
| `eclforge_side` | root, eclipse | g | 1 | N | — |
| `eclforge_top` | root, eclipse | g | 1 | N | — |
| `eclforge_front` | root, eclipse, ember (glow) | g | 1 | N | — |
| `tinker_side` | timber, iron, sap | m t | 1 | N | — |
| `tinker_top` | timber, iron, sap | m t | 1 | N | — |
| `runeloom_side` | timber, straw | m | 1 | N | — |
| `runeloom_top` | timber, straw | m | 1 | N | — |
| `bedroll_side` | straw, timber (cut-out) | k | 1 | N | — |
| `bedroll_top` | straw, timber (cut-out) | k | 1 | N | — |
| `guestbed_side` | clay (hide), timber (cut-out) | k | 1 | N | — |
| `guestbed_top` | clay (hide), timber (cut-out) | k | 1 | N | — |
| `guestbed_held_side` | clay, timber, brick (pot) (cut-out) | k | 1 | N | — |
| `guestbed_held_top` | clay, timber, brick (pot) (cut-out) | k | 1 | N | — |
| `door` | timber, iron (cut-out) | m t | 1 | N | — |
| `door_lower` | timber, iron | m t | 1 | N | — |
| `iron_block` | iron | t | 1 | N | — |
| `gold_block` | gold | t | 1 | N | — |
| `lumenite_block` | iron, lumen (glow gems) | t c | 1 | N | — |
| `altar1` | stone, growth.dk (lees in the cut) | p | 1 | N | crags |
| `altar1_top` | stone, growth.dk | p | 1 | N | crags |
| `altar2` | stone, ember.dk | p | 1 | N | crags |
| `altar2_top` | stone, ember.dk | p | 1 | N | crags |
| `altar3` | stone, cyan.dk | p | 1 | N | crags |
| `altar3_top` | stone, cyan.dk | p | 1 | N | crags |
| `altar4` | stone, lumen.sh | p | 1 | N | crags |
| `altar4_top` | stone, lumen.sh | p | 1 | N | crags |
| `altar5` | stone, arm.dk | p | 1 | N | crags |
| `altar5_top` | stone, arm.dk | p | 1 | N | crags |
| `altar6` | stone, prism.sh | p | 1 | N | crags |
| `altar6_top` | stone, prism.sh | p | 1 | N | crags |
| `altar7` | stone, violet.dk | p | 1 | N | crags |
| `altar7_top` | stone, violet.dk | p | 1 | N | crags |
| `altar8` | stone, clay.sh | p | 1 | N | crags |
| `altar8_top` | stone, clay.sh | p | 1 | N | crags |
| `cairn_base` | as `wardstone`, texel for texel (the play plan's A.2) | p | 2 groups of 2 + 1 rare | N | crags |
| `gilded_bricks` | clay, gold | p t | 2 | N | — |
| `thatch` | straw | m | 2 | M | — |
| `brood_nest` | root, blood | m | 4 + 2 rare | T | — |
| `crate` | timber | m | 1 | N | — |
| `great_fire` | ember, cinder (glow, cut-out) | m | 1 | M | — |
| `hollow_frame` | root (nightglass), eclipse.pit | g | 1 | N | — |
| `rift_frame` | noct | t | 1 | N | — |
| `hollow_portal` | umbra, lumen (glow) | — | 4 | M | — |
| `rift_portal` | aether, rift, ember (glow) | — | 4 | M | — |
| `cairn_base_broken` (painter) | as `cairn_base` | p | 1 | N | crags |
| `altar8_broken` (painter) | as `altar8` | p | 1 | N | crags |
| `altar8_top_broken` (painter) | as `altar8_top` | p | 1 | N | crags |

The broken looks are eaten from beneath, in clean bites (nothing on this ground falls down, 03.1). `Atlas.setBroken()` swaps both layers of the three tiles.

### 9.5 far (25)

| tile | ramps | kind | var | rot | motif |
| --- | --- | --- | --- | --- | --- |
| `gloomstone` | gloom | m | 4 | T | spore triad |
| `mycel_side` | umbra (turf), gloom (rock) | m | 3 | M | spore triad |
| `mycel_top` | umbra, lumen.lt | m | 4 | T | spore triad |
| `gloom_stem` | gloom (hi to sh), iron.lt | m | 3 | M | spore triad |
| `gloom_stem_top` | gloom | m | 2 | T | spore triad |
| `gloomcap_teal` | lumen, gloom, lumen.lt (glow spots and triad) | m | 2 | T | spore triad |
| `gloomcap_violet` | umbra, eclipse.lt (glow specks), lumen.lt (triad) | m | 3 groups of 2 + 2 rare | T | spore triad |
| `gloom_planks` | gloom | m | 2 | N | spore triad |
| `umbrite_ore` | gloom, umbra | m t | 3 | T | — |
| `noctrium_ore` | gloom, noct | m t | 3 | T | spire |
| `lumen_frond` | lumen, sky (glow, cut-out) | l | 2 | M | — |
| `sporelamp` | ember, straw (glow) | m | 1 | T | spore triad |
| `glowshroom` | lumen, snow (glow, cut-out) | m | 1 | M | spore triad |
| `skyturf_side` | sky (turf), rift (soil) | m l | 3 | M | island flower |
| `skyturf_top` | sky | l | 4 | T | island flower |
| `skysoil` | rift (sh, dk, pit) | m | 3 | T | — |
| `star_log` | snow, aether | m | 3 | M | — |
| `star_log_top` | snow, aether | m | 2 | T | — |
| `star_leaves` | aether, snow (glow, cut-out) | l | 3 | T | island flower |
| `star_planks` | aether.lt, snow | m | 2 | N | — |
| `aetherium_ore` | rift, aether | m t | 3 | T | — |
| `prismite_ore` | rift, prism | m t | 3 | T | bitten spire |
| `cloud` | snow (hi to dk) | m | 4 groups of 2, no rare | T | — |
| `prism_crystal` | prism (glow) | c | 3 + 1 rare | T | bitten spire |
| `riftstone` | rift | m | 4 | T | — |

### 9.6 gear (175 icons)

By template of today, every key listed. Ramps by tier as in 2.2; the make of each tier as in section 8.

| Template | Icons |
| --- | --- |
| pickaxe (10) | `wood_pickaxe` `stone_pickaxe` `iron_pickaxe` `lumenite_pickaxe` `cinder_pickaxe` `umbrite_pickaxe` `noctrium_pickaxe` `aether_pickaxe` `prism_pickaxe` `eclipse_pickaxe` |
| axe (10) | `wood_axe` `stone_axe` `iron_axe` `lumenite_axe` `cinder_axe` `umbrite_axe` `noctrium_axe` `aether_axe` `prism_axe` `eclipse_axe` |
| shovel (10) | `wood_shovel` `stone_shovel` `iron_shovel` `lumenite_shovel` `cinder_shovel` `umbrite_shovel` `noctrium_shovel` `aether_shovel` `prism_shovel` `eclipse_shovel` |
| sword (11) | `wood_sword` `stone_sword` `iron_sword` `lumenite_sword` `cinder_sword` `umbrite_sword` `noctrium_sword` `aether_sword` `prism_sword` `eclipse_sword` `cairn_edge` |
| bow (11) | `wood_bow` `stone_bow` `iron_bow` `lumenite_bow` `cinder_bow` `umbrite_bow` `noctrium_bow` `aether_bow` `prism_bow` `eclipse_bow` `cairn_bow` |
| arrow (5) | `arrow` `barbed_arrow` `ember_arrow` `void_arrow` `prism_arrow` |
| staff (9) | `iron_staff` `lumenite_staff` `cinder_staff` `umbrite_staff` `noctrium_staff` `aether_staff` `prism_staff` `eclipse_staff` `cairn_staff` |
| totem (9) | `iron_totem` `lumenite_totem` `cinder_totem` `umbrite_totem` `noctrium_totem` `aether_totem` `prism_totem` `eclipse_totem` `cairn_totem` |
| helm (9) | `iron_melee_0` `lumenite_melee_0` `cinder_melee_0` `umbrite_melee_0` `noctrium_melee_0` `aether_melee_0` `prism_melee_0` `eclipse_melee_0` `hide_0` |
| chest (9) | `iron_melee_1` `lumenite_melee_1` `cinder_melee_1` `umbrite_melee_1` `noctrium_melee_1` `aether_melee_1` `prism_melee_1` `eclipse_melee_1` `hide_1` |
| legs (17) | `iron_melee_2` `lumenite_melee_2` `cinder_melee_2` `umbrite_melee_2` `noctrium_melee_2` `aether_melee_2` `prism_melee_2` `eclipse_melee_2` `iron_ranged_2` `lumenite_ranged_2` `cinder_ranged_2` `umbrite_ranged_2` `noctrium_ranged_2` `aether_ranged_2` `prism_ranged_2` `eclipse_ranged_2` `hide_2` |
| hood (8) | `iron_ranged_0` `lumenite_ranged_0` `cinder_ranged_0` `umbrite_ranged_0` `noctrium_ranged_0` `aether_ranged_0` `prism_ranged_0` `eclipse_ranged_0` |
| jerkin (8) | `iron_ranged_1` `lumenite_ranged_1` `cinder_ranged_1` `umbrite_ranged_1` `noctrium_ranged_1` `aether_ranged_1` `prism_ranged_1` `eclipse_ranged_1` |
| circlet (8) | `iron_magic_0` `lumenite_magic_0` `cinder_magic_0` `umbrite_magic_0` `noctrium_magic_0` `aether_magic_0` `prism_magic_0` `eclipse_magic_0` |
| robe (8) | `iron_magic_1` `lumenite_magic_1` `cinder_magic_1` `umbrite_magic_1` `noctrium_magic_1` `aether_magic_1` `prism_magic_1` `eclipse_magic_1` |
| skirt (8) | `iron_magic_2` `lumenite_magic_2` `cinder_magic_2` `umbrite_magic_2` `noctrium_magic_2` `aether_magic_2` `prism_magic_2` `eclipse_magic_2` |
| mask (9) | `iron_summon_0` `lumenite_summon_0` `cinder_summon_0` `umbrite_summon_0` `noctrium_summon_0` `aether_summon_0` `prism_summon_0` `eclipse_summon_0` `eclipse_mask` |
| mantle (8) | `iron_summon_1` `lumenite_summon_1` `cinder_summon_1` `umbrite_summon_1` `noctrium_summon_1` `aether_summon_1` `prism_summon_1` `eclipse_summon_1` |
| wraps (8) | `iron_summon_2` `lumenite_summon_2` `cinder_summon_2` `umbrite_summon_2` `noctrium_summon_2` `aether_summon_2` `prism_summon_2` `eclipse_summon_2` |

The two legs of one tier (melee plate and ranged hide) are two silhouettes, not one.

### 9.7 things (100 icons and 124 block icons)

| Sort | Icons |
| --- | --- |
| Materials (11) | `stick` `fiber` `hide` `bone` `weave` `coal` `flint` `feather` `ember_dust` `moth_dust` `chitin` |
| Bars (8) | `iron_bar` `gold_bar` `cinder_bar` `umbrite_bar` `noctrium_bar` `aether_bar` `prism_bar` `eclipse_bar` |
| Gems and set lees (7) | `lumenite` `mana_crystal` `shard` `prism_heart` `cairn_heart` `prism_core` `pot_crystal` |
| Raw remains (17) | `gel` `shade_essence` `bog_pearl` `spore_sac` `thorn` `frost_fang` `moon_sliver` `maw_fang` `eclipse_shard` `rift_scale` `rust_core` `storm_plume` `tempest_feather` `eclipse_ember` `ash_token` `effigy` `verdant_idol` |
| Great remains (4) | `heartroot` `scorched_core` `queen_spore` `warden_sigil` |
| Food (9) | `apple` `skyfruit` `berries` `raw_meat` `cooked_meat` `raw_fish` `cooked_fish` `stew` `glow_broth` |
| Draughts (7) | `salve` `greater_salve` `tonic` `greater_tonic` `ironbark` `swiftroot` `cloud_bottle` |
| Trinkets (31) | `strider_boots` `bounding_boots` `skyrunner_treads` `tide_fins` `spring_anklet` `warriors_band` `sages_ring` `feather_charm` `gale_emblem` `delvers_charm` `iron_bracer` `briar_bracer` `reach_gauntlet` `heart_locket` `mana_charm` `soul_reliquary` `lucky_coin` `mossheart_sprig` `duelists_sigil` `prism_lens` `marksman_lens` `mycelial_crown` `sovereign_light` `binders_whistle` `magnet_shell` `shadow_cloak` `wardens_aegis` `sunken_lure` `warden_bell` `spore_censer` `storm_kite` |
| Tools and kits (6) | `recall_stone` `door` `cairn_key` `cutter_saw` `hollow_gate_kit` `rift_gate_kit` |

**Block icons (124).** Every item whose `block` is set: drawn by the block-icon renderer of this family from the block's tiles (variant 0) by the rule in section 8. The renderer is this family's; the pixels are the tile families'.

### 9.8 Counts, checked

Tiles: ground 17, stone 28, wood 35, made 73, far 25: 178, every name of `TEXTURE_NAMES` exactly once, plus the three broken painters in made. Icons: gear 175, things 100 drawn and 124 block icons: 399, every item exactly once. The check script (`scripts/texcheck.mjs`, written with the engine) parses this section and fails on a missing or doubled name.

---

## 10. How a tile is judged

A painter runs these on their own picture before calling a tile done, and a critic runs them again on the same pictures. Pictures are taken headless (`node scripts/headless.mjs`) and opened and read at pixel level; nothing is judged from code alone. The gallery views named here (variants side by side, heights and kinds, the 12 by 12 field, the lit patch) are built into `?gallery` by the engine before painting starts.

1. **The map checks** (the engine's `texcheck`, run by `npm test`): sixteen rows of sixteen; every character in `pal`; at most seven entries, three ramps, five steps of a ramp; palette names only, no `blood.pit`, `grit.lt`, `grit.dk`; `glow` only in section 7's list; `tint` only on tinted tiles and only on `turf` or `snow` steps; `.` only in cut-out tiles; heights 0 to 7; the ring rule for `turn` tiles; grain lines shared by every variant of a grain tile.
2. **The count checks:** ground tone at least 40%; darkest and lightest steps at most 8% each; lightness range at least 25 (15 for snow, sand, cloud); no orphan texel two steps from all its neighbours; ring fleck density within a third of the inside.
3. **At 1 to 1 and at 8 times** in the gallery (`?gallery=tiles`): every variant side by side, with heights shown as grey and the kind map as colours. Can every mark be named in one plain sentence? Is anything noise?
4. **The 12 by 12 field** (`?gallery=field&tile=<name>`): one tile laid 12 by 12 with the shader's own variant, turn and mirror picks, lit by a low sun, from straight on and at a glancing angle. No repeat found by eye, no frame grid, no blob grid, no seam darker than one step. (A first stone drawn for this document failed it twice: one version had joints meeting at the same edge points and drew a lattice; one had a plain ring and drew a frame round every block.)
5. **Beside its neighbours.** The tile is shown in a 4 by 4 patch with the tiles it lies against in the world (grass beside dirt beside stone; sand beside sandstone beside water; oak bark beside oak leaves beside planks). Same palette weight, same density of marks, same light. A tile that looks "nicer" than its neighbours is wrong too.
6. **Lit and flat.** The same patch with relief and specular on, and with them off; at noon, at dusk, at night by torch, and in a cave by torch only. The tile reads in all of them. Nothing shines in the cave. Nothing outside section 7's list glows. Nothing blooms but glow.
7. **At range.** A screenshot of the tile's country at 8, 32 and 96 blocks (`?quick=<seed>&fresh`, `window.T`): at range the material still reads as itself (sand is sand, not beige), no shimmer between frames, no tint creeping into untinted texels, no glow smear.
8. **Beside the interface.** An inventory screenshot with the block's item in a slot over the world showing the same block: the item icon and the ground read as one palette and one light.
9. **Before and after.** The same headless shot before the step (kept under the step's working pictures) and after, side by side at pixel level. The new one is kept only if it is better there.
10. **The cost.** After any change to the shader or the atlas: `before/gpu.mjs` on medium and high (chunk fragment within 1 ms of before), and `npm run smoke -- perf` under the machine's lock (frame CPU and intervals no worse). The control for these runs is the tree this step was cut from (main at `b3a69cf`), run turn about with this tree; the stage 0 tree (`4ff2b0d`) has no simulation, so its worst-frame `tick` part is near nothing, and a sum taken against it measures steps 1 to 6, not this one. Read the worst-frame sum by its parts: this step can move `render` and `world`, never `tick`. Then the golden baseline, the legacy fixture and the bot scenarios unchanged: this step draws and changes nothing the server simulates or sends.

---

## Notes from the engine

Written after the engine was built and four tiles were drawn through it end to end (`stone` from section 3.2 with three quieter variants, `dirt`, `iron_block`, `oak_leaves`).

**How a map gets into the game.** Write `tile('name', { ... })` in your family's file under `src/render/tex/`; nothing else needs touching, since a tile with no map is simply one the old painter still draws. `npm test -- texmap` then checks the map, and tells how many tiles and icons the old painters still draw: size, palette names, entries, ramps and steps, glow and tint, `.` only in tiles that may be cut out, the ring rule on `turn` tiles. A tile not yet drawn keeps its old painter, so the game runs at every step. Variants are laid into the atlas in the order written, so `v[0]` is what icons, held blocks and drops show.

**Where to look.** `?gallery` shows every variant at 1 and 8 times and a 6 by 6 field laid as the shader lays it (variant, mirror, turn), lit by the relief under a light that follows the pointer: move it from every side. `?gallery&old` is the same page from the old painters, for before and after. In play, a 12 by 12 field and a wall of one block, from above and at eye height, is the test that matters: `node scripts/headless.mjs --query "quick=20261204&fresh" --run <script> --out <dir>` with a script that `fill`s the field in the sky (`T.cmd('fill ...')`). `node scripts/texshot.mjs <folder>` writes every gallery page and the twelve fixed views.

**What the format made easy.**

- Heights are cheap and they carry the form. One step of height on a joint (`3` beside `4`) is enough for the sun to draw a lit lip and a dark lip; a raised chip at `5` reads as a chip. Turned and mirrored copies are lit correctly on every face without the painter thinking about it (tested with a raised square swapped into `stone` on a 3 by 3 by 3 cube from four sides).
- Variants and turns break the repeat well on a `turn` tile with four variants: a stone field showed no repeat and no grid from above or at eye height.
- A tinted canopy works as written: paint in the `turf` steps, mark every entry `tint: true`, and the forest's tint does the rest.

**What to avoid (seen at pixel level in play, not guessed).**

- **Spots.** Marks of one shape and size scattered on a flat ground tone read as spots at eye height, even when each mark is irregular and the variants differ: the first `dirt` (damp hollows of 12 to 20 texels in `timber.dk` on `timber.sh`) read as an animal's print across a field. Two steps that far apart in lightness must not form many separate islands; let the second step be one or two large areas that run off the edge, and keep the darkest step to pores. The second `dirt` (one damp band one or two texels wide, running on the slant) read as slashes laid in a herringbone across a field once turned, and its `timber.sh` ground read orange beside grass and stone. The third, on `clay.pit`, breaks the dark soil with many pieces of crust in `clay.dk` of every size, several running off each edge, so that a field joins them into drifts and no piece stands for its block; the pores and the warm damp texels are kept inside.
- **A blob per block.** One loud mark in one variant of one comes back on every block. The loud mark belongs in one variant of four; the quiet ones carry nearly nothing (thin joints, a chip).
- **Pillow shapes.** A darker blob with a pit in its middle is a target; put the pit on the blob's edge where two areas meet.
- **Faces.** Two small bright marks side by side above a third read as eyes and a nose. Rivets and knots go in a row or off the centre line.
- **Too few holes in leaves.** Holes of one texel next to a dark gap barely show at range; a canopy needs its 15 to 30%, in clusters.
- **Made blocks show their grid** (the iron block's bevel draws a frame round every block): that is right for a made thing and wrong for anything natural.
- **Faces inside a canopy.** A face between two leaf blocks is drawn a texel in from each of its edges (at full size its edge lay on the outer face's plane and won the depth test along it, a dark line along every block row of a leaf wall), and it takes no specular, no light through the leaf and a little less sun: seen through a hole it is the canopy's inside, not a lit leaf.
- **The tint and the lit steps.** The biome tint takes up to a fifth less of a drawn tile's lightest steps, so the turf ramp's warm light survives a strong country tint (the jungle's) instead of every step turning one saturated green.
- Glow is now cut at the shader for every tile outside section 7, whatever its block's light value, so a map's `glow` entry outside that list is refused by the test and would not show anyway.
