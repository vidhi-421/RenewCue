import type {Service} from './types'

export function priceChange(a: Service, b: Service) {
  if (a.amount == null || b.amount == null || a.currency !== b.currency ||
      a.frequency !== b.frequency || (a.payment??'unknown') !== (b.payment??'unknown') || a.plan !== b.plan ||
      a.customInterval?.unit !== b.customInterval?.unit ||
      a.customInterval?.count !== b.customInterval?.count ||
      (!a.frequency && !a.customInterval)) return
  const old = Math.round(a.amount * 100)
  const delta = Math.round(b.amount * 100) - old
  if (!delta) return
  return {
    direction: delta > 0 ? 'Increase' : 'Decrease',
    amount: Math.abs(delta) / 100,
    percent: old > 0 ? Number((Math.abs(delta) * 100 / old).toFixed(1)) : null,
  }
}
