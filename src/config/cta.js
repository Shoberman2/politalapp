import { DEFAULT_SIGNED_IN_PATH, GUEST_LOOKUP_PATH } from './access'

// The site's one primary action. Same words on every page and in every state
// (nav, hero, closing band, footer), so it never changes after the page loads.
export const CTA_LABEL = 'Find my reps'

export const REPRESENTATIVES_SIGNUP_HREF = `/auth?mode=signup&next=${encodeURIComponent(DEFAULT_SIGNED_IN_PATH)}`

export function lookupHref(user, search) {
  const update = new URLSearchParams(search).get('from') === 'pilot-update'
  const next = GUEST_LOOKUP_PATH + (update ? '?from=pilot-update' : '')
  return user ? next : '/auth?mode=signup&next=' + encodeURIComponent(next)
}
