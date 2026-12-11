import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { track } = vi.hoisted(() => ({ track: vi.fn() }))
vi.mock('@vercel/analytics', () => ({ track }))

import {
  hasLookupPilot, joinLookupPilot, leaveLookupPilot, lookupPilotInvite,
  recordPilotMatch, recordPilotRecordClick, recordPilotStart, redactLookupPilotEvent,
} from '../../src/services/lookupPilot'

const invite = '?joinPilot=2027-01-11'
const setTime = value => vi.setSystemTime(new Date(value))

beforeEach(() => {
  vi.useFakeTimers()
  setTime('2027-01-11T05:00:00Z') // midnight Eastern on the first Monday
  localStorage.clear()
  track.mockClear()
})
afterEach(() => vi.useRealTimers())

describe('opt-in lookup pilot', () => {
  it('normalizes the collector URL for pilot events only', () => {
    const url = 'https://www.ballotwatch.io/politician/G000599-daniel-goldman/record?joinPilot=2027-01-11#results'
    const clicked = { type: 'event', url, payload: { name: 'rep_pilot_record_clicked', data: { week: 1 } } }
    expect(redactLookupPilotEvent(clicked)).toEqual({
      ...clicked, url: 'https://www.ballotwatch.io/find-my-representative',
    })
    const shared = { ...clicked, payload: { name: 'record_shared' } }
    const pageview = { type: 'pageview', url }
    expect(redactLookupPilotEvent(shared)).toBe(shared)
    expect(redactLookupPilotEvent(pageview)).toBe(pageview)
  })
  it('starts only after consent, and records first and subsequent weekly lookups without identifiers', () => {
    recordPilotStart()
    expect(track).not.toHaveBeenCalled()
    expect(joinLookupPilot(invite)).toBe(true)
    recordPilotStart()
    recordPilotStart()
    recordPilotMatch('123 Main St')
    recordPilotMatch('senate')
    recordPilotMatch('house')
    recordPilotMatch('house')
    recordPilotRecordClick()
    recordPilotRecordClick()
    setTime('2027-01-18T04:59:59Z')
    recordPilotMatch('house', true)
    setTime('2027-01-18T05:00:00Z')
    recordPilotMatch('house', true)
    setTime('2027-01-25T05:00:00Z')
    recordPilotMatch('house')
    expect(track.mock.calls).toEqual([
      ['rep_pilot_start', { week: 1 }],
      ['rep_pilot_result', { week: 1, match: 'senate', firstThisWeek: true, returned: false, firstReturn: false, source: 'other' }],
      ['rep_pilot_result', { week: 1, match: 'house', firstThisWeek: false, returned: false, firstReturn: false, source: 'other' }],
      ['rep_pilot_record_clicked', { week: 1 }],
      ['rep_pilot_result', { week: 2, match: 'house', firstThisWeek: true, returned: true, firstReturn: true, source: 'update' }],
      ['rep_pilot_result', { week: 3, match: 'house', firstThisWeek: true, returned: true, firstReturn: false, source: 'other' }],
    ])
  })

  it('does not count a first-ever success in week two as a return', () => {
    joinLookupPilot(invite)
    recordPilotStart()
    setTime('2027-01-18T05:00:00Z')
    recordPilotMatch('house')
    expect(track).toHaveBeenLastCalledWith('rep_pilot_result', expect.objectContaining({ returned: false }))
    setTime('2027-01-25T05:00:00Z')
    recordPilotMatch('house')
    expect(track).toHaveBeenLastCalledWith('rep_pilot_result', expect.objectContaining({ returned: false }))
  })

  it('validates the invite week, expires enrollment and honors leaving the study', () => {
    expect(lookupPilotInvite('?joinPilot=2027-01-12')).toBeNull()
    expect(lookupPilotInvite('?joinPilot=2027-01-18')).toBeNull()
    expect(lookupPilotInvite('?joinPilot=2027-13-11')).toBeNull()
    expect(joinLookupPilot(invite)).toBe(true)
    leaveLookupPilot()
    recordPilotStart()
    expect(hasLookupPilot()).toBe(false)
    expect(track).not.toHaveBeenCalled()
    expect(joinLookupPilot(invite)).toBe(true)
    setTime('2027-02-01T05:00:00Z')
    expect(hasLookupPilot()).toBe(false)
    expect(joinLookupPilot(invite)).toBe(false)
  })
})
