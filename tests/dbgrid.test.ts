import { describe, expect, it } from 'vitest'
import { chipText, colWidth, filterNames, profileColumn, pushRecent, queryName, sparkBins, toCsv, totals } from '../src/shared/dbgrid'

describe('chipText', () => {
  it('lists, structs, maps, scalars', () => {
    expect(chipText([1, 2, 3])).toBe('[3 items]')
    expect(chipText([1])).toBe('[1 item]')
    expect(chipText({ ok: 3950, late: '140', x: 1 })).toBe('{ok: 3,950, late: 140 +1}')
    expect(chipText([{ key: 'a', value: 1 }, { key: 'b', value: 2 }])).toBe('{a: 1, b: 2}')
    expect(chipText('x')).toBeNull()
    expect(chipText(null)).toBeNull()
  })
})
describe('sparkBins', () => {
  it('scales to the tallest, keeps zeros visible, buckets long series', () => {
    expect(sparkBins([1, 2, 4], 12)).toEqual([0.25, 0.5, 1])
    expect(sparkBins([0, 4])[0]).toBe(0.06)
    expect(sparkBins(Array.from({ length: 100 }, (_, i) => i), 10)).toHaveLength(10)
    expect(sparkBins([])).toEqual([])
  })
})
describe('colWidth', () => {
  it('clamps 80..240', () => {
    expect(colWidth('id', ['1'])).toBe(80)
    expect(colWidth('x'.repeat(100), [])).toBe(240)
    expect(colWidth('country', ['United States'])).toBeGreaterThan(80)
  })
})
describe('totals', () => {
  it('sums numeric columns only, tolerates text numbers and null', () => {
    expect(totals([['a', 1, '2.5'], ['b', null, '1']], [false, true, true])).toEqual([undefined, 1, 3.5])
  })
})
describe('profileColumn', () => {
  const rows = [['US', 10], ['BR', 20], ['US', null], ['DE', 30]]
  it('numeric', () => {
    const p = profileColumn(rows, 1, 'INTEGER', 4)
    expect(p).toMatchObject({ total: 4, nulls: 1, distinct: 3, min: '10', max: '30', numeric: true })
    expect(p.bins).toEqual([1, 0, 1, 1]) // 10 -> bin 0, 20 -> bin 2, 30 -> bin 3
  })
  it('text with top values', () => {
    const p = profileColumn(rows, 0, 'VARCHAR')
    expect(p.numeric).toBe(false)
    expect(p.top[0]).toEqual({ value: 'US', count: 2, share: 0.5 })
    expect(p.min).toBe('BR'); expect(p.max).toBe('US')
  })
  it('all null', () => {
    expect(profileColumn([[null]], 0, 'INTEGER')).toMatchObject({ nulls: 1, distinct: 0, min: null, bins: [] })
  })
})
describe('toCsv', () => {
  it('quotes commas, quotes and newlines; null is empty', () => {
    expect(toCsv([{ name: 'a', type: '' }, { name: 'b,c', type: '' }], [['x"y', null], [[1], 'l\n']])).toBe('a,"b,c"\r\n"x""y",\r\n[1],"l\n"')
  })
})
describe('filterNames / pushRecent', () => {
  it('filters', () => { expect(filterNames([{ name: 'Orders' }, { name: 'users' }], ' ord ')).toEqual([{ name: 'Orders' }]) })
  it('dedupes, caps, ignores blank', () => {
    let l = pushRecent([], 'a', 1); l = pushRecent(l, 'b', 2); l = pushRecent(l, ' a ', 3)
    expect(l.map((r) => r.sql)).toEqual(['a', 'b'])
    expect(pushRecent(l, '  ', 4)).toBe(l)
    expect(pushRecent(l, 'c', 5, 2)).toHaveLength(2)
  })
})

describe('queryName', () => {
  it('names by table, group column and comment', () => {
    expect(queryName('select c.country, count(*) as orders from orders o join customers c on 1=1 group by 1 order by 2')).toBe('Orders by country')
    expect(queryName('SELECT * FROM main.orders LIMIT 100')).toBe('Rows of orders')
    expect(queryName('select count(*) from orders')).toBe('Count of orders')
    expect(queryName('-- Top customers\nselect 1')).toBe('Top customers')
    expect(queryName('select 1')).toBe('select 1')
  })
})
