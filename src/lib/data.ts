import type { EmailReview, Service, Settings } from "./types";

const IST = "Asia/Kolkata";

/** Riya's demo profile. No external delivery. */
export const SAMPLE_SETTINGS: Settings = {
  name: "Riya",
  email: "riya.sharma@example.in",
  timezone: IST,
  language: "english",
  defaultLead: 3,
  channels: { email: true, inApp: true, whatsapp: false },
  phone: null,
  mailbox: { connected: false, address: "riya.test@gmail.com" },
  demoProfile: true,
};

/** A brand-new account: nothing tracked, WhatsApp off. */
export const NEW_SETTINGS: Settings = {
  ...SAMPLE_SETTINGS,
  name: "",
  email: "",
  channels: { email: true, inApp: true, whatsapp: false },
  phone: null,
  defaultLead: 1,
  mailbox: { connected: false, address: "" },
  demoProfile: false,
};

const base = { leadDays: null, language: null, sendTime: "09:00" } as const;

export const SAMPLE_SERVICES: Service[] = [
  ...(["Spotify", "Netflix", "YouTube Premium"] as const).map((name, i): Service => ({
    ...base,
    id: name.toLowerCase().split(" ")[0],
    name,
    plan: "paid",
    currency: "INR",
    amount: [119, 649, 149][i],
    frequency: "monthly",
    payment: "recurring",
    status: "active",
    trialEnd: null,
    cutoff: null,
    nextCharge: { date: ["2026-11-21", "2026-11-27", "2026-12-03"][i], time: null, tz: IST },
    source: { kind: "manual" },
    providerUrl: "",
    whatsapp: false,
    history: [],
  })),
  {
    ...base,
    id: "study-desk",
    name: "Study Desk",
    plan: "trial",
    amount: 499,
    currency: "INR",
    frequency: "monthly",
    payment: "recurring",
    trialEnd: null,
    nextCharge: { date: "2026-11-20", time: null, tz: IST },
    cutoff: { date: "2026-11-19", time: "17:00", tz: IST },
    status: "active",
    providerUrl: "studydesk.in/account",
    source: {
      kind: "email",
      sender: "hello@studydesk.in",
      received: "2026-11-13",
      label: "Study Desk confirmation email",
    },
    whatsapp: false,
    history: [
      { id: "h1", at: "2026-11-13", text: "Free trial started · converts to ₹499 monthly" },
      {
        id: "h2",
        at: "2026-11-13",
        text: "Imported from the confirmation email · raw email discarded",
      },
    ],
  },
  {
    ...base,
    id: "film-club",
    name: "Film Club",
    plan: "paid",
    amount: 199,
    currency: "INR",
    frequency: "monthly",
    payment: "recurring",
    trialEnd: null,
    nextCharge: { date: "2026-11-24", time: null, tz: IST },
    cutoff: null,
    status: "active",
    providerUrl: "filmclub.in/membership",
    source: {
      kind: "email",
      sender: "billing@filmclub.in",
      received: "2026-10-24",
      label: "Film Club payment receipt",
    },
    whatsapp: false,
    history: [
      { id: "h1", at: "2026-10-24", text: "Payment of ₹199 received (from email)" },
      {
        id: "h2",
        at: "2026-10-24",
        text: "Imported from billing@filmclub.in · raw email discarded",
      },
    ],
  },
  {
    ...base,
    id: "pixel-sketch",
    name: "Pixel Sketch Pro",
    plan: "paid",
    amount: 8,
    currency: "USD",
    frequency: "monthly",
    payment: "recurring",
    trialEnd: null,
    nextCharge: { date: "2026-12-09", time: null, tz: IST },
    cutoff: null,
    status: "active",
    providerUrl: "pixelsketch.app/billing",
    source: { kind: "manual" },
    whatsapp: false,
    history: [{ id: "h1", at: "2026-09-09", text: "Added manually" }],
  },
  {
    ...base,
    id: "lingo",
    name: "Lingo Lessons — Japanese for Beginners, Family Plan",
    plan: "paid",
    amount: null,
    currency: "INR",
    frequency: "yearly",
    trialEnd: null,
    nextCharge: { date: "2027-03-02", time: null, tz: IST },
    cutoff: null,
    status: "paused",
    providerUrl: "lingolessons.com/account",
    source: { kind: "manual" },
    whatsapp: false,
    history: [
      { id: "h1", at: "2026-03-02", text: "Added manually · price not entered" },
      { id: "h2", at: "2026-10-01", text: "Reminders paused · subscription still active" },
    ],
  },
  {
    ...base,
    id: "cloudbox",
    name: "CloudBox Storage",
    plan: "paid",
    amount: 130,
    currency: "INR",
    frequency: "monthly",
    payment: "recurring",
    trialEnd: null,
    nextCharge: null,
    cutoff: null,
    status: "cancelled",
    providerUrl: "cloudbox.com/plans",
    source: { kind: "manual" },
    whatsapp: false,
    history: [
      { id: "h1", at: "2026-06-11", text: "Added manually" },
      { id: "h2", at: "2026-10-28", text: "Marked cancelled · future reminders cleared" },
    ],
  },
];

export const STUDY_DESK_EMAIL_TEXT =
  "Hi Riya, your first monthly charge of ₹499 is on 20 November. To avoid renewal, cancel by 19 November at 5 pm IST.";

export const DESIGN_NOTES_EMAIL = `From: Design Notes <billing@designnotes.app>
Subject: About your Design Notes plan
Date: 15 Nov 2026

Hi Riya,

Thanks for using Design Notes.

Your access ends on 23 Nov. Your next billing date is 24 Nov.

Manage your plan at designnotes.app/account.`;

export const DUPLICATE_EMAIL = `From: Study Desk <hello@studydesk.in>
Subject: Your Study Desk free trial is active

${STUDY_DESK_EMAIL_TEXT}`;

export const UNRELATED_EMAIL = `From: Campus Library <news@library.example.edu>
Subject: New study rooms open on the 3rd floor

Hi all, we've opened six new quiet study rooms. Book them at the front desk. See you there!`;

export const DESIGN_NOTES_REVIEW: EmailReview = {
  id: "review-design-notes",
  name: "Design Notes",
  sender: "billing@designnotes.app",
  received: "2026-11-15",
  plan: "paid",
  amount: null,
  currency: "INR",
  frequency: null,
  fields: [
    {
      key: "name",
      label: "Service",
      value: "Design Notes",
      basis: "email",
      excerpt: "From: Design Notes <billing@designnotes.app>",
    },
    {
      key: "amount",
      label: "Price",
      value: "Unknown",
      basis: "review",
      note: "The email doesn’t mention a price. You can add it later.",
    },
    {
      key: "cycle",
      label: "Billing frequency",
      value: "Unknown",
      basis: "review",
      note: "Not stated in the email.",
    },
    {
      key: "year",
      label: "Year for dates",
      value: "2026",
      basis: "calculated",
      note: "From the email’s sent date, 15 Nov 2026",
      excerpt: "Date: 15 Nov 2026",
    },
  ],
  chargeChoices: [
    { id: "c24", date: "2026-11-24", label: "Stated as “next billing date”" },
    { id: "c23", date: "2026-11-23", label: "Stated as “access ends”" },
  ],
  cutoffChoices: [{ id: "k23", date: "2026-11-23", label: "Use the access end date" }],
  excerpt: "Your access ends on 23 Nov. Your next billing date is 24 Nov.",
  highlights: ["23 Nov", "24 Nov"],
};
