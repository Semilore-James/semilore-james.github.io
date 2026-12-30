# Stage 2: experience and technical design

## Navigation

```
/                      three screens
/library/              all works and builds, filterable
/library/<id>/         case study
/writing/              essays, searchable by category
/writing/<id>/         essay
/about/   /experience/   /contact/
/cases/                the simulated case files (unchanged)
/work/*, /story/       old addresses, forwarded
```

## Home page

```
┌ SCREEN 1 ─────────────────────────────────────────────┐
│ Semilore Atolagbe     Library Writing About Exp Contact│
│ BUSINESS OPERATIONS · SYSTEMS · TECHNOLOGY             │
│ It never was hard,                        ┌ portrait ┐ │
│ it just took a bit                        │          │ │
│ of explaining.                            └──────────┘ │
│                                            introduction│
│ Browse the shelf ↓                         Abuja       │
│ ═══════════ top board of the shelf shows here ════════ │
├ SCREEN 2 ─────────────────────────────────────────────┤
│   ║ ▌▌▐ ▌▐ ▌   works        ║                          │
│   ╠═ WORKS & BUILDS ════════╣                          │
│   ║ ▌▐ ▌▐   essays          ║                          │
│   ╚═ WRITING & READS ═══════╝                          │
├ SCREEN 3 ─────────────────────────────────────────────┤
│ Something isn't working as it should?   ┌ enquiry ───┐ │
│ four kinds of help                      │ slip       │ │
│ email · LinkedIn · GitHub               └────────────┘ │
└───────────────────────────────────────────────────────┘
```

The hero is the wall above the shelf. The last screen is the back cover.

## Interaction states

| State | What happens |
|---|---|
| Rest | Nothing moves and nothing is drawn. The page renders a frame only when something changes |
| Hover or keyboard focus | Book slides 2 cm out, tips slightly, and its foil title warms |
| Open | Out along the shelf's depth, turn to face the reader, cover swings on its hinge, pages follow one after another, text appears |
| Reading | Real HTML laid exactly over the two pages. Page scroll is locked, focus stays in the book |
| Close | The same path backwards. Close button, Escape, or a click outside |

### One number per book

Each book has one value, `t`, from 0 (on the shelf) to 1 (open). Its whole pose is worked out from `t`. Opening moves `t` up, closing moves it down, and changing your mind halfway reverses it. There is no chain of callbacks that can break, so a book cannot be left in a half-finished state.

```
t  0 ──── .24 ──────── .52 ─────────────── .93 ── 1
   slide out  turn to face  cover, then pages    settle
```

## How the page opens and why it looks right

The spine lies down as the cover opens, as on a real hardback. Twenty-two leaves are hinged along it. Each leaf leaves the spine square to it and bends towards the flat, so the pages form the curve you see in the gutter of a thick book.

## Technical decisions

| Decision | Chosen | Why, and what was rejected |
|---|---|---|
| Site builder | Astro 7 | Outputs plain static HTML, so Pages hosting stays. Jotstak already uses it. Next.js and a React single-page app send more code for the same pages |
| 3D | Three.js directly | React Three Fiber would add React to a site with no other use for it. The scene is one shelf |
| Animation | Own code, about 100 lines | GSAP is good, but poses worked out from one number need only a clock |
| Hit areas | Real links placed over the books | Keyboard, touch, screen readers and "open in new tab" all work without extra code |
| Covers | Drawn in the browser from each book's settings, applied as textures | A new book needs no image files and no Blender |
| Book sizes | One Blender book, resized at load without stretching its edges | Every book gets its own dimensions from one small file |
| Loading state | A picture of the shelf taken from the same scene and camera | The visitor sees the shelf at once and the 3D version replaces it unnoticed |

## 3D assets

`tools/blender/build.py` makes a wide shelf, a narrow shelf for phones, one hardback, and three objects from the site's own story: a toy helicopter, a vase and a bookend. Soft shadow is calculated in Blender (Cycles) and stored in the shelf's textures.

## Responsive plan

| Screen | Shelf | Open book |
|---|---|---|
| Desktop, laptop, landscape tablet | Wide, with objects | Two-page spread |
| Portrait tablet and phone | Narrow, books larger | Right-hand page only, then a full-height reading sheet |
| Reduced motion | Still picture | Text fades in, no movement |
| No WebGL, or data saver on | Still picture | Same text on a paper sheet |
| No JavaScript | Still picture | Links go to the full pages |
