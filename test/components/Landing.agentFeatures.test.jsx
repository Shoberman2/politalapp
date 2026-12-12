import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, waitFor } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import { MemoryRouter } from 'react-router-dom'

const { services } = vi.hoisted(() => ({
  services: {
    getRecentFloorVotes: vi.fn(),
    getFeaturedMembers: vi.fn(),
    getMemberRecord: vi.fn(),
  },
}))

vi.mock('../../src/services/floorVotes', async (importOriginal) => ({ ...(await importOriginal()), getRecentFloorVotes: services.getRecentFloorVotes }))
vi.mock('../../src/services/memberRecord', () => ({ getMemberRecord: services.getMemberRecord }))
vi.mock('../../src/services/congress', () => ({
  getRecentBills: vi.fn().mockResolvedValue([]),
  getFeaturedMembers: services.getFeaturedMembers,
  getTrendingBills: vi.fn().mockResolvedValue([]),
}))
vi.mock('../../src/services/userService', () => ({ saveUserAddress: vi.fn() }))

import Landing from '../../src/components/Landing'

const record = {
  id: 'B001318', name: 'Becca Balint', chamber: 'house', state: 'VT',
  stats: { total: 10, cast: 9, notVoting: 1 },
  recentVotes: [
    { roll_call_id: 'house-119-2-281', chamber: 'House', roll: 281, question: 'On Passage', bill: { label: 'H.R. 8800' }, position: 'Yea' },
    { roll_call_id: 'house-119-2-280', chamber: 'House', roll: 280, question: 'On Motion to Recommit', bill: null, position: 'Nay' },
  ],
}

function renderLanding() {
  return render(<HelmetProvider><MemoryRouter><Landing /></MemoryRouter></HelmetProvider>)
}

beforeEach(() => {
  Object.values(services).forEach((m) => m.mockReset())
  services.getFeaturedMembers.mockResolvedValue([])
  services.getMemberRecord.mockResolvedValue(null)
  window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })
})
afterEach(cleanup)

describe('Landing: bill and member records', () => {
  it('pairs the bill excerpt with the source on desktop and mobile', () => {
    const { container } = renderLanding()
    const feature = container.querySelector('.feature-activity')
    expect(feature.textContent).toContain('Social Security Fairness Act')
    expect(feature.querySelector('.bill-figure').href).toContain('BILLS-118hr82enr.pdf')
    expect(feature.querySelector('source').srcset).toBe('/hr82-mobile.png')
    expect(feature.querySelector('img').alt).toContain('striking paragraph (5)')
    expect(feature.querySelector('a[href="/this-week"]')).toBeTruthy()
  })

  it('links real people and votes to public records', async () => {
    services.getRecentFloorVotes.mockResolvedValue({ votes: [] })
    services.getFeaturedMembers.mockResolvedValue([{ name: 'Balint, Becca', state: 'VT', chamber: 'house', bioguideId: record.id }])
    services.getMemberRecord.mockResolvedValue(record)
    const { container } = renderLanding()
    await waitFor(() => expect(container.querySelector('.mk-rec-vote')).not.toBeNull())
    const row = container.querySelector('.mk-rep')
    expect(row.textContent).toContain('Becca Balint')
    expect(row.textContent).toContain('Vermont')
    expect(row.getAttribute('href')).toBe('/politician/B001318-becca-balint/record')
    expect(container.querySelector('a[href$="#tell-your-rep"]').getAttribute('href')).toBe('/vote/119/house/2/281#tell-your-rep')
    expect(container.querySelector('.mk-rec-vote').getAttribute('href')).toBe('/vote/119/house/2/281')
  })

  it('keeps the bill readable if the member feed fails', async () => {
    services.getFeaturedMembers.mockRejectedValue(new Error('offline'))
    const { container } = renderLanding()
    await waitFor(() => expect(container.querySelector('.feature-votes .mk-unavailable')).toBeTruthy())
    expect(container.querySelector('.features .mk-skel')).toBeNull()
    expect(container.querySelector('.bill-figure img')).toBeTruthy()
    expect(container.querySelector('a[href$="#tell-your-rep"]')).toBeNull()
  })
})
