# Style guide for the painted art

Every picture prompt quotes from this file. The characters are described in `HANDOFF.md`, section 3, and the pictures, cost and order in section 8.

## The look, in one sentence

> Polished 3D computer-animated film character, like a smooth vinyl toy figure, with real rounded volume, soft shading and saturated colours, in big simple shapes that stay readable at 45 pixels wide.

The owner chose this 3D look on 30 December 2026. The pictures are still flat images on a flat board. No painted outlines, no photo textures, no pixel art, no text. `npm run art` adds a thin dark edge, because without it Dawn melts into the cream squares.

## Light

- **From straight above, warm and soft.** Code mirrors the characters, so light from one side would jump to the other.
- Tops of helmets, shoulders and hats are brightest. Undersides are cooler and darker.
- Use clear shapes of light and shadow, not one flat middle tone.
- No cast shadow and no ground. The board draws those. The model paints a soft shadow anyway, and `npm run art` removes it.

## Colours

The painted army cloth is pure magenta in the originals. `npm run art` turns it into the army's colours, and keeps its light and shade.

| Job | Dawn (White) | Dusk (Black) |
|---|---|---|
| Army cloth, helmet and trim: magenta `#FF00FF` in the original | gold `#E3A72F` | violet `#A88AF2` |
| Glow of the lantern and magic | `#FFE27A` | `#B8FFF1` |

| Shared by both armies | Colour |
|---|---|
| Edge, added by `npm run art` | Dawn dark warm brown `#4A2F17`, Dusk dark indigo `#17122F` |
| Metal | pale steel `#D5DFEC` |
| Skin, wood and leather | warm, natural browns and peach, never pink or purple |
| Board squares | cream `#EEDCB3` and brown `#A97A52` |

- **Nothing but army cloth may be magenta, pink or purple.** The recolouring would catch it.
- Both armies need to stand out on both squares. Dawn must not melt into the cream ones: the dark edge is what saves it.
- Gold frames, red squares and gold dots mean "you can go here". Characters avoid a strong red.

## Shape

- Three-quarter view, facing right, seen from slightly above. Whole body in the picture.
- Heads are large, about a third of the body. Weapons and hats are bigger than life.
- Each outline is unlike the other five. Test: fill it with black at 45 px and see if you can still name the piece.
- The classic chess symbol is not painted. The game draws it on the base below the feet.
- No blood, no fear and no real pain. A beaten character looks surprised, then vanishes in dust.

## Picture rules

- One character per picture, on plain solid white. Nothing touches the edges.
- About 512 px on the long edge. All frames of a character share one canvas, with the feet on the same line at the bottom.
- The first approved resting picture of Pip is the **anchor**. Every later picture is made with it as the reference.
- Every frame is an edit of that character's frame 1, never of another frame, and its prompt names only what may change.
- Characters are original. Nothing from films, other games or real life.

## Before a picture is called finished

1. Look at it at 45 px, in both army colours, on both square colours, and mirrored.
2. Put it beside the characters that are finished already.
3. Check the edges for a white or magenta rim.
