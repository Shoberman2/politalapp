import { describe, it, expect, vi } from 'vitest'

// Votes are insert-only, so a vote keeps the bill_id it was first loaded with.
// fillVoteBillIds copies a roll call's bill onto its votes that have none.
vi.mock('../../etl/utils.js', async (importOriginal) => ({
  ...(await importOriginal()),
  logger: { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} },
}))

const { fillVoteBillIds } = await import('../../etl/load.js')

function client(respond = () => ({ count: 0, error: null })) {
  const updates = []
  return {
    updates,
    from(table) {
      const u = { table, values: null, options: null, filters: [] }
      const chain = {
        update(values, options) { u.values = values; u.options = options; return chain },
        in(col, vals) { u.filters.push(['in', col, vals]); return chain },
        is(col, val) { u.filters.push(['is', col, val]); updates.push(u); return Promise.resolve(respond(u)) },
      }
      return chain
    },
  }
}

describe('fillVoteBillIds', () => {
  it('sets each roll call’s bill on its votes that have no bill, one update per bill', async () => {
    const db = client((u) => ({ count: u.filters[0][2].length * 433, error: null }))
    const out = await fillVoteBillIds(db, [
      { id: 'house-119-2-335', bill_id: '119-hres-1679' },
      { id: 'house-119-2-336', bill_id: '119-hres-1679' },
      { id: 'house-119-2-339', bill_id: '119-hr-3495' },
      { id: 'senate-119-2-600', bill_id: null },
    ])
    expect(db.updates).toEqual([
      { table: 'votes', values: { bill_id: '119-hres-1679' }, options: { count: 'exact' }, filters: [['in', 'roll_call_id', ['house-119-2-335', 'house-119-2-336']], ['is', 'bill_id', null]] },
      { table: 'votes', values: { bill_id: '119-hr-3495' }, options: { count: 'exact' }, filters: [['in', 'roll_call_id', ['house-119-2-339']], ['is', 'bill_id', null]] },
    ])
    expect(out).toEqual({ count: 3 * 433, errors: [] })
  })

  it('does nothing when no roll call names a bill', async () => {
    const db = client()
    const out = await fillVoteBillIds(db, [{ id: 'senate-119-2-600', bill_id: null }])
    expect(db.updates).toHaveLength(0)
    expect(out).toEqual({ count: 0, errors: [] })
  })

  it('reports a failed update and still tries the other bills', async () => {
    const db = client((u) => (u.values.bill_id === '119-hr-1' ? { count: null, error: { message: 'fk' } } : { count: 2, error: null }))
    const out = await fillVoteBillIds(db, [
      { id: 'house-119-2-1', bill_id: '119-hr-1' },
      { id: 'house-119-2-2', bill_id: '119-hr-2' },
    ])
    expect(out.count).toBe(2)
    expect(out.errors).toEqual(['Vote bill links for 119-hr-1: fk'])
  })

  it('splits more than 100 roll calls on one bill into batches', async () => {
    const db = client()
    const rollCalls = Array.from({ length: 150 }, (_, i) => ({ id: `house-119-2-${i + 1}`, bill_id: '119-hr-1' }))
    await fillVoteBillIds(db, rollCalls)
    expect(db.updates.map((u) => u.filters[0][2].length)).toEqual([100, 50])
  })
})
