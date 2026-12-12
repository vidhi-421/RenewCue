import { identifyBrand } from './brands'
import { parseMonth } from './dates'
import type { Currency, EmailReview, Frequency, ReviewField } from './types'
import { fmtMoney } from './reminders'

export type ParseResult =
  | { kind: 'parsed'; review: EmailReview }
  | { kind: 'duplicate'; name: string }
  | { kind: 'unrelated' }

const KEYWORDS = /(subscription|billing|renew|free trial|membership|per month|per year|next charge|plan)/i
const DATE_RE = /(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/gi

const pad = (n: number) => String(n).padStart(2, '0')

/** Live Gmail and OCR imports require explicit evidence for each proposed date. */
export function parseEmail(text: string, knownNames: string[], pendingNames: string[], strict = false): ParseResult {
  const body = text.trim()
  const lower = body.toLowerCase()
  const known = [...knownNames, ...pendingNames].find((n) => lower.includes(n.toLowerCase()))
  if (!KEYWORDS.test(body)) return { kind: 'unrelated' }
  if (known) return { kind: 'duplicate', name: known }

  const fromLine = body.match(/^from:\s*(.+)$/im)?.[1] ?? ''
  const sender = fromLine.match(/<([^>]+)>/)?.[1] ?? fromLine.match(/[\w.+-]+@[\w.-]+/)?.[0] ?? 'Pasted email'
  const nameFromHeader = fromLine.replace(/<[^>]+>/, '').replace(/["']/g, '').trim()
  const nameFromBody = body.match(/(?:being an?|subscribing to|welcome to|joining)\s+([A-Z][\w]*(?:\s[A-Z][\w]*)*)/)?.[1]
  const domain = sender.includes('@') ? sender.split('@')[1].split('.')[0] : ''
  const inferred =
    (nameFromHeader && !nameFromHeader.includes('@') ? nameFromHeader : '') ||
    nameFromBody?.replace(/\s(Pro|Plus|Premium)$/, '') ||
    (domain ? domain[0].toUpperCase() + domain.slice(1) : 'Unnamed service')

  const brand = identifyBrand(inferred, sender.split('@')[1] ?? '')
  const name = brand?.name ?? inferred
  if (brand && [...knownNames, ...pendingNames].some(n => identifyBrand(n)?.id === brand.id)) return {kind: 'duplicate', name}
  const prices = [...body.matchAll(/(₹|\brs\.?|\binr|\$|\busd|€|\beur|£|\bgbp)\s?([\d,]+(?:\.\d{1,2})?)/gi)]
  const money = strict && new Set(prices.map(p=>p[0].toLowerCase())).size > 1 ? null : prices[0]
  const currency: Currency = !money
    ? 'INR'
    : /\$|usd/i.test(money[1])
      ? 'USD'
      : /€|eur/i.test(money[1])
        ? 'EUR'
        : /£|gbp/i.test(money[1])
          ? 'GBP'
          : 'INR'
  const amount = money ? Number(money[2].replace(/,/g, '')) : null
  const frequency: Frequency | null = /quarterly|per quarter|every 3 months/i.test(body)
    ? 'quarterly'
    : /per month|\/\s?month|monthly/i.test(body)
    ? 'monthly'
    : /per year|\/\s?year|yearly|annual/i.test(body)
      ? 'yearly'
      : /per week|weekly/i.test(body)
        ? 'weekly'
        : null
  const trial = /free trial/i.test(body)

  const yearMatch = body.match(/^date:.*?(20\d\d)/im)?.[1]
  const year = Number(yearMatch ?? new Date().getFullYear())

  // Split into sentences and classify each date by its context.
  const sentences = body.split(/(?<=[.!?])\s+|\n+/)
  const charge: { date: string; sentence: string; label: string }[] = []
  const ends: { date: string; sentence: string; label: string }[] = []
  for (const sentence of sentences) {
    for (const m of sentence.matchAll(DATE_RE)) {
      const month = parseMonth(m[2])
      if (month < 0) continue
      const explicit = sentence.slice(m.index!+m[0].length).match(/^,?\s+(20\d{2})/); const iso = `${explicit?.[1] ?? year}-${pad(month + 1)}-${pad(Number(m[1]))}`
      if (/^date:/i.test(sentence)) continue
      if (strict) {
        if (!explicit || !Number.isFinite(Date.parse(iso)) || new Date(iso).toISOString().slice(0,10) !== iso) continue
        if (trial ? !/trial (?:ends|expires|end date)/i.test(sentence)
          : !/next (?:billing|charge|payment|debit)|renews|renewal date|will be (?:charged|debited)/i.test(sentence)) continue
        charge.push({ date: iso, sentence, label: trial ? 'Trial end' : 'Next charge' })
        continue
      }
      if (/(billing|charge|renew|payment)/i.test(sentence))
        charge.push({ date: iso, sentence, label: `Stated as “${sentence.match(/(next billing date|next charge|renews|payment)/i)?.[0] ?? 'billing'}”` })
      else if (/(access ends|trial ends|expires|ends on)/i.test(sentence))
        ends.push({ date: iso, sentence, label: `Stated as “${sentence.match(/(access ends|trial ends|expires|ends on)/i)?.[0]}”` })
    }
  }

  const fields: ReviewField[] = [
    { key: 'name', label: 'Service', value: name, basis: 'email', excerpt: fromLine ? `From: ${fromLine}` : undefined },
    amount != null
      ? { key: 'amount', label: 'Price', value: fmtMoney(amount, currency), basis: 'email', excerpt: sentenceWith(body, money![0]) }
      : { key: 'amount', label: 'Price', value: 'Unknown', basis: 'review', note: 'The email doesn’t mention a price.' },
    frequency
      ? { key: 'cycle', label: 'Billing cycle', value: frequency[0].toUpperCase() + frequency.slice(1), basis: 'email' }
      : { key: 'cycle', label: 'Billing cycle', value: 'Not stated', basis: 'review' },
    {
      key: 'year',
      label: 'Year for dates',
      value: String(year),
      basis: 'calculated',
      note: yearMatch ? 'From the email’s sent date' : 'Assumed from today’s date',
    },
  ]

  const excerptParts = [...new Set([...ends, ...charge].map((c) => c.sentence.trim()))]
  return {
    kind: 'parsed',
    review: {
      id: crypto.randomUUID(),
      name,
      sender,
      received: body.match(/^date:\s*(20\d\d-\d\d-\d\d)/im)?.[1] ?? new Date().toISOString().slice(0,10),
      plan: trial ? 'trial' : 'paid',
      amount,
      currency,
      frequency,
      fields,
      chargeChoices: [
        ...charge.map((c, i) => ({ id: `c${i}`, date: c.date, label: c.label })),
        ...ends.filter((e) => !charge.some((c) => c.date === e.date)).map((e, i) => ({ id: `e${i}`, date: e.date, label: e.label })),
      ],
      cutoffChoices: ends.map((e, i) => ({ id: `k${i}`, date: e.date, label: 'Use the access end date' })),
      excerpt: excerptParts.join(' ') || body.slice(0, 160),
      highlights: [...body.matchAll(DATE_RE)].map((m) => m[0]),
    },
  }
}

function sentenceWith(body: string, needle: string) {
  return body.split(/(?<=[.!?])\s+|\n+/).find((x) => x.includes(needle))?.trim()
}
