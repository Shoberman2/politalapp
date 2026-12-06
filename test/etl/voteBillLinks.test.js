import { describe, it, expect, vi } from 'vitest'

// Votes are insert-only, so a vote keeps the bill_id it was first loaded with.
// fillVoteBillIds copies each roll call's stored bill onto its votes that
// have none.
vi.mock('../../etl/utils.js', async (importOriginal) => ({
  ...(await importOriginal()),
  logger: { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} },
}))

const { fillVoteBillIds } = await import('../../etl/load.js')

// stored: the roll_calls rows as saved in the database (id -> bill_id).
function client({ stored = {}, readError = null, update = () => ({ count: 0, error: null }) } = {}) {
  const updates = []
  const reads = []
  return {
    updates,
    reads,
    from(table) {
      if (table === 'roll_calls') {
        const r = { filters: [] }
        const chain = {
          select() { return chain },
          in(col, vals) { r.filters.push(['in', col, vals]); return chain },
          not(col, op, val) {
            r.filters.push(['not', col, op, val])
            reads.push(r)
            if (readError) return Promise.resolve({ data: null, error: readError })
            const ids = r.filters[0][2]
            return Promise.resolve({ data: ids.filter((id) => stored[id]).map((id) => ({ id, bill_id: stored[id] })), error: null })
          },
        }
        return chain
      }
      const u = { table, values: null, options: null, filters: [] }
      const chain = {
        update(values, options) { u.values = values; u.options = options; return chain },
        in(col, vals) { u.filters.push(['in', col, vals]); return chain },
        is(col, val) { u.filters.push(['is', col, val]); updates.push(u); return Promise.resolve(update(u)) },
      }
      return chain
    },
  }
}

describe('fillVoteBillIds', () => {
  it('sets each roll call’s stored bill on its votes that have no bill, one update per bill', async () => {
    const db = client({
      stored: { 'house-119-2-335': '119-hres-1679', 'house-119-2-336': '119-hres-1679', 'house-119-2-339': '119-hr-3495' },
      update: (u) => ({ count: u.filters[0][2].length * 433, error: null }),
    })
    const out = await fillVoteBillIds(db, [
      { id: 'house-119-2-335', bill_id: '119-hres-1679' },
      { id: 'house-119-2-336', bill_id: '119-hres-1679' },
      { id: 'house-119-2-339', bill_id: '119-hr-3495' },
      { id: 'senate-119-2-600', bill_id: null },
    ])
    expect(db.reads[0].filters).toEqual([['in', 'id', ['house-119-2-335', 'house-119-2-336', 'house-119-2-339', 'senate-119-2-600']], ['not', 'bill_id', 'is', null]])
    expect(db.updates).toEqual([
      { table: 'votes', values: { bill_id: '119-hres-1679' }, options: { count: 'exact' }, filters: [['in', 'roll_call_id', ['house-119-2-335', 'house-119-2-336']], ['is', 'bill_id', null]] },
      { table: 'votes', values: { bill_id: '119-hr-3495' }, options: { count: 'exact' }, filters: [['in', 'roll_call_id', ['house-119-2-339']], ['is', 'bill_id', null]] },
    ])
    expect(out).toEqual({ count: 3 * 433, errors: [] })
  })

  it('uses the stored bill, not this run’s, when this run’s roll-call upsert did not save', async () => {
    // This run says bill B, but its roll-call upsert failed, so the stored row still says A.
    const db = client({ stored: { 'house-119-2-1': '119-hr-1' } })
    await fillVoteBillIds(db, [{ id: 'house-119-2-1', bill_id: '119-hr-2' }])
    expect(db.updates.map((u) => u.values.bill_id)).toEqual(['119-hr-1'])
  })

  it('writes nothing for a roll call whose stored row has no bill yet', async () => {
    const db = client({ stored: {} })
    const out = await fillVoteBillIds(db, [{ id: 'house-119-2-1', bill_id: '119-hr-2' }])
    expect(db.updates).toHaveLength(0)
    expect(out).toEqual({ count: 0, errors: [] })
  })

  it('links a roll call whose stored row names a bill even when this run\u2019s copy has none', async () => {
    const db = client({ stored: { 'house-119-2-1': '119-hr-1' } })
    await fillVoteBillIds(db, [{ id: 'house-119-2-1', bill_id: null }])
    expect(db.updates.map((u) => [u.values.bill_id, u.filters[0][2]])).toEqual([['119-hr-1', ['house-119-2-1']]])
  })

  it('writes nothing for roll calls with no stored bill (nominations, procedural votes)', async () => {
    const db = client({ stored: {} })
    const out = await fillVoteBillIds(db, [{ id: 'senate-119-2-600', bill_id: null }])
    expect(db.updates).toHaveLength(0)
    expect(out).toEqual({ count: 0, errors: [] })
  })

  it('reads nothing for an empty run', async () => {
    const db = client()
    expect(await fillVoteBillIds(db, [])).toEqual({ count: 0, errors: [] })
    expect(db.reads).toHaveLength(0)
  })

  it('reports a failed roll-call read and writes nothing', async () => {
    const db = client({ readError: { message: 'timeout' } })
    const out = await fillVoteBillIds(db, [{ id: 'house-119-2-1', bill_id: '119-hr-1' }])
    expect(db.updates).toHaveLength(0)
    expect(out.errors).toEqual(['Vote bill links: reading roll calls: timeout'])
  })

  it('reports a failed update and still tries the other bills', async () => {
    const db = client({
      stored: { 'house-119-2-1': '119-hr-1', 'house-119-2-2': '119-hr-2' },
      update: (u) => (u.values.bill_id === '119-hr-1' ? { count: null, error: { message: 'fk' } } : { count: 2, error: null }),
    })
    const out = await fillVoteBillIds(db, [
      { id: 'house-119-2-1', bill_id: '119-hr-1' },
      { id: 'house-119-2-2', bill_id: '119-hr-2' },
    ])
    expect(out.count).toBe(2)
    expect(out.errors).toEqual(['Vote bill links for 119-hr-1: fk'])
  })

  it('splits more than 100 roll calls into batches', async () => {
    const stored = Object.fromEntries(Array.from({ length: 150 }, (_, i) => [`house-119-2-${i + 1}`, '119-hr-1']))
    const db = client({ stored })
    await fillVoteBillIds(db, Object.keys(stored).map((id) => ({ id, bill_id: '119-hr-1' })))
    expect(db.reads.map((r) => r.filters[0][2].length)).toEqual([100, 50])
    expect(db.updates.map((u) => u.filters[0][2].length)).toEqual([100, 50])
  })
})
