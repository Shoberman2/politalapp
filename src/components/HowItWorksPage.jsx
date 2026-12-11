import { Link } from 'react-router-dom'
import SEO from './SEO'
import BillReader from './BillReader'
import InfoIndex from './InfoIndex'
import { BRAND } from '../config/brand'
import { SHOW_BILL_ALERTS } from '../config/features'
import { AI_NEVER, AI_USES } from '../data/infoPages'
import '../styles/InfoPage.css'

const DEEPER = [
  { to: '/data-sources', title: 'How we get our data', dek: 'Check where each record comes from.' },
  { to: '/methodology', title: 'Methodology', dek: 'How each number and explanation is made.' },
  { to: '/about', title: `About ${BRAND.name}`, dek: 'Explore the open-source project.' },
]

function HowItWorksPage() {
  return (
    <div className="bw info-page how-page">
      <SEO
        title="How It Works"
        description={`How ${BRAND.name} works: read your members' voting record, write to them yourself, and follow what they vote on next. Every fact links to its official source.`}
        path="/how-it-works"
      />

      <section className="ip-hero">
        <div className="ip-inner">
          <h1 className="ip-title">How BallotWatch Works</h1>
          <p className="ip-lede">
            Follow a bill from its text to your representative’s vote.
          </p>
        </div>
      </section>

      <section className="how-reader">
        <h2>What Does This Bill Change?</h2>
        <BillReader />
        <Link className="btn-text" to="/bills">Browse bills</Link>
      </section>

      <section className="how-vote">
        <img src="/gov/primer-vote.jpg" alt="Congress in session" loading="lazy" />
        <div>
          <h2>Check the Vote</h2>
          <p>Open a roll call to see how each member voted. Check the official record or write to your rep.</p>
          <Link className="btn-text" to="/this-week">Pick a vote</Link>
          {SHOW_BILL_ALERTS && <Link className="btn-text" to="/alerts">Follow a bill</Link>}
        </div>
      </section>

      <section>
        <div className="ip-inner">
          <h2>How We Use AI</h2>
          <div className="ip-pair">
            <div className="ip-pair-info">
              <h3>We use AI to</h3>
              <ul>{AI_USES.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
            <div>
              <h3>We never use AI to</h3>
              <ul>{AI_NEVER.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="ip-inner">
          <h2>Sources and Methods</h2>
          <InfoIndex items={DEEPER} />
        </div>
      </section>
    </div>
  )
}

export default HowItWorksPage
