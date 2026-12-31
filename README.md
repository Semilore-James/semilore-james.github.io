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
| `npm run verify` | All of the checks above, in the order GitHub runs them |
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
3. Under `book`, choose the binding, cloth, foil, paper, size and drawing. The drawings are in `src/shelf/covers.ts`. Use `plain` if none fits.
4. Retake the pictures:

```bash
npm run poster
```

The shelf arranges itself. If it runs out of room it first removes the helicopter. After that, extra books appear only in the Library, and the build tells you which. To keep something off the shelf, leave out `book`. To hide it everywhere, add `draft: true`.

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

## Publishing

GitHub Pages hosts the site. `.github/workflows/static.yml` is the only workflow, and it does everything on GitHub's machines.

**`main` is the public site.** When a commit reaches `main`, it is built, checked and published without any command on your computer. Every other branch is only built and checked.

| You push to | What happens | Public? |
|---|---|---|
| Any other branch | Build, checks, preview files | No |
| `main` | Build, checks, deploy, then a test of the live site | Yes, if every check passes |

If the build or one check fails, the deployment does not start and the current site stays up.

### Look before you publish

1. On your computer: `npm run dev` while you work. For the real build, run:

```bash
npm run build && npm run preview
```

2. On GitHub: open the Actions tab, choose the run for your branch, and download **preview** at the bottom. It holds pictures of the homepage, shelf and an open book on a computer and a phone, and the built site.

### Publish

Merge your branch into `main`, on GitHub or with git.

### See whether it worked

Open the Actions tab. A run has four steps:

| Step | Green means |
|---|---|
| build | Types, content and unit tests are fine, and the site builds |
| test | Pages, links, shelf, books, phone sizes and accessibility passed in a real browser |
| deploy | GitHub Pages accepted the site |
| live | The public address serves this exact version, and the shelf and a book open there |

`https://semilore-james.github.io/version.txt` shows the commit that is live.

### If it fails

| What you see | What to do |
|---|---|
| **build** is red | Open the step. A message about content names the file and the field. Run `npm run verify` locally to repeat it |
| **test** is red | The log names the test and the line. If it looks like a slow machine, choose "Re-run failed jobs" once |
| **deploy** says Pages is not enabled, or refuses the branch | Settings, Pages, Source must be "GitHub Actions". Settings, Environments, `github-pages` must allow `main` |
| **live** says another version is served | Wait ten minutes and re-run that job. GitHub's cache can lag |
| The contact form is missing | The `CONTACT_EMAIL` variable is not set (see above). Set it and re-run the workflow |
| The published site has a fault | Revert the merge on `main`. The earlier version is built and published again |

## Testing the shelf

Add `?shelf=3d` to force the 3D version, or `?shelf=flat` to turn it off. `&sharp=0.3` draws fewer pixels, which helps on a machine without a graphics chip.
