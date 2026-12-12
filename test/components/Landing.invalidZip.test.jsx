import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import { MemoryRouter } from 'react-router-dom'
import axios from 'axios'

// An input that is not five digits never leaves the browser: the lookup answers
// in place and says what a ZIP finds versus what a street address finds.

vi.mock('../../src/services/floorVotes', async (importOriginal) => ({
  ...(await importOriginal()),
  getRecentFloorVotes: vi.fn().mockResolvedValue({ votes: [], recordedThrough: null }),
}))
vi.mock('../../src/services/congress', () => ({
  getRecentBills: vi.fn().mockResolvedValue([]),
  getFeaturedMembers: vi.fn().mockResolvedValue([]),
  getTrendingBills: vi.fn().mockResolvedValue([]),
}))
vi.mock('../../src/services/userService', () => ({ saveUserAddress: vi.fn() }))

import GuestRepresentativeLookup from '../../src/components/GuestRepresentativeLookup'

let get
beforeEach(() => {
  get = vi.spyOn(axios, 'get')
  window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })
})
afterEach(() => { cleanup(); get.mockRestore() })

describe('Signed-in ZIP lookup — invalid input', () => {
  it('requests five digits and makes no network call for a non-ZIP', () => {
    const { container } = render(<HelmetProvider><MemoryRouter><GuestRepresentativeLookup /></MemoryRouter></HelmetProvider>)
    const form = container.querySelector('.zip-entry')
    fireEvent.change(form.querySelector('input'), { target: { value: '123a' } })
    fireEvent.submit(form)
    expect(container.querySelector('[role="alert"]').textContent).toBe('Enter a five-digit ZIP code.')
    expect(form.querySelector('input').getAttribute('aria-invalid')).toBe('true')
    expect(get).not.toHaveBeenCalled()
  })
})
