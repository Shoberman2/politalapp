import { afterEach, describe, expect, it, vi } from 'vitest'
import middleware from '../../middleware.js'

afterEach(() => vi.unstubAllEnvs())

const request = (path, method = 'GET') => new Request(`https://preview.example${path}`, { method })

describe('public-record preview routing', () => {
  it('blocks checkout and briefing routes before they run, while public reads pass through', () => {
    vi.stubEnv('VERCEL_ENV', 'preview')
    vi.stubEnv('VITE_BALLOTWATCH_READ_ONLY_PREVIEW', 'true')
    expect(middleware(request('/api/checkout', 'POST')).status).toBe(403)
    expect(middleware(request('/api/briefings')).status).toBe(403)
    expect(middleware(request('/api/briefings/gmail/callback')).status).toBe(403)
    expect(middleware(request('/api/proxy/congress/member'))).toBeUndefined()
  })

  it('does not change production checkout or briefings even with the flag present', () => {
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubEnv('VITE_BALLOTWATCH_READ_ONLY_PREVIEW', 'true')
    expect(middleware(request('/api/checkout', 'POST'))).toBeUndefined()
    expect(middleware(request('/api/briefings'))).toBeUndefined()
  })
})
