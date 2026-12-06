// The public members index (/members), shared by the server loader and
// renderer (api/_lib/pages.js, api/_lib/renderMembers.js) and the React page,
// so the prerendered list and the client list are the same members, grouped
// and described the same way.

import { houseDistrict, houseSeatTitle, ordinalCongress } from './memberRecord.js'
import { isDelegateJurisdiction } from './atLargeStates.js'

import { getCurrentCongress } from './congressCalendar.js'

export const MEMBERS_H1 = 'Members of Congress'

export function membersIndexTitle(congress) {
  return congress ? `${MEMBERS_H1}, ${ordinalCongress(congress)} Congress` : MEMBERS_H1
}

export function membersIndexDescription(congress) {
  const session = congress ? ` of the ${ordinalCongress(congress)} U.S. Congress` : ' of the U.S. Congress'
  return `Every member${session} with a recorded vote: senators, representatives and delegates, each linked to a source-cited voting record.`
}

async function allRows(query, orderBy) {
  const rows = []
  const pageSize = 1000
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await query().order(orderBy).range(offset, offset + pageSize - 1)
    if (error) throw new Error(error.message)
    rows.push(...(data || []))
    if (!data || data.length < pageSize) return rows
  }
}

export async function loadMembersIndex(supabase, now = new Date()) {
  const current = getCurrentCongress(now)
  const statsQuery = () => supabase.from('member_stats').select('congress, politician_id')
    .gt('total_votes', 0)
  const { data: latest, error } = await statsQuery().lte('congress', current)
    .order('congress', { ascending: false }).limit(1).maybeSingle()
  if (error) throw new Error(error.message)
  const congress = latest?.congress ?? current

  const [politicians, stats, openTerms] = await Promise.all([
    allRows(() => supabase.from('politicians').select('id, name, chamber, state, district, party'), 'id'),
    allRows(() => statsQuery().eq('congress', congress), 'politician_id'),
    allRows(() => supabase.from('member_congress_terms').select('bioguide_id, congress, district')
      .eq('congress', congress).is('term_end', null), 'bioguide_id'),
  ])
  const members = shapeMembers({ politicians, votedIds: new Set(stats.map((row) => row.politician_id)), openTerms })
  return { congress, members, total: members.length }
}

export const MEMBER_GROUPS = [
  ['senate', 'Senate'],
  ['house', 'House of Representatives'],
  ['delegates', 'Delegates and Resident Commissioner'],
  ['former', 'Left office or replaced during recorded votes'],
]

export function memberSeat(m) {
  if (m.chamber === 'senate') return 'Senator'
  return `${houseSeatTitle(m.state)}${m.district ? `, district ${m.district}` : ''}`
}

// Politicians with at least one recorded vote (the same gate as
// sitemap-members.xml and the member pages), each marked current or not.
//   politicians  rows: id, name, chamber, state, district, party
//   votedIds     Set of politician ids with total_votes > 0
//   openTerms    member_congress_terms rows with no term_end: bioguide_id, congress, district
export function shapeMembers({ politicians, votedIds, openTerms }) {
  const open = new Map()
  for (const t of openTerms || []) {
    const prev = open.get(t.bioguide_id)
    if (!prev || Number(t.congress) > Number(prev.congress)) open.set(t.bioguide_id, t)
  }
  // If the terms table gave us nothing, every member counts as current rather
  // than the whole list landing under "former".
  const termsKnown = open.size > 0
  return (politicians || []).filter((p) => votedIds.has(p.id)).map((p) => {
    const term = open.get(p.id)
    const district = p.chamber === 'house' ? houseDistrict(p.state, p.district ?? term?.district ?? null) : null
    return {
      id: p.id,
      name: p.name,
      chamber: p.chamber,
      state: p.state,
      district: district == null ? null : String(district),
      party: p.party,
      current: termsKnown ? open.has(p.id) : true,
    }
  })
}

export function groupMembers(members) {
  const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''))
  const current = members.filter((m) => m.current)
  return {
    senate: current.filter((m) => m.chamber === 'senate').sort(byName),
    house: current.filter((m) => m.chamber === 'house' && !isDelegateJurisdiction(m.state)).sort(byName),
    delegates: current.filter((m) => m.chamber === 'house' && isDelegateJurisdiction(m.state)).sort(byName),
    former: members.filter((m) => !m.current).sort(byName),
  }
}
