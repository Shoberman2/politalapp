import { Link, useLocation } from 'react-router-dom'
import { CTA_HREF, CTA_LABEL, REPRESENTATIVES_SIGNUP_HREF } from '../config/cta'
import { GUEST_LOOKUP_PATH, isGatedPath } from '../config/access'
import { useAuth } from '../context/AuthContext'

// Every public interior page ends on one statement and the primary action.
// Left out where it would be noise: the landing (it closes on its own ZIP
// lookup), sign-in, the legal pages, and the signed-in app.
const SKIP = [/^\/$/, /^\/auth(?:\/|$)/i, /^\/privacy\/?$/i, /^\/terms\/?$/i]

export function showsClosingCta(pathname) {
  return pathname.replace(/\/$/, '').toLowerCase() !== GUEST_LOOKUP_PATH &&
    !SKIP.some((re) => re.test(pathname)) && !isGatedPath(pathname)
}

function ClosingCta() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  if (!showsClosingCta(pathname)) return null
  return (
    <section className="closing-cta" aria-labelledby="closing-cta-title">
      <div className="closing-cta-band">
        <h2 id="closing-cta-title">See How Your Reps Voted</h2>
        <Link className="btn-primary" to={user ? REPRESENTATIVES_SIGNUP_HREF : CTA_HREF}>{CTA_LABEL}</Link>
      </div>
    </section>
  )
}

export default ClosingCta
