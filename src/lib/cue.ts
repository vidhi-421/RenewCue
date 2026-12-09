import { fmtDateVal, fmtDay, fmtDowDay, fmtShortVal } from './dates'
import { fmtMoney, messageFor, reminderFor, sendTimeFor, type Reminder } from './reminders'
import type { LeadDays, Service, Settings } from './types'
import { forecast } from './forecast'
import { TODAY } from './dates'

export type CueReply = {
  text: string
  details?: string
  source?: string
  action?: 'preview' | 'manage'
  grounded: boolean
}

export const SUGGESTIONS = ['When will I be charged?', 'Is AutoPay active?', 'Remind me on WhatsApp']

const HINGLISH = /\b(kab|kitna|kitne|kya|hai|karna|kaise|paisa|paise|katega|kategi|tak|mujhe|batao|hoga)\b/i

export function sourceOf(s: Service) {
  return s.source.kind === 'email' ? `Source: ${s.source.label}` : 'Source: details you entered'
}

export function detailsOf(s: Service) {
  const parts = []
  if (s.nextCharge) parts.push(`Expected: ${s.amount != null ? `${fmtMoney(s.amount, s.currency)} on ` : ''}${fmtDay(s.nextCharge.date)}`)
  parts.push(s.cutoff ? `Cancel by ${fmtShortVal(s.cutoff)}` : 'Cutoff not specified')
  return parts.join(' · ')
}

/** First reminder lead that hasn't elapsed, preferring 1 day. */
export function suggestedLead(s: Service, settings: Settings): LeadDays | null {
  for (const d of [1, 3, 7] as LeadDays[]) {
    const t = sendTimeFor(s, d, settings)
    if (t && !t.elapsed) return d
  }
  return null
}

/** Rule-based, local replies grounded only in the selected record. */
export function cueAnswer(s: Service, question: string, settings: Settings): CueReply {
  const q = question.toLowerCase()
  const hi = HINGLISH.test(q)
  const src = sourceOf(s)
  const det = detailsOf(s)
  const amount = s.amount != null ? fmtMoney(s.amount, s.currency) : null

  if (/forecast|predict|next (7|30|90|365) days/.test(q)) {
    const days = Number(q.match(/\b(7|30|90|365)\b/)?.[1] ?? 30)
    const result = forecast([s],TODAY,days)
    return {text: result.omitted.length ? 'Add a confirmed amount and next billing date to forecast this subscription.' : `${s.name}: ${fmtMoney(result.totals[s.currency] ?? 0,s.currency)} over the next ${days} days, including today. Repeated charges require confirmed recurring billing. Prices are assumed unchanged.`,source:src,grounded:!result.omitted.length}
  }

  if (s.status === 'cancelled')
    return { text: `${s.name} is marked cancelled, so RenewCue doesn’t expect a charge or send reminders for it.`, source: src, grounded: true }

  if (/auto\s?pay|upi|mandate|auto-debit|autodebit/.test(q)) {
    const lead = s.nextCharge ? `Your ${s.source.kind === 'email' ? 'email' : 'record'} lists a renewal on ${fmtDay(s.nextCharge.date)}. ` : ''
    return { text: `${lead}Open your UPI app to check whether the mandate is active.`, details: det, source: src, grounded: true }
  }

  if (/remind|whatsapp|reminder|ping|alert|yaad/.test(q)) {
    if (!settings.demoProfile) return {
      text: 'WhatsApp delivery is not enabled yet. Your saved subscription dates are shown below.',
      details: det, source: src, grounded: true,
    }
    const r: Reminder = reminderFor(s, settings)
    if (s.whatsapp && r.state === 'scheduled' && r.whatsapp)
      return { text: `You already have a WhatsApp reminder for ${s.name}: ${r.when}.`, details: r.rule, action: 'manage', grounded: true }
    const d = suggestedLead(s, settings)
    if (!d) return { text: `It’s too late for a reminder before ${s.name}’s deadline.`, details: det, grounded: true }
    const t = sendTimeFor(s, d, settings)!
    const what = s.cutoff ? 'the cancellation cutoff' : 'the next charge'
    return {
      text: `I can send a WhatsApp reminder ${d} day${d === 1 ? '' : 's'} before ${what}: ${t.when}. Preview it first. Nothing is saved until you confirm.`,
      details: det,
      source: src,
      action: 'preview',
      grounded: true,
    }
  }

  if (/cancel|cutoff|cut-off|deadline|last day|band|stop/.test(q)) {
    if (!s.cutoff)
      return {
        text: hi
          ? `${s.name} ka cancellation cutoff available information mein nahi hai.${s.nextCharge ? ` Safe rehne ke liye ${fmtDay(s.nextCharge.date)} ke charge se pehle cancel kar lena.` : ''}`
          : `The available information for ${s.name} doesn’t specify a cancellation cutoff.${s.nextCharge ? ` To be safe, cancel before the next charge on ${fmtDowDay(s.nextCharge.date)}.` : ''}`,
        details: det,
        source: src,
        action: 'preview',
        grounded: true,
      }
    return {
      text: hi
        ? messageFor(s, settings.name, 'hinglish').replace(/^Hi [^,]+, [^.]+\. /, '')
        : `Cancel by ${fmtDateVal(s.cutoff)}${amount ? ` to avoid the ${amount} charge` : ''}.`,
      details: det,
      source: src,
      action: 'preview',
      grounded: true,
    }
  }

  if (/kab|when|date|day|katega|kategi|charged|charge|renew|bill/.test(q)) {
    if (!s.nextCharge) return { text: `I don’t have a charge date for ${s.name}. Add one from Edit.`, grounded: false }
    if (hi) return { text: messageFor(s, settings.name, 'hinglish').replace(/^Hi /, ''), details: det, source: src, action: 'preview', grounded: true }
    const time = s.nextCharge.time ? '' : ' The email doesn’t give a time.'
    const cut = s.cutoff
      ? ` To avoid it, cancel by ${fmtDateVal(s.cutoff)}.`
      : ' The cancellation cutoff isn’t specified, so cancel before then if you want to stop.'
    return {
      text: `${s.name}’s ${amount ? `${amount} ` : ''}charge is expected on ${fmtDowDay(s.nextCharge.date)}.${time}${cut}`,
      details: det,
      source: src,
      action: 'preview',
      grounded: true,
    }
  }

  if (/kitna|kitne|how much|amount|price|cost|₹|rs\b|rupee|paisa|paise|fee/.test(q)) {
    if (!amount) return { text: `The price for ${s.name} isn’t known. The ${s.source.kind === 'email' ? 'email didn’t mention one' : 'record has no amount'}.`, source: src, grounded: true }
    return {
      text: hi ? `${s.name} ka charge ${amount}${s.frequency === 'monthly' ? ' har mahine' : ''} hai.` : `${amount}${s.frequency ? ` per ${s.frequency.replace('ly', '').replace('dai', 'day')}` : ''}${s.plan === 'trial' ? ', starting after the trial' : ''}.`,
      details: det,
      source: src,
      grounded: true,
    }
  }

  return {
    text: hi
      ? `Ye ${s.name} ki details mein nahi hai, isliye main guess nahi karunga. Charge date, price, cancel cutoff, AutoPay ya reminder ke baare mein poochho.`
      : `I don’t know that from ${s.name}’s details. I can help with the charge date, price, cancellation cutoff, AutoPay or a reminder.`,
    grounded: false,
  }
}
