/** Work history. The Experience page and the CV are both made from this file. */
export interface Role { title: string; dates: string; from: string; points: string[] }
export interface Place { name: string; where: string; roles: Role[]; related?: { text: string; href: string }[] }

export const PLACES: Place[] = [
  {
    name: 'Floorkraft', where: 'Abuja, Nigeria',
    related: [{ text: 'How three branches came to work the same way', href: '/library/floorkraft/' }, { text: 'The stock investigation', href: '/library/stock-investigation/' }],
    roles: [
      { title: 'IT Manager', dates: 'October 2026 to present', from: '2026-10', points: [
        'Manage website hosting, domains, company email, internal applications and system access.',
        'Administer the internal inventory system and the workflow accounts.',
        'Reviewed staff email use, consolidated unused mailboxes and reorganised company email routing.',
      ] },
      { title: 'Project Manager', dates: 'June 2025 to present', from: '2025-06', points: [
        'Designed the company’s operating workflow, moved operations from WhatsApp to ClickUp, and onboarded the whole company across three branches.',
        'Set up departmental workspaces, job stages, task dependencies and assignments, then tested the workflows and trained staff.',
        'Documented operations, onboarding and offboarding, access and password procedures, and handovers.',
        'Built a dashboard on the ClickUp API for Abuja, Lagos and Port Harcourt, covering repeat customers, measurement-to-installation conversion, sales output, rectification rates and seasonal volumes.',
        'Led a physical stock count and reconciliation that identified more than 1,000 unaccounted-for cartons, and strengthened receiving, transfer and delivery checks.',
        'Introduced Moonframe for business operations at the Abuja branch.',
      ] },
    ],
  },
  {
    name: 'Ortho Technologies', where: 'Abuja, Nigeria',
    related: [{ text: 'The social analytics tracker', href: '/library/social-analytics-tracker/' }],
    roles: [{ title: 'Product Manager', dates: 'July 2025 to July 2026', from: '2025-07', points: [
      'Joined MyQRMenu after its first build. Interviewed users, reviewed how they used existing features, and turned what they asked for into development recommendations.',
      'Tested the application by hand, reported bugs, and supported changes to pricing and user access.',
      'Coordinated marketing across seven products and built a tracker combining Instagram and Facebook reporting.',
      'Moved internal project workflows from Jira to ClickUp after a system disruption.',
      'Co-organised two React Native Nigeria events and produced 12 internal newsletters.',
    ] }],
  },
  {
    name: 'Pennyfy', where: 'Remote',
    roles: [{ title: 'Project Manager, Intern', dates: 'November 2024 to January 2025', from: '2024-11', points: ['Wrote product requirements, user stories and acceptance criteria for the development team.'] }],
  },
  {
    name: 'VyneStudios', where: 'Remote',
    roles: [{ title: 'Technical Product Manager', dates: 'June 2023 to February 2024', from: '2023-06', points: [
      'Worked with the founder and technical team on the scope, first interfaces and mechanics of two Web3 apps that launched on Google Play.',
      'Developed an early version of VyneChain in Flutter and reviewed code contributions.',
      'Grew two user communities to more than 200 members each, and managed six moderators and temporary staff.',
    ] }],
  },
  {
    name: 'Ethnicart', where: 'Remote',
    roles: [{ title: 'Executive Assistant to the CEO', dates: 'February 2023 to October 2024', from: '2023-02', points: ['Managed executive communications and scheduling, vetted Canadian food vendors, documented what they offered, and prepared pitch materials.'] }],
  },
  {
    name: 'Webmet Creatives', where: 'Remote',
    roles: [{ title: 'Project Manager', dates: 'October 2022 to September 2023', from: '2022-10', points: ['Coordinated client web projects as the main contact, and solved problems on clients’ WordPress sites.'] }],
  },
  {
    name: 'Floorkraft', where: 'Abuja, Nigeria',
    roles: [{ title: 'Operations Project Manager, Intern', dates: 'March to October 2021', from: '2021-03', points: ['Moved operational workflows to Trello, with rules for task assignment, deadline reminders and tracking communication.'] }],
  },
];

export const EDUCATION = [
  { title: 'Postgraduate Diploma, Computer Science', place: 'In progress', date: 'Expected September 2027' },
  { title: 'Data Analytics Certificate', place: 'TS Academy', date: 'July 2026' },
  { title: 'B.Eng., Mechanical Engineering', place: 'Federal University of Technology, Minna', date: '2024' },
];

export const SKILLS = [
  { title: 'Implementation and analysis', text: 'Process assessment, requirements, workflow design, system configuration, migration, manual testing, training, adoption and operating procedures.' },
  { title: 'Operations and product', text: 'User research, feature assessment, scoping, stakeholder coordination, stock reconciliation, operational controls and process improvement.' },
  { title: 'Reporting and systems', text: 'Excel, Power Query, Power BI, DAX, ClickUp and its API, Jira, Trello, Notion, WordPress, domain and email administration. SQL and PostgreSQL, developing.' },
];

export const CV_PROJECTS = [
  { title: 'Moonframe', text: 'An operations platform for stock, orders, deliveries and money, designed and built independently with AI-assisted development in React, TypeScript, Supabase and PostgreSQL. Used in operations at Floorkraft’s Abuja branch.', link: 'moonframe.live' },
  { title: 'Jotstak', text: 'A code-first documentation tool: an open-source VS Code extension with a web playground.', link: 'jotstak.pages.dev' },
  { title: 'Logistics Operations Dashboard', text: 'Practice project. Eight Power BI pages built with SQL and DAX, covering drivers, routes, fleet, fuel, safety and seasonal trends.', link: 'semilore-james.github.io/library' },
  { title: 'The Palmridge Problem', text: 'Practice project. Reviewed a simulated 150,000-row sales dataset in Excel and Power Query, with five pivot analyses and a written report.', link: 'semilore-james.github.io/cases' },
];
