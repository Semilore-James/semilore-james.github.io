# QA report

Tested on 30 and 31 December 2026 against the production build, in Chromium on Linux. This is a branch build. Nothing has been deployed.

Passes 1 to 5 were first done on the earlier homepage. The redesign below was then tested as its own round, and the automated suite and Lighthouse numbers were run again on it.

**Read this first.** The test machine has no graphics chip, so Chromium drew the 3D in software. Shapes, movement, order of events, memory and layout were tested. Smoothness on a real phone or laptop was not, and neither were Safari and Firefox.

## Redesign round: homepage, books and workflow

Looked at by eye: the first screen at seven sizes, the contact section and flat book at four, ten covers, five other pages (their look is unchanged apart from the new covers), and the opening movement of four books, one at eight points from the shelf to fully open. Closing uses the same positions backwards, and the browser tests check that every book returns to its place.

| Found | Fixed |
|---|---|
| In the production build the old stylesheet overrode the new type and colours, which the development server did not show | The new rules outrank it in any order. A test now checks the built homepage |
| Page tops turned grey as soon as a book left the shelf | The top and bottom edges of the turning pages faced inwards |
| The nearer pages hid the edge of the open block | Lower leaves reach further, so edges show on three sides |
| Text was too long for the page on a landscape tablet | Three parts, not two, can move to the left page |
| Fine specks on the lower page edge | Page edges are drawn apart from the page faces |

Lighthouse, same setup as in pass 4: home on mobile 99, 99, 99, on desktop 100, and 100 for accessibility, best practices and SEO each time. As before, this measures the picture of the shelf, not the 3D version.

## Pass 1: visual and design

Looked at by eye: the first screen at eight sizes from 320 to 1920 px, the shelf and an open book at six of them, every main type of inner page at 1440 px, and two books at six points of the opening movement.

| Found | Fixed |
|---|---|
| Page edges looked like a staircase, and the boards showed too far beyond the pages | Leaves now slide as the spine flattens, so their edges nearly line up |
| "hard," dropped onto a line of its own at middle widths | The headline is sized from its column, so the first line always fits |
| The shelf was hidden below the first screen | The first screen is shorter, so the top of the shelf shows |
| A thin light line under the shelf | The contact section now meets it |
| The menu wrapped on 320 px phones | Smaller type and margins at that width |

## Pass 2: interaction and animation

Automated in `tests/site/2-interaction.spec.ts` and `tests/unit/pose.test.ts`.

- All ten books, one at a time: hover, open, text visible, close with Escape, focus back on the spine, and the book back in its place.
- Rapid clicking, switching books, closing halfway, changing your mind, opening another while one closes.
- Click outside, Back button, arrow keys, modified click.
- Losing the graphics context at rest and while reading.
- Books do not pass through their neighbours or the shelf, movement has no jumps, and pages do not cross each other. These are calculated, not judged by eye.

| Found | Fixed |
|---|---|
| Closing one book and opening another at once could make a later close leave the site | The next history step now waits for the last one to finish. A test reproduces the fault |
| Text ran off the page on short laptop screens | The picture gives way and the text is shared between both pages |
| Page text was measured before its typeface arrived | It is measured again when the typeface loads |
| Opening dragged on a very slow machine | Time catches up, and a movement that takes over 4.5 seconds finishes at once |

## Pass 3: responsive and accessibility

Automated in `tests/site/3-responsive-access.spec.ts`.

- Seven sizes: 1920×1080, 1366×650, 1180×820, 820×1180, 390×844, 320×568, 844×390. No sideways scrolling on 15 pages. Every spine can be reached. Buttons are at least 44 px. The link at the end of a book is never hidden behind the buttons.
- axe on 15 pages and on an open book: no faults found. This covers contrast. Automated checks find only part of what a person would.
- Keyboard: every spine takes focus visibly, Enter opens, focus stays inside, Escape returns.
- Reduced motion: books open flat, and no 3D file is requested.
- Touch: one tap opens. Turning the phone keeps the book open.

| Found | Fixed |
|---|---|
| With reduced motion on, text overflowed the page | The rule that shortened animations also delayed measurements. Transitions are now off |
| Focus landed on the last link in the book | It lands on the title |

Not done: a session with a real screen reader.

## Pass 4: performance and technical

Automated in `tests/site/1-smoke.spec.ts` and `4-technical.spec.ts`: every internal link and file, old addresses, console errors, titles and structured data, no JavaScript, failed downloads, memory over repeated opening, no drawing while idle, filters, search and the form.

Lighthouse 12, local server with compression and the same cache time as GitHub Pages:

| Page | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| Home, mobile (3 runs) | 99, 99, 99 | 100 | 100 | 100 |
| Home, desktop (2 runs) | 100, 100 | 100 | 100 | 100 |
| Library, mobile | 100 | 100 | 100 | 100 |
| Moonframe case study, mobile | 99 | 100 | 100 | 100 |
| Essay, mobile | 99 | 100 | 100 | 100 |
| About, Contact, Experience, mobile | 100 | 100 | 100 | 100 |

**What the home score leaves out.** Lighthouse does not scroll or move the pointer, and it ran without a graphics chip. It therefore measured the picture of the shelf, not the 3D version. In earlier runs, before such machines were excluded, the 3D version did load here and the home page scored 59 to 69. That was also before setup was split into small steps. After the split, compiling the materials still blocked the page for about 2.5 seconds here. A real graphics chip should be much faster, but that has not been measured.

The first view downloads about 179 KB on mobile. The 3D version adds about 515 KB of models, textures and code on a wide screen, only after a sign of interest. The scene uses about 200 draw calls and 38,000 triangles on a wide screen at rest.

| Found | Fixed |
|---|---|
| Browsers without a graphics chip were still given the 3D version | They are detected and keep the picture |
| Every alphabet of the reading typeface was downloaded | Only the Latin letters are |
| The Learning OS entry linked to a page that did not exist | It links to its source |

Known: `npm audit` reports five faults, three moderate and two high, in the picture optimiser that Astro uses while building. It handles only files in this repository and is not part of the site that visitors load. The automatic fix would install an older Astro.

## Pass 5: independent content audit

Every page was read again as four people.

- **Recruiter.** Dates, titles and employers match the CV, and the CV is made from the same file. Work, own products and practice are labelled.
- **Business owner.** The contact section says what help is offered and what to send. The form says it opens an email app.
- **First-time visitor.** The first screen says who, what and where. The shelf is visible, and the link under the headline explains it.
- **Phone visitor.** Titles can be read on the spines, one tap opens a full page of text, and the main button stays in reach.

| Found | Fixed |
|---|---|
| Two sentences said more than the records support | Shortened |
| The downloadable CV did not match the site | Replaced with one generated from the site's data |
| One picture caption made sense only inside the book | Rewritten |

Sentences that still need the owner's eye are in [05-to-approve.md](05-to-approve.md).

## Final smoke test

Run after the last code change: 65 of 65 browser tests and 7 of 7 unit tests passed on GitHub, in the same workflow that will publish the site. The deploy and live steps were skipped, as they should be on a branch.

The merge into `main` (`c66b77f`) then ran all of it again, deployed, and passed the check of the public site: it serves that commit, every page answers, and on the homepage the 3D shelf loads and a book opens and goes back without console errors. This build had no `CONTACT_EMAIL`, so it has no contact form or email link.

GitHub's machines showed two things this one did not. Stock Chromium starts the Tab order from the place the visitor has scrolled to, so the first Tab at the shelf reaches the first book. And while the 3D shelf is drawn without a graphics chip, a link opened in a second tab waits; with the picture of the shelf it opens at once.

## Test before going live

1. Open three books on a real Android phone, on an iPhone, and on a laptop.
2. Open the site in Safari and Firefox.
3. Send yourself a message with the form.
