# 3D assets

## What was made where

| Part | Made in |
|---|---|
| Shelf, wide and narrow: cornice, sides, boards, rails, back planks | Blender |
| Book: two boards, two cloth joints, rounded spine, page block | Blender |
| Helicopter, vase with stems, bookend | Blender |
| Baked shadows on the shelf | Blender, Cycles |
| Walnut and book cloth textures | Python script beside the Blender build |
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

## Units and conventions

- 1 unit is 10 cm. The floor is y = 0 and the front edge of the shelf is z = 0.
- The book is modelled once at a standard size. `book3d.ts` stretches it to each book's size without stretching the edges or joints.
- The book's origin is the hinge between the spine and the back board.
- The names `front`, `back`, `front_joint`, `back_joint`, `spine`, `pages`, `helicopter`, `vase` and `bookend` are used by the code.
- The shelf has a second set of texture coordinates for the baked shadows.

## Sizes

| File | Size |
|---|---|
| `book.glb` | 29 KB |
| `props.glb` | 256 KB |
| `shelf-wide.glb` / `shelf-narrow.glb` | 75 KB / 61 KB |
| `shelf-wide-ao.webp` / `shelf-narrow-ao.webp` | 44 KB / 38 KB |
| `walnut-color.webp`, `walnut-normal.webp`, `cloth-normal.webp` | 69, 47 and 10 KB |

A visitor downloads only one of the two shelves. The 3D version adds about 680 KB on a wide screen, including Three.js, and loads only after the visitor scrolls, moves the pointer, taps or presses a key.
