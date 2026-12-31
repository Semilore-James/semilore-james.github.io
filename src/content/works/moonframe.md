---
title: Moonframe
kind: My own product
years: 2026 to now
summary: One record for stock, orders, deliveries and money, with a name beside every change. I designed it for businesses that keep five versions of the same number.
role: Product design and build, with AI assistance
tools: [React, TypeScript, Supabase, PostgreSQL, AI-assisted development]
topics: [Systems, Technology, Operations]
order: 3
links:
  - { text: Visit moonframe.live, href: 'https://moonframe.live' }
panel:
  problem: Small businesses often keep stock in one place, orders in another and payments in a third. When the numbers disagree, nobody can say which one is right.
  role: I designed it and built it with AI assistance, from the data model to the screens.
  approach: Record movements, not totals. If every change is kept with a name and a reason, the total can always be explained.
  implementation: A home screen for each role, stock counts that need a second person's approval, and delivery screens that keep working when the network drops.
  result: Used in day-to-day operations at Floorkraft's Abuja branch. Version 2.0 went live in November 2026.
  lesson: A stock system is really a record of who trusted whom with what.
plate:
  src: ../../assets/plates/moonframe-2.svg
  alt: Drawing of a Moonframe 2.0 order with a timeline from goods counted in, to payment, delivery and the day being closed, beside a stock count that is 12 cartons short and waiting for approval.
  caption: Redrawn from the 2.0 screens, with example data.
book:
  cover: moons
  binding: leather
  cloth: '#2C3230'
  foil: '#E8B477'
  paper: '#F3EBDA'
  endpaper: '#86BCE1'
  height: 25
  depth: 16.4
  thickness: 7.4
  spine: [Moonframe]
---

## The problem

Across several jobs I kept meeting the same situation: a business holding five versions of the same number, with no way to agree on one. Stock said one thing, orders another, and payments a third.

## My role

I designed Moonframe and built it with AI assistance. That covers the data model, the rules, the screens and the decisions about what it should refuse to do.

## The approach

Most small stock tools store a total and let people edit it. Once someone does, the reason is gone.

Moonframe stores movements. Goods come in, go out, move between places or get counted, and each entry stays in the record with a name beside it. The total is worked out from the movements, so it can always be explained.

## What it does

- **A home screen for each role.** The owner, manager, storekeeper, dispatcher and cashier each open the app to their own work.
- **Counts that need two people.** A stock count shows the difference and waits for someone else to approve it.
- **Payment before goods.** A bank transfer is checked before the order leaves.
- **Deliveries without a signal.** Dispatch screens keep working when the network drops.
- **Receiving with reasons.** Rejected goods are recorded with a reason, and transfers flag a difference on arrival.
- **Packs and units.** The app converts between packs and single units, so nobody has to.

## Where it is now

Moonframe is used in operations at Floorkraft's Abuja branch. Version 2.0 went live in November 2026.

## What I learned

Stock looks like a counting problem. Most of the time it is a question of trust: who handed what to whom, and whether both of them would say the same thing about it later.
