import { Link, useLocation } from 'react-router-dom'
import { isGatedPath } from '../config/access'
import { useAuth } from '../context/AuthContext'
import { CTA_LABEL, lookupHref } from '../config/cta'
import { recordPilotStart } from '../services/lookupPilot'

export function LookupAction() {
  const { user } = useAuth()
  const { search } = useLocation()
  return <Link className="btn-primary lookup-action" to={lookupHref(user, search)} onClick={recordPilotStart}>{CTA_LABEL}</Link>
}

const SKIP = [/^\/$/, /^\/auth(?:\/|$)/i, /^\/privacy\/?$/i, /^\/terms\/?$/i]

export function showsClosingCta(pathname) {
  return !SKIP.some((re) => re.test(pathname)) && !isGatedPath(pathname)
}

export function LookupBand() {
  return (
    <section className="closing-cta finale" aria-labelledby="closing-cta-title">
      <div className="closing-cta-band">
        <h2 id="closing-cta-title">See How Your Reps Voted</h2>
        <LookupAction />
      </div>
    </section>
  )
}

export default function ClosingCta() {
  const { pathname } = useLocation()
  return showsClosingCta(pathname) ? <LookupBand /> : null
}
