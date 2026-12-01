// Members who voted against their own party on one roll call. Shared by the
// server-rendered homepage (api/_lib/renderHome.js) and the landing page
// (src/components/Landing.jsx) so both name the same members.
//
// Only Democrats and Republicans have a party position to break from. A
// party's position is whichever of Yea or Nay most of its voting members
// cast; a tie gives no position. A member breaks with their party when they
// voted Yea or Nay and that is not their party's position. Present and Not
// Voting are never a break. Nothing here is inferred: every name and position
// comes from the recorded vote rows.

import { normalizePosition, partyLetter } from './memberRecord.js'

// rows: [{ position, member: { id, name, party, state } }]
// Returns [{ id, name, party: 'D' | 'R', state, position: 'Yea' | 'Nay' }], sorted by name.
export function partyBreaks(rows) {
  const voters = []
  const counts = { D: { Yea: 0, Nay: 0 }, R: { Yea: 0, Nay: 0 } }
  for (const r of rows || []) {
    const m = r?.member
    if (!m?.id || !m?.name) continue
    const party = partyLetter(m.party)
    const position = normalizePosition(r.position)
    if (!counts[party] || (position !== 'Yea' && position !== 'Nay')) continue
    counts[party][position] += 1
    voters.push({ id: m.id, name: m.name, party, state: m.state || '', position })
  }
  const side = {}
  for (const p of ['D', 'R']) {
    const { Yea, Nay } = counts[p]
    side[p] = Yea > Nay ? 'Yea' : Nay > Yea ? 'Nay' : null
  }
  return voters
    .filter((v) => side[v.party] && v.position !== side[v.party])
    .sort((a, b) => a.name.localeCompare(b.name))
}

// "R-ME"
export function breakSeat(v) {
  return v.state ? `${v.party}-${v.state}` : v.party
}

// How many names the homepage lists before "and N more".
export const PARTY_BREAKS_SHOWN = 12
