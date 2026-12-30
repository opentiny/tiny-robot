import { describe, expect, it, vi } from 'vitest'
import { createEpochMemoSelector, createMemoSelector, shallowEqualArray, shallowEqualRecord } from '../src/utils/memo'

describe('core memo utilities', () => {
  it('shallowEqualArray compares lengths and items using Object.is', () => {
    const shared = [1, Number.NaN, -0] as const
    expect(shallowEqualArray(shared, shared)).toBe(true)
    expect(shallowEqualArray(undefined, undefined)).toBe(true)
    expect(shallowEqualArray(shared, undefined)).toBe(false)
    expect(shallowEqualArray(undefined, shared)).toBe(false)
    expect(shallowEqualArray([1, Number.NaN], [1, Number.NaN])).toBe(true)
    expect(shallowEqualArray([0], [-0])).toBe(false)
    expect(shallowEqualArray([1, 2], [1, 2, 3])).toBe(false)
    expect(shallowEqualArray([1, 2], [1, 3])).toBe(false)
  })

  it('shallowEqualRecord compares keys and values safely using Object.is', () => {
    const rec = { a: 1, b: Number.NaN }
    expect(shallowEqualRecord(rec, rec)).toBe(true)
    expect(shallowEqualRecord(undefined, undefined)).toBe(true)
    expect(shallowEqualRecord(rec, undefined)).toBe(false)
    expect(shallowEqualRecord(undefined, rec)).toBe(false)
    expect(shallowEqualRecord({ a: 1, b: Number.NaN }, { a: 1, b: Number.NaN })).toBe(true)
    expect(shallowEqualRecord({ a: 1 }, { a: 1, b: 2 })).toBe(false)
    expect(shallowEqualRecord({ a: 1, b: undefined }, { a: 1, c: undefined })).toBe(false)
    expect(shallowEqualRecord({ a: 0 }, { a: -0 })).toBe(false)
  })

  it('createMemoSelector caches by shallow deps, supports custom isEqual, invalidate(), and stays exception-safe', () => {
    let shouldThrow = false
    const compute = vi.fn((items: readonly string[], query: string) => {
      if (shouldThrow) {
        throw new Error('compute boom')
      }
      return items.filter((item) => item.includes(query))
    })

    const select = createMemoSelector(compute)
    const items = ['alpha', 'beta']

    const first = select(items, 'a')
    const second = select(items, 'a')
    expect(Object.is(first, second)).toBe(true)
    expect(compute).toHaveBeenCalledTimes(1)

    // Throwing computation must not overwrite the previously cached entry.
    shouldThrow = true
    expect(() => select(items, 'b')).toThrow('compute boom')
    shouldThrow = false
    expect(Object.is(select(items, 'a'), first)).toBe(true)
    expect(compute).toHaveBeenCalledTimes(2)

    // Dependency change recomputes.
    const filteredB = select(items, 'b')
    expect(filteredB).toEqual(['beta'])
    expect(compute).toHaveBeenCalledTimes(3)

    // Explicit invalidate() forces recomputation even for identical deps.
    select.invalidate()
    const afterInvalidate = select(items, 'b')
    expect(afterInvalidate).toEqual(['beta'])
    expect(Object.is(afterInvalidate, filteredB)).toBe(false)
    expect(compute).toHaveBeenCalledTimes(4)

    // Custom equality comparator
    const customCompute = vi.fn((record: Readonly<Record<string, unknown>>) => Object.keys(record).length)
    const customSelect = createMemoSelector(customCompute, (prev, next) => shallowEqualRecord(prev[0], next[0]))
    expect(customSelect({ x: 1 })).toBe(1)
    expect(customSelect({ x: 1 })).toBe(1)
    expect(customCompute).toHaveBeenCalledTimes(1)
    expect(customSelect({ x: 2 })).toBe(1)
    expect(customCompute).toHaveBeenCalledTimes(2)
  })

  it('createEpochMemoSelector caches within the same epoch, invalidates on epoch change, and stays exception-safe', () => {
    let shouldThrow = false
    const compute = vi.fn((list: readonly number[], factor: number) => {
      if (shouldThrow) {
        throw new Error('epoch compute boom')
      }
      return list.map((n) => n * factor)
    })

    const select = createEpochMemoSelector(compute)
    const list = [1, 2, 3]

    const r1 = select(0, list, 2)
    const r2 = select(0, list, 2)
    expect(Object.is(r1, r2)).toBe(true)
    expect(compute).toHaveBeenCalledTimes(1)

    // Epoch increment invalidates even when deps are identical references.
    const r3 = select(1, list, 2)
    expect(r3).toEqual([2, 4, 6])
    expect(Object.is(r3, r1)).toBe(false)
    expect(compute).toHaveBeenCalledTimes(2)

    // Repeated call with same new epoch hits cache.
    expect(Object.is(select(1, list, 2), r3)).toBe(true)
    expect(compute).toHaveBeenCalledTimes(2)

    // Exception leaves previous epoch/cache intact.
    shouldThrow = true
    expect(() => select(2, list, 2)).toThrow('epoch compute boom')
    shouldThrow = false
    expect(Object.is(select(1, list, 2), r3)).toBe(true)
    expect(compute).toHaveBeenCalledTimes(3)

    // Explicit invalidate() forces recomputation on same epoch.
    select.invalidate()
    const r4 = select(1, list, 2)
    expect(Object.is(r4, r3)).toBe(false)
    expect(compute).toHaveBeenCalledTimes(4)
  })
})
