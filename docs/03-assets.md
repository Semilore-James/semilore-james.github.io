# 3D assets

## What was made where

| Part | Made in |
|---|---|
| Shelf, wide and narrow: cornice, sides, boards, rails, back planks | Blender |
| Book: two boards with turned-in edges and inset endpapers, two cloth joints, rounded spine, page block, headbands | Blender |
| Helicopter | Blender |
| Baked shadows on the shelf | Blender, Cycles |
| Walnut, book cloth, leather grain and page edge textures | Python script beside the Blender build |
| Spine and cover artwork | Drawn in the browser by `src/shelf/covers.ts`, so a title can change without opening Blender |
| Turning pages while a book is open | Built in the browser by `src/shelf/book3d.ts`, because each leaf bends differently in every frame |
| Movement | Written in `src/shelf/pose.ts`, not exported from Blender. A fixed clip could not stop halfway, turn back, or fit every screen size |

The Blender sources are in `tools/blender/*.blend`. They were made by `tools/blender/build.py`, which runs Blender 5.3.1 without a window. Edit the script rather than the files, or the next build overwrites your changes.

## Build again

```bash
python3 -m venv .blender && .blender/bin/pip install bpy pillow numpy
```

```bash
.blender/bin/python tools/blender/build.py
```

Name parts to build only those, for example `build.py props`. Add `--fast` for a quick, grainy bake. A full build took about a minute on four processor cores. Then retake the pictures with `npm run poster`.

`bpy` needs the exact Python version it was made for. If pip finds no match, check the list on [pypi.org/project/bpy](https://pypi.org/project/bpy/).

## Page edges

The lines along the pages are one texture, `page-edges.webp`, used as colour and as a shallow relief. No extra geometry is involved. Across the image is 5 cm of paper, so thicker books show more sheets instead of stretched ones. It mixes three sizes of line: single sheets, folded sections, and slow changes of tone. The closed block and the turning pages use the same material, so nothing changes when a book opens.

Each book tints it with its own `paper` colour. `binding` (`cloth`, `leather` or `printed`) sets the surface of the cover. A new book needs neither Blender nor a new texture.

## Units and conventions

- 1 unit is 10 cm. The floor is y = 0 and the front edge of the shelf is z = 0.
- The book is modelled once at a standard size. `book3d.ts` stretches it to each book's size without stretching the edges or joints.
- The book's origin is the hinge between the spine and the back board.
- The names `front`, `back`, `front_joint`, `back_joint`, `spine`, `pages`, `headbands` and `helicopter` are used by the code.
- The shelf has a second set of texture coordinates for the baked shadows.

## Sizes

| File | Size |
|---|---|
| `book.glb` | 41 KB |
| `props.glb` | 122 KB |
| `shelf-wide.glb` / `shelf-narrow.glb` | 91 KB / 77 KB |
| `shelf-wide-ao.webp` / `shelf-narrow-ao.webp` | 43 KB / 38 KB |
| `walnut-color.webp`, `walnut-normal.webp` | 90 KB / 82 KB |
| `page-edges.webp`, `leather-normal.webp`, `cloth-normal.webp` | 26 KB, 18 KB and 10 KB |

A visitor downloads only one of the two shelves. The 3D version adds about 515 KB of models, textures and code on a wide screen, compressed and including Three.js, and loads only after the visitor scrolls, moves the pointer, taps or presses a key.
