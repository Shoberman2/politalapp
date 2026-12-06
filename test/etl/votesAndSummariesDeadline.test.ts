import { afterEach, describe, expect, it, vi } from 'vitest'

// Deadlines on the two remaining open-ended loops of the daily job: fetching
// each roll call's member votes, and the AI summary pass. See
// runSurvivesSlowCongressGov.test.ts for why the job needs them.

const congressApi = vi.hoisted(() => ({ calls: [] as string[] }))
const ai = vi.hoisted(() => ({ calls: 0 }))

vi.mock('../../etl/utils.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../etl/utils.js')>()),
  logger: { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} },
  sleep: async () => {},
  fetchCongressApi: async (endpoint: string) => {
    congressApi.calls.push(endpoint)
    if (endpoint === '/house-vote/119') {
      return {
        houseRollCallVotes: [
          { congress: 119, rollCallNumber: 330, sessionNumber: 2, startDate: '2026-12-04T15:00:00Z' },
          { congress: 119, rollCallNumber: 331, sessionNumber: 2, startDate: '2026-12-04T16:00:00Z' },
        ],
      }
    }
    if (endpoint.startsWith('/member')) return { members: [] }
    // A roll call's detail or member list: an empty answer is enough here.
    if (/^\/house-vote\/119\/\d+\/\d+/.test(endpoint)) return {}
    throw new Error(`Congress API error: 404 Not Found for ${endpoint}`)
  },
}))

vi.mock('../../etl/load.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../etl/load.js')>()),
  getBillsNeedingSummaries: async () => [
    { id: '119-hr-1', title: 'A Real Title Act', crs_summary: 'What it does.' },
    { id: '119-hr-2', title: 'Another Real Act', crs_summary: 'What it does.' },
  ],
  updateBillSummary: async () => true,
}))

const config = {
  congressApiKey: 'k', supabaseUrl: 'u', supabaseServiceKey: 's', openaiApiKey: 'sk-test',
  daysBack: 7, maxVotesPerRun: 100, dryRun: true,
} as never

describe('deadlines on roll calls and AI summaries', () => {
  afterEach(() => {
    congressApi.calls.length = 0
    ai.calls = 0
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  // senate.gov is reached with plain fetch; answer 404 so only the House path runs.
  const stubFetch = () =>
    vi.stubGlobal('fetch', async (url: string) => {
      if (String(url).includes('api.openai.com')) {
        ai.calls++
        return new Response(JSON.stringify({ choices: [{ message: { content: 'A plain summary.' } }] }), { status: 200 })
      }
      return new Response('not found', { status: 404 })
    })

  it('fetches no roll call after the deadline, and keeps what it already has', async () => {
    stubFetch()
    const { extractRecentVotes } = await import('../../etl/extractHouseVotes')
    const votes = await extractRecentVotes(config, new Date('2026-12-06T06:00:00Z'), Date.now() - 1)

    expect(votes).toEqual([])
    // The list is read; no roll call's member votes are requested.
    expect(congressApi.calls).toContain('/house-vote/119')
    expect(congressApi.calls.filter((c) => /^\/house-vote\/119\/\d+\/\d+/.test(c))).toEqual([])
  })

  it('without a deadline every roll call in the window is requested, as before', async () => {
    stubFetch()
    const { extractRecentVotes } = await import('../../etl/extractHouseVotes')
    await extractRecentVotes(config, new Date('2026-12-06T06:00:00Z'))

    expect(congressApi.calls.filter((c) => /^\/house-vote\/119\/2\/33[01]$/.test(c))).toEqual([
      '/house-vote/119/2/330',
      '/house-vote/119/2/331',
    ])
  })

  it('starts no AI summary after the deadline', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '')
    stubFetch()
    const { enrichBillsWithSummaries } = await import('../../etl/enrichBillsWithAI')
    const result = await enrichBillsWithSummaries(config, 50, Date.now() - 1)

    expect(ai.calls).toBe(0)
    expect(result.billsProcessed).toBe(0)
  })

  it('without a deadline every bill gets its summary, as before', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '')
    stubFetch()
    const { enrichBillsWithSummaries } = await import('../../etl/enrichBillsWithAI')
    const result = await enrichBillsWithSummaries(config, 50)

    expect(ai.calls).toBe(2)
    expect(result.billsProcessed).toBe(2)
  })
})
