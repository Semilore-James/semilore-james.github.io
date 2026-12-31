---
title: How I Think About Data as a PM Who Builds Things
date: 2026-05-23
category: Data
intro: The on-chain data looked healthy. By every number on the dashboard, we were acquiring users. We weren't. We were acquiring addresses.
order: 2
panel:
  - heading: What it covers
    text: How a dashboard can be accurate and still answer the wrong question, and the four things I now ask about data before anything gets built. Who is here, is the product working, how do people move through it, and what are they telling you?
  - heading: The part worth keeping
    text: Data doesn't tell you what's happening. It tells you what it was built to count. The rest is your job.
book:
  cover: points
  binding: printed
  cloth: '#CFCABB'
  foil: '#202624'
  paper: '#F4EFE2'
  endpaper: '#D1615F'
  height: 23.6
  depth: 15.8
  thickness: 7.4
  spine: [How I Think About Data, as a PM Who Builds Things]
---

The on-chain data looked healthy. Wallet addresses were growing, transactions were moving, token distribution was spreading across the chart the way you want it to. By every number on the dashboard, we were acquiring users.

We weren't. **We were acquiring addresses.**

A single person can hold twenty wallets. A whale can distribute tokens across hundreds. The metric we were tracking wasn't wrong. It just wasn't measuring what we thought it was measuring. We had built a reporting layer on top of the wrong unit, and every goal we were hitting was a goal we had defined incorrectly.

That was the moment I understood something about data that no dashboard had ever shown me: data doesn't tell you what's happening. It tells you what it was built to count. The rest is your job.

> Data doesn't tell you what's happening. It tells you what it was built to count. The rest is your job.

For a while there was no clear fix. The numbers were technically accurate. Nobody had lied. The dashboard was doing exactly what we built it to do. That was the problem.

The question worth sitting with was simpler than the solution: what did we actually want to know? Not what were we tracking, but what were we trying to understand. Real people choosing the product, returning to it, holding value in it. We had never built anything that could tell us that.

The fix, when it came, was less elegant than I wanted. A second identifier at the point of wallet connection. An email. A social login. Anything that could tie an address to a human being. It wasn't airtight, but it gave us something we hadn't had: a bridge between what the chain recorded and who was actually there.

What shifted wasn't just the metric. It was a habit I didn't have before: asking, before anything gets measured, **what is this actually counting, and is that the same thing as what we want to know.**

## Four Questions. Every Build. In Order.

Most PMs encounter data after the fact. The feature ships, the dashboard populates, someone pulls a report two weeks later. By then, the decisions that shaped what gets measured were already made, quietly, in the architecture, in the events that were or weren't instrumented, in the metrics someone chose to surface and the ones nobody thought to track.

Thinking about data as a layer means making those decisions deliberately, before anything ships. Four questions, every time.

### Identity: who is actually here?

Not users as an aggregate number, but users as distinct people with distinct behaviors inside the same product. Moonframe has at least two different people inside it: the person logging receipts daily and the CEO reading the dashboard weekly. If those two roles get collapsed into one "active user" metric, the number will always look healthier than it is, because one person's daily habit is inflating another person's weekly glance. Identity data isn't about knowing everything about your user. It's about knowing enough to count them correctly.

### Performance: whether the product is working

This is the layer most PMs think they're measuring when they look at dashboards, but often aren't. Performance data is functional: are receipts being captured without errors, is inventory staying in sync, is the dashboard showing accurate figures. It's not about engagement or growth. It's about whether the product is doing what it was built to do. A product that people use despite being broken is not a healthy product. It's a product with tolerant users, and tolerance has a limit.

### Behavior: how people actually move through it

You design a feature with an assumed behavior in mind. The user will do this, then that, then arrive here. Behavior data is where you find out how wrong that assumption was. An expense feature that gets used occasionally isn't a failed feature. It's a question: is it occasional because it's hard to find, because it's incomplete, or because the people using Moonframe genuinely don't expense that often? The data doesn't answer that question. It makes sure you ask it.

### Signal: what people are telling you, directly and indirectly

Reviews, support tickets, churn reasons, beta feedback. This is the only layer that carries intent. Every other layer shows you what happened. Signal data gives you a first draft of why. For a product pre-launch, this layer is almost entirely qualitative, which is exactly why you need to know what you're listening for before the volume picks up. Signal without structure is just noise with good intentions.

These four layers aren't a checklist. They're a sequence of questions that should be live before a single line of code is written. The PM who waits for the data to arrive after launch isn't thinking about data. They're reacting to it.

## Nobody Tells You This When You Start Building

Most product decisions I've seen made in bad faith weren't made by bad people. They were made by people who had the wrong number, or the right number measuring the wrong thing, or no number at all and a deadline anyway. The dashboard looked fine. The goal was green. The product was quietly failing in a way nobody had instrumented.

<aside>

**Thinking about data as a layer doesn't make you an analyst.** It makes you the person in the room who knows what the numbers actually mean, which ones to trust, and which questions they can't answer. That's not a technical skill. It's a thinking habit.

</aside>

And like most thinking habits, it starts before you open any tool, before the first line of code, before the first feature ships.

## The Rules, Simplified

1. Ask what you're counting.
2. Ask if that's the same thing as what you want to know.
3. Ask who is here, really.
4. Ask whether the product is working, not just whether people are using it.
5. Ask how people actually move, not how you designed them to move.
6. Ask what they're telling you that no metric is capturing.
7. Do all of this before the build, not after.

The data doesn't arrive. You design for it, or you go without it.

The rest is just building.
