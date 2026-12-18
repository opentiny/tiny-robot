import { expect, it } from 'vitest'
import { toCssUnit } from '../src'

it.each([
  [36, '36px'],
  [' 18.5 ', '18.5px'],
  ['2.5rem', '2.5rem'],
  ['calc(2em + 3px)', 'calc(2em + 3px)'],
  ['', '0px'],
  [undefined, '0px'],
] as const)('normalizes an icon button dimension of %s to %s', (value, size) => {
  expect(toCssUnit(value)).toBe(size)
})
