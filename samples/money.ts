/**
 * Money in Finance: whole cents (minor units), never floats,
 * and always with the currency they are in. The database keeps numeric(18,2);
 * the client reads and writes it through these, so a sum of a thousand
 * payments is exact.
 */

/** Whole cents from what the database sends — a JSON number or a numeric string — or null. */
export function toCents(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value * 100) : null
  if (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value.trim())) {
    const [whole = '0', fraction = ''] = value.trim().split('.')
    const negative = whole.startsWith('-')
    const units = Math.abs(Number(whole))
    const cents = Number((fraction + '00').slice(0, 2))
    const roundUp = Number(fraction.charAt(2) || '0') >= 5 ? 1 : 0
    const total = units * 100 + cents + roundUp
    return negative ? -total : total
  }
  return null
}

/** Cents as the database takes them: 150000050 → "1500000.50". */
export function centsToDecimal(cents: number): string {
  const negative = cents < 0
  const abs = Math.abs(Math.round(cents))
  const units = Math.floor(abs / 100)
  const rest = String(abs % 100).padStart(2, '0')
  return `${negative ? '-' : ''}${String(units)}.${rest}`
}

/**
 * What somebody typed, as cents: "1500000", "1.500.000", "1,500,000.50",
 * "12,5", "Rp 2.000.000". A separator followed by one or two digits at the end
 * is the decimal point; every other separator groups thousands. Null for
 * anything that is not an amount.
 */
export function parseAmount(input: string): number | null {
  const cleaned = input.replace(/[^\d.,-]/g, '')
  if (!/\d/.test(cleaned) || /-.+-/.test(cleaned) || /.-/.test(cleaned)) return null
  const negative = cleaned.startsWith('-')
  const body = negative ? cleaned.slice(1) : cleaned
  const decimal = /[.,](\d{1,2})$/.exec(body)
  const whole = (decimal ? body.slice(0, decimal.index) : body).replace(/[.,]/g, '')
  if (!/^\d*$/.test(whole) || whole.length > 16) return null
  const fraction = decimal ? (decimal[1] ?? '').padEnd(2, '0') : '00'
  const cents = Number(whole || '0') * 100 + Number(fraction)
  if (!Number.isSafeInteger(cents)) return null
  return negative ? -cents : cents
}

const FORMATTERS = new Map<string, Intl.NumberFormat>()

function formatter(currency: string, fractionDigits: number, compact: boolean): Intl.NumberFormat {
  const key = `${currency}:${String(fractionDigits)}:${String(compact)}`
  let found = FORMATTERS.get(key)
  if (!found) {
    try {
      found = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency,
        currencyDisplay: 'narrowSymbol',
        // Compact is for a figure in a small tile: three significant digits,
        // "Rp186M", "Rp18.5M", "$4.2K", so it fits a phone's half-width.
        ...(compact
          ? { notation: 'compact' as const, maximumSignificantDigits: 3 }
          : { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits }),
      })
    } catch {
      // An unknown code: the number, with the code beside it.
      found = new Intl.NumberFormat('en-US', {
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
      })
    }
    FORMATTERS.set(key, found)
  }
  return found
}

/**
 * Cents in a currency, for reading: "Rp1,500,000", "$12.50". Whole amounts
 * show no decimals; `signed` puts a + before money in; `compact` writes
 * "Rp1.5M" or "Rp186M" — three significant digits — where room is short.
 */
export function formatMoney(
  cents: number,
  currency: string,
  options: { signed?: boolean; compact?: boolean } = {},
): string {
  const fractionDigits = cents % 100 === 0 ? 0 : 2
  const value = cents / 100
  const known = formatter(currency, fractionDigits, options.compact === true)
  let text = known.format(Math.abs(value))
  if (!known.resolvedOptions().currency) text = `${currency} ${text}`
  if (cents < 0) return `−${text}`
  if (options.signed && cents > 0) return `+${text}`
  return text
}

export function sumCents(values: Iterable<number>): number {
  let total = 0
  for (const value of values) total += value
  return total
}

/** A whole percentage of a part of a whole, or null when there is no whole. */
export function percentOf(part: number, whole: number): number | null {
  if (whole === 0) return null
  return Math.round((part / whole) * 1000) / 10
}

/** ISO 4217 codes offered first. */
export const COMMON_CURRENCIES = ['IDR', 'USD', 'SGD', 'MYR', 'PHP', 'THB', 'EUR', 'JPY', 'KRW'] as const

export function isCurrencyCode(value: string): boolean {
  return /^[A-Z]{3}$/.test(value)
}
