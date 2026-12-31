# Stage 1: audit

Audited 30 December 2026, from commit `57d17c3`.

## 1. What exists

| Area | Finding |
|---|---|
| Framework | None. Hand-written HTML files with inline CSS and JS. No package.json, no build. |
| Pages | Home (one long scroll, seven sections), `/story/`, five files in `/work/`, `/cases/` and one interactive case |
| Deployment | GitHub Actions (`static.yml`) uploads the whole repository to Pages on every push to `main` |
| Visual style | White, black and orange, heavy borders, monospace labels |
| Positioning | "Product Manager · Builder · AI-native" throughout: title, description, share image, CV |
| Images | Light already (about 2 MB). `analytics-1.png` and `-2.png` are really JPEGs and show a client's brand name |
| SEO | Good tags on the home page. The inner pages have titles only. No sitemap, robots.txt or structured data |
| Contact | `mailto:` links and an X direct-message link. No form, no backend |
| Repeated code | Every page carries its own copy of the nav, CSS and footer |

## 2. Keep

- Both essays, word for word.
- The logistics dashboard: all eight screens and the PDF.
- The Case Files, untouched at the same address. It is clearly labelled as simulated and has its own character.
- The seven-chapter story, edited and moved into About.
- Portrait, favicon, email, LinkedIn, GitHub and X links.
- Every address that may be printed on a CV or shared: `/work/*`, `/story/`, `/cases/`, `/powerbi.pdf`, and the CV's address with an updated CV behind it.

## 3. Restructure

- One long home page becomes three screens plus Library, Writing, About, Experience and Contact.
- Copied HTML becomes shared layouts, with one content file per book.
- The positioning widens from product manager to business operations, systems and technology.

## 4. Update or retire

| Item | Action |
|---|---|
| Role dates, tools and wording in the work history | Brought into line with the current CV |
| Social tracker page | Rewritten to describe the tool as it was built: a report assembled from Meta Business Suite and other reporting tools |
| Social tracker screenshots | Retired. Replaced with a redrawn picture that shows no account names |
| Moonframe 1.x screenshots and module list | Retired. Version 2.0 replaced those screens in November 2026 |
| Skill badges (about 35) | Retired. Skills now appear next to the work that used them |

## 5. Needs new content

- Floorkraft and stock investigation case studies. Neither had a page.
- Jotstak page. It was only a link to GitHub.
- A CV that matches the site.
- "Why Stock Records Go Wrong". It has not been written, so it is not on the shelf.

## 6. Technical limits

- GitHub Pages serves static files only: no server, no redirect rules, no custom headers. Old addresses need small forwarding pages, and a form needs an outside service to receive it.
- Visitors in Nigeria are often on metered mobile data, so 3D has to be an enhancement that loads late, never the way in.

## 7. Is Blender plus Three.js practical here?

Yes. Blender 5.3.1 runs in this environment as the official `bpy` Python module, so the models are made by Blender and saved as `.blend` files. Three.js output is static, which Pages can serve. The one real change is a build step. The old site had none, and optimised assets, shared layouts and content files all need one.
