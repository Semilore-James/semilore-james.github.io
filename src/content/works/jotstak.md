---
title: Jotstak
kind: My own product
years: 2026 to now
summary: Specs, tables and diagrams in one plain-text file that can look like a notebook or print as a clean document. Open source.
role: Product design and build, with AI assistance
tools: [TypeScript, Astro, VS Code extension, Markdown]
topics: [Technology, Systems]
order: 4
links:
  - { text: Try it in the browser, href: 'https://jotstak.pages.dev' }
  - { text: Source on GitHub, href: 'https://github.com/Semilore-James/jotstak' }
panel:
  problem: One product spec usually ends up spread over five tools. The text, tables, diagrams and tasks all drift apart.
  role: I designed it and built it with AI assistance. It is open source under the MIT licence.
  approach: Keep Markdown, so there is nothing new to learn, and add the few things a spec needs.
  implementation: One file format with two views, a VS Code extension, a browser playground and export to Word.
  result: Working and public. User research has started, so it is too early to claim more than that.
  lesson: People will accept plain text if the page it makes is pleasant to read.
plate:
  src: ../../assets/plates/jotstak-page.png
  alt: A Jotstak document on ruled cream paper titled Welcome to Jotstak, with a handwritten note in the margin.
  caption: A real Jotstak page in notebook view.
book:
  cover: notes
  binding: cloth
  cloth: '#CFA468'
  foil: '#202624'
  paper: '#F4EEDF'
  endpaper: '#BEBDB0'
  height: 22
  depth: 15.2
  thickness: 5.8
  spine: [Jotstak]
---

## The problem

Writing one product spec can take five tools: one for the text, one for the tables, one for the diagrams, one for the tasks and one to share it. Each keeps its own version. Someone who joins later cannot tell which one is current.

## My role

I designed Jotstak and built it with AI assistance. The code is public under the MIT licence.

## The approach

Jotstak files are plain text, and any Markdown file already works. On top of that it adds the blocks a spec needs, such as decisions and simple diagrams.

The same file has two views. Notebook view is ruled cream paper with notes in the margin, for thinking. Document view is a clean A4 page, for sending to someone.

## What exists

- A VS Code extension with a live preview
- A playground that runs in the browser
- Export to Word
- Starter templates for a product spec and a retrospective

## Where it is now

It works and it is public. I have started user research. It is too early to claim more than that.

## What I learned

A format can be simple and still go unread. People will accept plain text if the page it makes is pleasant to look at.
