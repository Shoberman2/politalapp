import { afterEach, expect, it, vi } from 'vitest'
import { computeMemberStats } from '../../etl/computeStats.js'
import type { ETLConfig } from '../../etl/types.js'

const config = { supabaseUrl: 'https://example.supabase.co', supabaseServiceKey: 'test-key' } as ETLConfig
const votes = [
  { politician_id: 'P000197', roll_call_id: 'house-119-2-123', position: 'Yea' },
  { politician_id: 'P000197', roll_call_id: 'house-120-1-1', position: 'Nay' },
  { politician_id: 'P000197', roll_call_id: 'senate-120-1-1', position: 'Yea' },
]

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it.each([
  ['2027-01-02T23:00:00Z', 119, 1, 0],
  ['2027-01-03T12:00:00Z', 120, 2, 1],
])('scopes both stats writes to the given Congress on %s', async (now, congress, total, nays) => {
  vi.setSystemTime(new Date(now))
  const writes: Record<string, unknown> = {}
  vi.stubGlobal('fetch', vi.fn(async (input: string, init: RequestInit) => {
    const url = new URL(input)
    const table = url.pathname.split('/').at(-1)!
    if (init.method === 'POST') {
      writes[table] = JSON.parse(init.body as string)
      return new Response(null, { status: 201 })
    }
    if (table === 'politicians') return Response.json([{ id: 'P000197', party: 'D' }])
    const filter = url.searchParams.get('or')
    expect(filter).toBe(`(roll_call_id.like.house-${congress}-%,roll_call_id.like.senate-${congress}-%)`)
    return Response.json(votes.filter((vote) => vote.roll_call_id.split('-')[1] === String(congress)))
  }))

  expect(await computeMemberStats(config)).toEqual({ membersProcessed: 1, errors: [] })
  expect(writes.member_stats).toEqual([
    expect.objectContaining({ congress, total_votes: total, nay_count: nays, yea_count: total - nays }),
  ])
  expect(writes.roll_call_stats).toHaveLength(total)
  expect(writes.roll_call_stats).toEqual(votes
    .filter((vote) => vote.roll_call_id.split('-')[1] === String(congress))
    .map((vote) => expect.objectContaining({ roll_call_id: vote.roll_call_id })))
})
