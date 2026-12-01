import { describe, it, expect } from 'vitest'
import { partyBreaks, breakSeat } from '../../shared/partyBreaks.js'

const row = (id, name, party, state, position) => ({ position, member: { id, name, party, state } })

describe('partyBreaks', () => {
  it('names the Yea/Nay voters who went against their party majority, sorted by name', () => {
    const rows = [
      row('R1', 'Rae Adams', 'Republican', 'TX', 'Yea'),
      row('R2', 'Rob Baker', 'R', 'OH', 'Yea'),
      row('R3', 'Susan Collins', 'Republican', 'ME', 'Nay'),
      row('D1', 'Dan Diaz', 'Democrat', 'CA', 'Nay'),
      row('D2', 'Dee Evans', 'D', 'NY', 'Nay'),
      row('D3', 'John Fetterman', 'Democrat', 'PA', 'Yea'),
      row('D4', 'Not Here', 'Democrat', 'WA', 'Not Voting'),
      row('D5', 'Pat Present', 'Democrat', 'OR', 'Present'),
      row('I1', 'Angus King', 'Independent', 'ME', 'Yea'),
    ]
    expect(partyBreaks(rows)).toEqual([
      { id: 'D3', name: 'John Fetterman', party: 'D', state: 'PA', position: 'Yea' },
      { id: 'R3', name: 'Susan Collins', party: 'R', state: 'ME', position: 'Nay' },
    ])
  })

  it('names nobody from a party that split evenly, and skips rows with no member', () => {
    const rows = [
      row('D1', 'A', 'D', 'CA', 'Yea'), row('D2', 'B', 'D', 'NY', 'Nay'),
      row('R1', 'C', 'R', 'TX', 'Nay'), row('R2', 'D', 'R', 'OH', 'Nay'),
      { position: 'Yea', member: null },
    ]
    expect(partyBreaks(rows)).toEqual([])
    expect(partyBreaks(null)).toEqual([])
  })

  it('normalizes positions and writes the seat as party-state', () => {
    const rows = [row('R1', 'X', 'R', 'TX', 'yes'), row('R2', 'Y', 'R', 'OH', 'Aye'), row('R3', 'Z', 'R', 'ME', 'No')]
    const [z] = partyBreaks(rows)
    expect(z).toMatchObject({ id: 'R3', position: 'Nay' })
    expect(breakSeat(z)).toBe('R-ME')
    expect(breakSeat({ party: 'D', state: '' })).toBe('D')
  })
})
