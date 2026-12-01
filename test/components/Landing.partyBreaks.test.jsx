import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import { MemoryRouter } from 'react-router-dom'

// The landing page names the members who voted against their party on the
// latest recorded vote, each linked to their member page.

const { services } = vi.hoisted(() => ({
  services: { getRecentFloorVotes: vi.fn(), getPartyBreaks: vi.fn() },
}))

vi.mock('../../src/services/floorVotes', async (importOriginal) => ({
  ...(await importOriginal()), getRecentFloorVotes: services.getRecentFloorVotes, getPartyBreaks: services.getPartyBreaks,
}))
vi.mock('../../src/services/floorSchedule', async (importOriginal) => ({ ...(await importOriginal()), getFloorSchedule: vi.fn().mockResolvedValue(null) }))
vi.mock('../../src/services/congress', () => ({
  getRecentBills: vi.fn().mockResolvedValue([]),
  getFeaturedMembers: vi.fn().mockResolvedValue([]),
  getTrendingBills: vi.fn().mockResolvedValue([]),
}))
vi.mock('../../src/services/userService', () => ({ saveUserAddress: vi.fn() }))

import Landing from '../../src/components/Landing'

const vote = (id, number, yea, nay) => ({ id, chamber: 'Senate', number, question: 'On the Nomination', description: null, bill: null, votedAt: '2026-11-20', yea, nay, result: null })

beforeEach(() => {
  Object.values(services).forEach((m) => m.mockReset())
  window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })
  window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }
})
afterEach(cleanup)

const renderLanding = () => render(<HelmetProvider><MemoryRouter><Landing /></MemoryRouter></HelmetProvider>)

describe('Landing: members who voted against their party', () => {
  it('reads the newest vote with a tally and links each named member', async () => {
    services.getRecentFloorVotes.mockResolvedValue({ votes: [vote('senate-119-2-280', 280, null, null), vote('senate-119-2-274', 274, 49, 41)], recordedThrough: null })
    services.getPartyBreaks.mockResolvedValue([
      { id: 'F000479', name: 'John Fetterman', party: 'D', state: 'PA', position: 'Yea' },
      { id: 'C001035', name: 'Susan Collins', party: 'R', state: 'ME', position: 'Nay' },
    ])
    renderLanding()
    const link = await screen.findByRole('link', { name: 'John Fetterman' })
    expect(services.getPartyBreaks).toHaveBeenCalledWith('senate-119-2-274')
    expect(link.getAttribute('href')).toBe('/politician/F000479-john-fetterman')
    expect(screen.getByRole('link', { name: 'Susan Collins' }).getAttribute('href')).toBe('/politician/C001035-susan-collins')
    const line = link.closest('p')
    expect(line.className).toBe('week-breaks')
    expect(line.textContent).toBe('On the latest vote, Senate roll call 274, voted against their party: John Fetterman (D-PA), Susan Collins (R-ME)')
    expect(screen.getByRole('link', { name: 'Senate roll call 274' }).getAttribute('href')).toBe('/vote/119/senate/2/274')
  })

  it('shows no line when nobody crossed or the read failed', async () => {
    services.getRecentFloorVotes.mockResolvedValue({ votes: [vote('senate-119-2-274', 274, 49, 41)], recordedThrough: null })
    services.getPartyBreaks.mockResolvedValue(null)
    renderLanding()
    await vi.waitFor(() => expect(services.getPartyBreaks).toHaveBeenCalled())
    await new Promise((r) => setTimeout(r, 0))
    expect(document.querySelector('.week-breaks')).toBeNull()
    expect(document.querySelector('a[href^="/politician/"]')).toBeNull()
  })
})
