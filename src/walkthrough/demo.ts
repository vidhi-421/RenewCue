/** Fictional demo data for Riya. Demo date: Monday, 16 November 2026. */
export type Timing = 1 | 3
export type Lang = 'english' | 'hinglish'

export const DEMO = {
  name: 'Riya',
  service: 'Study Desk',
  amount: '₹499',
  chargeShort: '20 Nov',
  chargeLong: 'Fri, 20 Nov',
  cutoffShort: '19 Nov, 5 pm IST',
  cutoffLong: 'Thu, 19 Nov · 5 pm IST',
  sender: 'hello@studydesk.in',
}

export const REMINDER_TIME: Record<Timing, { date: string; time: string; note?: string }> = {
  1: { date: 'Wed, 18 Nov', time: '5 pm IST' },
  3: { date: 'Mon, 16 Nov', time: '5 pm IST', note: 'Today' },
}

export const MESSAGE: Record<Lang, string> = {
  english: 'Hi Riya, Study Desk renews for ₹499 on 20 Nov. If you want to cancel, the cutoff is 19 Nov at 5 pm IST.',
  hinglish: 'Hi Riya, Study Desk ka ₹499 charge 20 Nov ko expected hai. Cancel karna hai toh 19 Nov, shaam 5 baje IST tak kar lena.',
}

export type Answer = { text: string; sourced: boolean }

export const PRESETS = [
  {
    q: 'Paisa kab katega?',
    a: { text: 'Riya, Study Desk ka ₹499 charge 20 Nov ko expected hai. Cancel karna hai toh 19 Nov, shaam 5 baje IST tak kar lena.', sourced: true },
  },
  {
    q: 'Is AutoPay active?',
    a: { text: 'Your email lists a renewal on 20 Nov. Open your UPI app to check whether the AutoPay mandate is active.', sourced: true },
  },
]

const HINGLISH = /\b(kab|kitna|kitne|kya|hai|karna|kaise|paisa|paise|katega|tak|mujhe|batao)\b/i

/** Local, rule-based answers. Covers amount, date and cancellation cutoff; says so plainly otherwise. */
export function answer(question: string): Answer {
  const q = question.toLowerCase()
  const hi = HINGLISH.test(q)
  if (/auto\s?pay|upi|mandate/.test(q)) return PRESETS[1].a
  if (/cancel|cutoff|cut-off|deadline|band|stop/.test(q))
    return {
      text: hi ? 'Cancel karna hai toh 19 Nov, shaam 5 baje IST tak kar lena.' : 'To avoid renewal, cancel by 19 Nov at 5 pm IST.',
      sourced: true,
    }
  if (/kab|when|date|day|katega|charged|renew/.test(q))
    return {
      text: hi ? 'Riya, Study Desk ka ₹499 charge 20 Nov ko expected hai.' : 'The first charge of ₹499 is expected on 20 Nov.',
      sourced: true,
    }
  if (/kitna|kitne|how much|amount|price|cost|₹|rs|rupee|paisa|paise|fee/.test(q))
    return {
      text: hi ? 'Study Desk ka first monthly charge ₹499 hai.' : 'The first monthly charge is ₹499.',
      sourced: true,
    }
  return {
    text: hi
      ? 'Ye is email mein nahi likha hai, isliye pakka nahi bata sakte. Amount, charge date ya cancel cutoff ke baare mein poochho.'
      : 'I don’t know. Your email doesn’t say. I can answer about the amount, the charge date or the cancellation cutoff.',
    sourced: false,
  }
}
