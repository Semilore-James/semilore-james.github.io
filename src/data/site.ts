export const SITE = {
  name: 'Semilore Atolagbe',
  descriptor: 'Business Operations · Systems · Technology',
  location: 'Abuja, Nigeria',
  /**
   * The public contact address. Set CONTACT_EMAIL when building: in a local .env file, or as a
   * repository variable on GitHub. Without it the site leaves out the form and points to LinkedIn.
   */
  email: (import.meta.env.CONTACT_EMAIL as string | undefined)?.trim() || null,
  linkedin: 'https://www.linkedin.com/in/semilore-atolagbe',
  github: 'https://github.com/Semilore-James',
  x: 'https://x.com/the_semilore',
  cv: '/Semilore_Atolagbe_CV.pdf',
  description: 'I work across business operations, systems and technology, helping individuals understand their problems and put practical solutions in place.',
  /**
   * Where the enquiry form is sent. GitHub Pages cannot receive forms, so while this is null the
   * form writes an email in the visitor's own email app. See "Contact form" in the README.
   */
  formEndpoint: null as string | null,
};
export const NAV = [
  { text: 'Library', href: '/library/' },
  { text: 'Writing', href: '/writing/' },
  { text: 'About', href: '/about/' },
  { text: 'Experience', href: '/experience/' },
  { text: 'Contact', href: '/contact/' },
];
export const HELP = [
  { title: 'Operations and process improvement', text: 'Finding out how the work really moves, then fixing the step where it stops.' },
  { title: 'Business systems implementation', text: 'Choosing, setting up, moving to and teaching the tool a team will run on.' },
  { title: 'Internal tools and automation', text: 'Building the small thing that no off-the-shelf product does for you.' },
  { title: 'Reporting and data visibility', text: 'Turning scattered numbers into a view that helps someone decide.' },
];
