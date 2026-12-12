import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import { MemoryRouter } from 'react-router-dom'

const { services } = vi.hoisted(() => ({
  services: {
    getRecentFloorVotes: vi.fn(),
    getRecentBills: vi.fn(),
    getFeaturedMembers: vi.fn(),
    getTrendingBills: vi.fn(),
    getDistrictFromAddress: vi.fn(),
    saveUserAddress: vi.fn(),
  },
}))

vi.mock('../../src/services/floorVotes', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, getRecentFloorVotes: services.getRecentFloorVotes }
})
vi.mock('../../src/services/memberRecord', () => ({
  getMemberRecord: vi.fn().mockResolvedValue(null),
}))
vi.mock('../../src/services/congress', () => ({
  getRecentBills: services.getRecentBills,
  getFeaturedMembers: services.getFeaturedMembers,
  getTrendingBills: services.getTrendingBills,
}))
vi.mock('../../src/services/userService', () => ({
  saveUserAddress: services.saveUserAddress,
}))
vi.mock('../../src/services/district', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, getDistrictFromAddress: services.getDistrictFromAddress }
})

import Landing from '../../src/components/Landing'

function renderLanding() {
  return render(
    <HelmetProvider>
      <MemoryRouter>
        <Landing />
      </MemoryRouter>
    </HelmetProvider>
  )
}

beforeEach(() => {
  Object.values(services).forEach((m) => m.mockReset())
  services.getRecentBills.mockResolvedValue([])
  services.getFeaturedMembers.mockResolvedValue([])
  services.getTrendingBills.mockResolvedValue([])

  // jsdom ships neither of these, and Landing uses both (reduced-motion query,
  // reveal animations, the scroll-triggered closing clip).
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })
  window.IntersectionObserver = class {
    constructor(cb) { this.cb = cb }
    // Reveal straight away so rows aren't left at opacity 0.
    observe(el) { this.cb([{ isIntersecting: true, target: el }]) }
    unobserve() {}
    disconnect() {}
  }
  window.HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined)
  window.HTMLMediaElement.prototype.pause = vi.fn()
})

afterEach(cleanup)

describe('Landing — "See every vote" step', () => {
  it('keeps both lookup actions explicitly named', async () => {
    renderLanding()

    const buttons = await screen.findAllByRole('link', { name: 'Find my reps' })
    expect(buttons).toHaveLength(2)
    buttons.forEach((button) => {
      expect(button).toHaveAttribute('href', '/auth?mode=signup&next=%2Ffind-my-representative')
      // A word button on every screen size: no arrow-only state.
      expect(button.textContent).toBe('Find my reps')
      expect(button.querySelector('svg')).toBeNull()
    })
  })

  it('shows the vote record feature as a member record card, with no duplicated list', () => {
    // 2026-11-14: the three-row vote list repeated the hero ticker, and the
    // "Any record in 60 seconds" section repeated this one. They are one
    // section now, illustrated by the record card (skeleton until it loads).
    const { container } = renderLanding()
    expect(container.querySelector('.mock-votes')).toBeNull()
    const card = container.querySelector('.feature-votes .mock-record')
    expect(card).not.toBeNull()
    expect(card.querySelectorAll('.mk-skel').length).toBeGreaterThan(0)
  })

  it.each(['hero', 'finale'])('opens signup from the %s without collecting a ZIP', (place) => {
    const { container } = renderLanding()
    const section = container.querySelector('.' + place)
    expect(section.querySelector('input')).toBeNull()
    expect(section.querySelector('.lookup-action').getAttribute('href')).toBe('/auth?mode=signup&next=%2Ffind-my-representative')
    expect(sessionStorage.getItem('bw-pending-zip')).toBeNull()
    expect(services.getDistrictFromAddress).not.toHaveBeenCalled()
    sessionStorage.clear()
  })

  it('shows members and a bill example before individual voting records', () => {
    const { container } = renderLanding()
    const features = container.querySelectorAll('.features article.feature')
    expect(features.length).toBe(3)
    expect([...features].map((f) => f.className.replace('feature feature-', ''))).toEqual(
      ['find', 'activity', 'votes'])
    expect(container.querySelector('a[href="/alerts"]')).toBeNull()
    features.forEach((f) => {
      expect(f.querySelector('h2')).not.toBeNull()
      const link = f.querySelector('a.btn-text')
      expect(link).not.toBeNull()
      // Word links: no arrow class, no arrow glyph, no icon.
      expect(link.className).not.toMatch(/btn-go/)
      expect(link.textContent).not.toMatch(/[→↗›]/)
      expect(link.querySelector('svg')).toBeNull()
    })
  })

  it('answers common questions in an FAQ', () => {
    const { container } = renderLanding()
    // Each question opens its answer in place (2026-11-16); one group, so
    // opening one closes the last.
    const items = [...container.querySelectorAll('.faq details.faq-item')]
    expect(items.length).toBeGreaterThanOrEqual(5)
    items.forEach((d) => {
      expect(d.getAttribute('name')).toBe('landing-faq')
      expect(d.querySelector('summary').textContent.trim()).toMatch(/\?$/)
      expect(d.querySelector('p').textContent.length).toBeGreaterThan(20)
    })
    expect(container.querySelector('.faq').textContent).toMatch(/Can I contact my representative from here\?/)
    // No link in the section head: links sit at the foot of a section.
    expect(container.querySelector('.faq a')).toBeNull()
  })
})

describe('Landing — record-first hero (2026-10 redesign)', () => {
  it('keeps the homepage focused on congressional records', () => {
    const { container } = renderLanding()
    expect(container.querySelector('.hero-title').textContent).toBe('Who’s in Congress?')
    expect(container.querySelector('.hero-mission').textContent).toContain('what they voted on')
    expect(container.querySelector('video, .primer, .more-records, .gov-ladder, .bill-reader')).toBeNull()
    expect(container.querySelector('details:not(.faq-item)')).toBeNull()
    expect(services.getTrendingBills).not.toHaveBeenCalled()
  })

  it('never mentions offices, the members list or a price (2026-11-17)', () => {
    const { container } = renderLanding()
    expect(container.querySelector('.feature-offices')).toBeNull()
    expect(container.querySelector('a[href="/offices"]')).toBeNull()
    expect(container.querySelector('a[href="/all"]')).toBeNull()
    expect(container.textContent).not.toMatch(/free trial|pilot|\$\d|pricing/i)
  })

  it('has no dark concept band, no offices band and no italic headline accents', () => {
    const { container } = renderLanding()
    expect(container.querySelector('.ai')).toBeNull()
    expect(container.querySelector('.offices-band')).toBeNull()
    expect(container.querySelectorAll('h1 em, h2 em, h3 em').length).toBe(0)
    expect(container.textContent).not.toMatch(/what we’re building toward/i)
  })

  it('keeps the ZIP privacy claim in the FAQ, not under the hero lookup', () => {
    const { container } = renderLanding()
    expect(container.querySelector('.lookup-hint')).toBeNull()
    const faq = container.querySelector('.faq').textContent
    expect(faq.match(/Your ZIP code never reaches our servers\./g)).toHaveLength(1)
  })

  it('has no small labels above the feature headlines', () => {
    const { container } = renderLanding()
    expect(container.querySelectorAll('.features .section-kicker').length).toBe(0)
    expect(container.querySelector('.primer-kicker')).toBeNull()
  })
})
