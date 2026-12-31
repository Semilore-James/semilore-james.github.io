# semilore-james.github.io

A personal website arranged as a small library: an introduction, a two-tier bookshelf, and a way to get in touch. Each book is a piece of work or a piece of writing.

The site is static. [Astro](https://astro.build) builds the pages, [Three.js](https://threejs.org) draws the shelf, and the models are made in Blender.

## Run it

Needs Node 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Local site at `http://localhost:4321` |
| `npm run build` | Builds the site into `dist/` |
| `npm run check` | Checks types |
| `npm test` | Checks the book movement and the shelf layout (seconds) |
| `npm run test:site` | Runs the browser tests against the last build (a few minutes) |
| `npm run poster` | Retakes the shelf pictures, book covers and share image |
| `npm run cv` | Prints `/cv/` to the PDF that visitors download |
| `npm run assets` | Rebuilds the 3D models. See [docs/03-assets.md](docs/03-assets.md) |

## Contact address

The email address is not written in the code. Set `CONTACT_EMAIL` in two places:

1. On your computer: copy `.env.example` to `.env` and fill it in.
2. On GitHub: Settings, Secrets and variables, Actions, Variables, New repository variable.

Without it the build still works. The contact section then leaves out the form and the email links, and points to LinkedIn.

The CV in `public/` was printed without an email address. Once `.env` is filled in, reprint it:

```bash
npm run build && npm run cv
```

## Contact form

GitHub Pages cannot receive forms. For now the form writes the message in the visitor's own email app, and says so. Nothing is sent by the site.

To receive messages directly:

1. Choose a form service that accepts a plain HTML form post and answers with JSON. Formspree and Web3Forms are two. Check their current free limits and privacy terms.
2. Put the address it gives you in `formEndpoint` in `src/data/site.ts`.
3. Send yourself a test message.

The form then adds an email field, sends in the background, and shows a message if sending fails. Some services need extra fields, such as an access key, added to `src/components/Contact.astro`.

## Add a book

1. Copy a file in `src/content/works/` or `src/content/writing/`. The file name becomes the address.
2. Change the text. Every field is described in `src/content.config.ts`, and the build stops with a clear message if one is missing.
3. Under `book`, choose the cloth, foil, size and drawing. The drawings are in `src/shelf/covers.ts`. Use `plain` if none fits.
4. Retake the pictures:

```bash
npm run poster
```

The shelf arranges itself. If it runs out of room it first removes the ornaments. After that, extra books appear only in the Library, and the build tells you which. To keep something off the shelf, leave out `book`. To hide it everywhere, add `draft: true`.

If you forget step 4, the build warns you and the site shows plain coloured spines until the 3D shelf loads. It never shows an outdated picture.

## Where things are

```
src/content/          one file per book: the words and the book's design
src/data/             name and links, work history (Experience and the CV share it)
src/pages/            the pages
src/components/       the shelf, the reading dialog, the contact section
src/shelf/
  layout.ts           where each book stands; also places the links over the picture
  pose.ts             the whole movement of a book, as a function of one number
  covers.ts           spine and cover artwork
  book3d.ts           one book: boards, spine, turning pages
  scene.ts            light, shelf, camera, animation loop
  reader.ts           clicks, keys, opening, closing, and when not to use 3D
public/3d/            models and textures the site loads
tools/                Blender build, picture taker, CV printer
tests/                unit and browser tests
docs/                 audit, design, assets, QA report, open items
```

## Going live

`.github/workflows/static.yml` builds and deploys whenever something reaches `main`. Work on another branch until you are ready.

1. Set the `CONTACT_EMAIL` repository variable.
2. Check that Settings, Pages, Source says "GitHub Actions".
3. Merge into `main`.
4. Watch the Actions tab. Then open the site and one old address, such as `/work/moonframe`.

To go back, revert the merge on `main`. The previous site deploys again, together with its previous workflow.

## Testing the shelf

Add `?shelf=3d` to force the 3D version, or `?shelf=flat` to turn it off. `&sharp=0.3` draws fewer pixels, which helps on a machine without a graphics chip.
