import { describe, expect, it } from 'vitest'
import { centsToDecimal, formatMoney, parseAmount, percentOf, sumCents, toCents } from './money'

/** Money as whole cents: exact sums, and exactly what the database keeps. */

describe('money', () => {
  it('reads what the database sends, numbers and numeric strings alike, as whole cents', () => {
    expect(toCents(1500000)).toBe(150000000)
    expect(toCents(12.5)).toBe(1250)
    expect(toCents(0.1 + 0.2)).toBe(30)
    expect(toCents('1500000.50')).toBe(150000050)
    expect(toCents('-12.345')).toBe(-1235)
    expect(toCents('twelve')).toBeNull()
    expect(toCents(Number.NaN)).toBeNull()
  })

  it('writes cents as the database takes them', () => {
    expect(centsToDecimal(150000050)).toBe('1500000.50')
    expect(centsToDecimal(5)).toBe('0.05')
    expect(centsToDecimal(-1250)).toBe('-12.50')
  })

  it('reads what somebody typed, with either separator', () => {
    expect(parseAmount('1500000')).toBe(150000000)
    expect(parseAmount('1.500.000')).toBe(150000000)
    expect(parseAmount('1,500,000.50')).toBe(150000050)
    expect(parseAmount('1.500.000,50')).toBe(150000050)
    expect(parseAmount('12,5')).toBe(1250)
    expect(parseAmount('Rp 2.000.000')).toBe(200000000)
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('abc')).toBeNull()
    expect(parseAmount('1-2')).toBeNull()
    expect(parseAmount('99999999999999999')).toBeNull()
  })

  it('formats an amount in its currency, without decimals when whole, never converting', () => {
    // Intl puts a no-break space after a symbol of letters.
    expect(formatMoney(150000000, 'IDR')).toBe('Rp\u00a01,500,000')
    expect(formatMoney(1250, 'USD')).toBe('$12.50')
    expect(formatMoney(-1250, 'USD')).toBe('−$12.50')
    expect(formatMoney(1250, 'USD', { signed: true })).toBe('+$12.50')
    expect(formatMoney(150000000, 'IDR', { compact: true })).toBe('Rp\u00a01.5M')
    // Three significant digits: it fits a tile half a phone wide.
    expect(formatMoney(18580000000, 'IDR', { compact: true })).toBe('Rp\u00a0186M')
    expect(formatMoney(1850000000, 'IDR', { compact: true })).toBe('Rp\u00a018.5M')
  })

  it('sums exactly, and gives a share of a whole', () => {
    expect(sumCents([10, 20, 30])).toBe(60)
    expect(percentOf(1, 3)).toBe(33.3)
    expect(percentOf(1, 0)).toBeNull()
  })
})
