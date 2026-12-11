import { useLocation } from 'react-router-dom'
import { isGatedPath } from '../config/access'
import ZipLookup from './ZipLookup'

const SKIP = [/^\/$/, /^\/auth(?:\/|$)/i, /^\/privacy\/?$/i, /^\/terms\/?$/i]

export function showsClosingCta(pathname) {
  return !SKIP.some((re) => re.test(pathname)) && !isGatedPath(pathname)
}

export function LookupBand() {
  return (
    <section className="closing-cta finale" aria-labelledby="closing-cta-title">
      <div className="closing-cta-band">
        <h2 id="closing-cta-title">See How Your Reps Voted</h2>
        <ZipLookup place="finale" />
      </div>
    </section>
  )
}

export default function ClosingCta() {
  const { pathname } = useLocation()
  return showsClosingCta(pathname) ? <LookupBand /> : null
}
