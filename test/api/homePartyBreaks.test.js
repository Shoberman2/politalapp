import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeSupabaseMock } from '../fixtures/supabaseChain.js'

// The homepage's latest vote names the members who voted against their party,
// each linked to their member page (memberPath).
const db = makeSupabaseMock()
vi.mock('../../api/_lib/supabase.js', () => ({ supabaseAdmin: { from: (t) => db.from(t) } }))

import { getHomeVotes } from '../../api/_lib/pages.js'
import { renderHomeBody } from '../../api/_lib/renderHome.js'

const pol = (id, name, party, state) => ({ id, name, party, state })
function seed(votes) {
  db.responses.roll_calls = { data: [{ id: 'senate-119-2-274', bill_id: null, question: 'On the Nomination', description: 'Confirmation: A Judge', voted_at: '2026-11-20' }] }
  db.responses.roll_call_stats = { data: [{ roll_call_id: 'senate-119-2-274', dem_yea: 1, dem_nay: 40, rep_yea: 48, rep_nay: 1, ind_yea: 0, ind_nay: 0 }] }
  db.responses.votes = votes
}

beforeEach(() => db.reset())

describe('homepage latest vote: members who voted against their party', () => {
  it('reads the latest vote rows and links each crossing member to their page', async () => {
    seed({ data: [
      { position: 'Yea', politicians: pol('T000001', 'Tom Tillis', 'Republican', 'NC') },
      { position: 'Yea', politicians: pol('T000002', 'Tim Scott', 'Republican', 'SC') },
      { position: 'Nay', politicians: pol('C001035', 'Susan Collins', 'Republican', 'ME') },
      { position: 'Nay', politicians: pol('D000001', 'Dana Doe', 'Democrat', 'CA') },
      { position: 'Nay', politicians: pol('D000002', 'Dee Roe', 'Democrat', 'NY') },
      { position: 'Yea', politicians: pol('F000479', 'John Fetterman', 'Democrat', 'PA') },
    ] })
    const votes = await getHomeVotes()
    expect(db.ops('votes', 'eq')[0]).toEqual(['eq', 'roll_call_id', 'senate-119-2-274'])
    expect(votes.latest.partyBreaks.map((m) => m.id)).toEqual(['F000479', 'C001035'])

    const html = renderHomeBody({ votes })
    expect(html).toContain('<p class="home-vote-breaks">Voted against their party: <a href="/politician/F000479-john-fetterman">John Fetterman</a> (D-PA), <a href="/politician/C001035-susan-collins">Susan Collins</a> (R-ME)</p>')
    // The existing vote and write-to-your-rep links stay.
    expect(html).toContain('<a href="/vote/119/senate/2/274">How each member voted</a> · <a href="/vote/119/senate/2/274#tell-your-rep">Write to your rep about this vote</a>')
  })

  it('leaves the line out when nobody crossed, and when the votes read fails', async () => {
    seed({ data: [{ position: 'Yea', politicians: pol('R1', 'R One', 'R', 'TX') }] })
    let votes = await getHomeVotes()
    expect(votes.latest.partyBreaks).toEqual([])
    expect(renderHomeBody({ votes })).not.toContain('home-vote-breaks')

    db.reset()
    seed({ data: null, error: { message: 'votes down' } })
    votes = await getHomeVotes()
    expect(votes.latest).not.toBeNull()
    expect(votes.latest.partyBreaks).toBeNull()
    const html = renderHomeBody({ votes })
    expect(html).not.toContain('home-vote-breaks')
    expect(html).not.toContain('/politician/')
  })

  it('lists twelve names, then a count of the rest', () => {
    const list = Array.from({ length: 14 }, (_, i) => ({ id: `M0000${10 + i}`, name: `Member ${10 + i}`, party: 'R', state: 'TX', position: 'Nay' }))
    const votes = { latest: { id: 'house-119-2-5', chamber: 'House', congress: 119, roll: 5, question: 'On Passage', tally: { yea: 1, nay: 1 }, result: null, bill: null, partyBreaks: list }, recent: [] }
    const html = renderHomeBody({ votes })
    expect(html.match(/href="\/politician\//g)).toHaveLength(12)
    expect(html).toContain('(R-TX), and 2 more</p>')
  })
})
