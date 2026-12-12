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

beforeEach(() => {
  Object.values(services).forEach((m) => m.mockReset())
  window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })
  window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }
})
afterEach(cleanup)

const renderLanding = () => render(<HelmetProvider><MemoryRouter><Landing /></MemoryRouter></HelmetProvider>)

it('starts no ticker or party-break requests on the homepage', () => {
  const { container } = renderLanding()
  expect(container.querySelector('.floor-ticker, .ft-track')).toBeNull()
  expect(services.getRecentFloorVotes).not.toHaveBeenCalled()
  expect(services.getPartyBreaks).not.toHaveBeenCalled()
})
