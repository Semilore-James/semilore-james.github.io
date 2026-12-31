---
title: Logistics Operations Dashboard
kind: Practice project
years: '2026'
summary: Eight Power BI pages for a logistics operation, each built around one question a manager would need to ask. The data is a practice dataset, not a client's.
role: Analysis, data model and dashboard design
tools: [SQL, Power BI, DAX]
topics: [Data, Operations]
order: 6
links:
  - { text: Download all eight pages (PDF), href: '/powerbi.pdf' }
panel:
  problem: A fleet produces a lot of data. The useful part is knowing which of it should change what you do on Monday.
  role: I did all of it, from cleaning the data to designing the pages. This is practice work, not a client project.
  approach: Give each page one operational question to answer, and leave out what does not help answer it.
  implementation: SQL to clean and model the data, DAX for the measures, and Power BI for eight linked pages.
  result: A finished eight-page report covering drivers, routes, fleet, maintenance, fuel, customers, safety and seasons.
  lesson: The hard part of a dashboard is not the charts. It is deciding what each page is for.
plate:
  src: ../../assets/plates/logistics-dashboard.svg
  alt: Drawing of the driver performance page with on-time rate, fuel economy, revenue per mile and a ranking of drivers.
  caption: Redrawn from the first page. It is the first of eight.
gallery: logistics
book:
  cover: routes
  binding: printed
  cloth: '#8FAFC2'
  foil: '#202624'
  paper: '#F2ECDF'
  endpaper: '#D9D3C2'
  height: 25.6
  depth: 16.6
  thickness: 6.6
  spine: [Logistics Operations, Dashboard]
---

## What this is

This is a practice project. The dataset describes a logistics company, but nobody commissioned the work and nothing in it belongs to a client. I built it to practise taking raw data all the way to something a manager could use.

## The problem

A fleet produces a great deal of data: trips, fuel, repairs, incidents, invoices. What does an operations manager need to see to make a good decision, and how do you spread that over several pages without losing the thread?

## The approach

Each page answers one question.

| Page | The question it answers |
| --- | --- |
| Driver performance | Who earns the most per mile, and how does fuel economy move through the year? |
| Route profitability | Which routes still make money after fuel? |
| Fleet utilisation | Are the trucks working, or standing still? |
| Maintenance | What does upkeep cost, and is downtime getting better or worse? |
| Fuel efficiency | Where would a small improvement save the most? |
| Customers | Which accounts matter most, and how is the work split between contract and one-off loads? |
| Safety | How many incidents could have been prevented? |
| Seasons | When do rates and volumes rise and fall? |

## How it was built

SQL cleaned the raw data and set up the relationships between drivers, routes, trucks and money. DAX handled the calculated measures, such as revenue per mile, utilisation and net margin on each route. Power BI brought them together as eight pages with the same layout, where a selection in one chart filters the rest of the page.

## What I learned

The hard part of a dashboard is not the charts. It is deciding what each page is for. That decision is the difference between a report and a wall of charts.
