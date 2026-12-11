import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import { MemoryRouter } from 'react-router-dom'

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

it('loads ticker votes without fetching party breaks for the retired floor section', async () => {
  services.getRecentFloorVotes.mockResolvedValue({ votes: [vote('senate-119-2-274', 274, 49, 41)], recordedThrough: null })
  const { container } = renderLanding()
  await vi.waitFor(() => expect(container.querySelector('a[href*="/vote/"]')).toBeTruthy())
  expect(services.getPartyBreaks).not.toHaveBeenCalled()
})
