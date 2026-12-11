// The landing FAQ. Shared by the page (src/components/Landing.jsx) and the
// server-rendered homepage + FAQPage JSON-LD (api/), so what search engines and
// AI answer engines read is exactly what visitors read. Plain text only.
export const LANDING_FAQ = [
  {
    q: 'How do I find out who represents me?',
    a: 'Start with your ZIP code and sign in or create a free account. Add your street address if your state has more than one House district.',
  },
  {
    q: 'What happens to my ZIP code or address?',
    a: 'Your browser uses Zippopotam.us to find your state and the U.S. Census Bureau to match your address to a district. Your ZIP code never reaches our servers.',
  },
  {
    q: 'Do I need an account?',
    a: 'You need a free account to find your representatives or browse bills. Individual votes and public records are open to everyone.',
  },
  {
    q: 'Where does the record come from, and how current is it?',
    a: 'Congress.gov, the House Clerk and the Senate for bills and votes, the U.S. Census Bureau for districts, and the FEC for campaign finance. It is refreshed daily.',
  },
  {
    q: 'Does BallotWatch take a side?',
    a: 'No. Every member gets the same pages and the same facts. We don’t score members, pick “key votes,” or tell you how to feel about a vote.',
  },
  {
    q: 'Can I contact my representative from here?',
    a: 'Yes, about a specific vote. We start your message with the facts of the vote. You write the rest and send it through your representative’s official contact page. We don’t send anything for you, and we don’t save what you write.',
  },
  {
    q: 'Who runs the federal departments?',
    a: 'The President picks the head of each of the 15 executive departments, and the Senate must confirm each one. Congress creates the departments, sets their budgets and oversees them through its committees.',
  },
  {
    q: 'How is AI used?',
    a: 'Only to explain: bills from their official text (or the official summary when the text is too long or not yet published) and what procedural votes decided, always labeled as AI. It never writes as your representative or decides anything for you.',
  },
  {
    q: 'Can developers and AI assistants use the record?',
    a: 'Yes. Every member, vote and bill is free as a public API, as bulk files, and through an MCP server for assistants such as Claude and ChatGPT. Reading needs no key.',
  },
]
