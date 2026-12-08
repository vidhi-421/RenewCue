import { useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { SAMPLE_SERVICES } from '../lib/data'
import { messageFor } from '../lib/reminders'
import { MessagePreview } from '../components/MessagePreview'
import { CueMark, RenewalSlip, Wordmark } from '../components/brand'
import { NavItem } from '../components/Nav'
import { ServiceListRow, UpcomingRow } from '../components/ServiceRow'
import { DateField, emptyDate } from '../components/DateField'
import { BasisTag, Button, Dialog, Field, Input, Notice, PageHeader, SectionLabel, StatusTag, Switch } from '../components/ui'
import { IconCalendar, IconList, IconPlus, IconSettings } from '../components/icons'

function Block({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="mb-12">
      <SectionLabel>{title}</SectionLabel>
      {note && <p className="mt-2 text-support text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}
function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2">
      <span className="text-caption font-medium uppercase tracking-[0.08em] text-faint">{label}</span>
      {children}
    </div>
  )
}

const COLORS = [
  ['Pearl lavender canvas', '#f5f2ff', 'bg-canvas'],
  ['Surface', '#FFFFFF', 'bg-surface'],
  ['Pale lavender', '#eee9ff', 'bg-lavender'],
  ['Lilac halo', '#ddd0ff', 'bg-halo'],
  ['Cue violet', '#6c44d9', 'bg-cue-violet'],
  ['Cue lavender accent', '#bca6ff', 'bg-cue-pink'],
    ['Light lavender', '#eee9ff', 'bg-baby'],
  ['Soft lavender', '#bca6ff', 'bg-pink'],
  ['Lilac', '#9671f6', 'bg-lilac'],
  ['Primary violet', '#6c44d9', 'bg-primary'],
  ['Primary pressed', '#4b2e83', 'bg-primary-press'],
  ['Headings & figures', '#584575', 'bg-title'],
  ['Body & secondary text', '#625B70', 'bg-muted'],
  ['Divider', '#e4dcf5', 'bg-line'],
  ['Error', '#B0263F', 'bg-error'],
  ['Success', '#1F7A52', 'bg-success'],
  ['Slip tint', 'Radial #eae2ff → transparent', 'glow-slip'],
]

export function ComponentStates() {
  const { settings } = useStore()
  const [sw, setSw] = useState(true)
  const [dlg, setDlg] = useState(false)
  const [d1, setD1] = useState({ unknown: false, date: '2026-11-19', time: '17:00', tz: 'Asia/Kolkata' })
  const [d2, setD2] = useState(emptyDate('Asia/Kolkata'))
  const [d3, setD3] = useState({ unknown: false, date: '2026-11-25', time: '', tz: 'Asia/Kolkata' })
  const sd = SAMPLE_SERVICES[0]
  const fc = SAMPLE_SERVICES[1]
  const previewSettings = { ...settings, channels: { ...settings.channels, whatsapp: true }, phone: { country: '+91', number: '9876543210', verified: true } }

  return (
    <>
      <PageHeader title="Component states" sub="Reference for the Figma handoff: tokens, variants and states used across RenewCue." />

      <Block title="Brand" note="Wordmark, the Cue mark (rest, turned, listening, ring) and the renewal slip.">
        <div className="flex flex-wrap items-center gap-8">
          <Wordmark size={32} />
          <CueMark size={72} />
          <CueMark size={72} turns={[90, 0, 0]} />
          <CueMark size={72} listening label="Cue, listening" />
          <CueMark size={72} ring label="Cue, saved" />
        </div>
        <div className="bg-signature mt-6 rounded-[28px] p-4 sm:p-8">
          <RenewalSlip
            tag="Sample reminder"
            name="Study Desk"
            amount="₹499"
            amountHint="monthly after trial"
            rows={[
              { label: 'WhatsApp reminder', value: '18 Nov · 5 pm IST' },
              { label: 'Cancel by', value: '19 Nov · 5 pm IST', emphasis: true },
              { label: 'First charge', value: '₹499 on 20 Nov' },
            ]}
          />
        </div>
      </Block>

      <Block title="Colour variables">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {COLORS.map(([n, hex, c]) => (
            <div key={n}>
              <div className={`h-12 rounded-lg border border-line ${c}`} />
              <div className="mt-1.5 text-support font-medium">{n}</div>
              <div className="text-caption text-muted tabular-nums">{hex}</div>
            </div>
          ))}
        </div>
      </Block>

      <Block title="Type variables · Instrument Serif + DM Sans">
        <div className="divide-y divide-line">
          <div className="flex items-baseline justify-between gap-4 py-2"><span className="font-serif text-heading">App heading</span><span className="text-caption text-muted">Instrument Serif 34/40</span></div>
          <div className="flex items-baseline justify-between gap-4 py-2"><span className="font-heading text-service font-semibold">Service name</span><span className="text-caption text-muted">17/24 · 700</span></div>
          <div className="flex items-baseline justify-between gap-4 py-2"><span className="text-[15px]">Body text</span><span className="text-caption text-muted">15/22 · 400</span></div>
          <div className="flex items-baseline justify-between gap-4 py-2"><span className="text-support text-muted">Supporting text</span><span className="text-caption text-muted">14/20 · 400</span></div>
          <div className="flex items-baseline justify-between gap-4 py-2"><span className="text-[15px] tabular-nums">₹1,099 · 19 Nov · 5 pm</span><span className="text-caption text-muted">Tabular numerals</span></div>
        </div>
      </Block>

      <Block title="Buttons" note="Filled violet is reserved for the main action on each screen.">
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
          <Cell label="Primary"><Button variant="primary" icon={<IconPlus size={18} />}>Add service</Button></Cell>
          <Cell label="Hover"><Button variant="primary" className="!bg-primary-hover">Add service</Button></Cell>
          <Cell label="Focus"><Button variant="primary" className="outline-2 outline-offset-2 outline-primary">Add service</Button></Cell>
          <Cell label="Disabled"><Button variant="primary" disabled>Add service</Button></Cell>
          <Cell label="Secondary"><Button>Edit</Button></Cell>
          <Cell label="Hover"><Button className="!border-primary !bg-lavender/50">Edit</Button></Cell>
          <Cell label="Focus"><Button className="outline-2 outline-offset-2 outline-primary">Edit</Button></Cell>
          <Cell label="Disabled"><Button disabled>Edit</Button></Cell>
          <Cell label="Quiet"><Button variant="quiet">Review 1 email</Button></Cell>
          <Cell label="Link"><Button variant="link">Change</Button></Cell>
          <Cell label="Danger"><Button variant="danger">Delete account</Button></Cell>
          <Cell label="Danger disabled"><Button variant="danger" disabled>Delete account</Button></Cell>
        </div>
      </Block>

      <Block title="Navigation">
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="w-[216px] space-y-1 rounded-lg border border-line bg-canvas p-3">
            <NavItem label="Upcoming" Icon={IconCalendar} selected onClick={() => {}} />
            <NavItem label="All services" Icon={IconList} selected={false} badge={1} onClick={() => {}} />
            <NavItem label="Settings" Icon={IconSettings} selected={false} onClick={() => {}} />
          </div>
          <p className="text-support text-muted">Rail item variants: selected (lavender fill, violet text), default, hover (half-lavender) and with a count. On mobile, the same three items sit in the bottom bar.</p>
        </div>
      </Block>

      <Block title="Service rows">
        <ul>
          <UpcomingRow service={sd} settings={previewSettings} onOpen={() => {}} />
          <UpcomingRow service={fc} settings={settings} onOpen={() => {}} />
          <UpcomingRow service={SAMPLE_SERVICES[3]} settings={settings} onOpen={() => {}} />
        </ul>
        <ul className="mt-6">
          {SAMPLE_SERVICES.slice(2).map((s) => (
            <ServiceListRow key={s.id} service={s} onOpen={() => {}} />
          ))}
        </ul>
      </Block>

      <Block title="Fields">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Default" htmlFor="cs1"><Input id="cs1" defaultValue="Study Desk" /></Field>
          <Field label="Highlighted (focus)" htmlFor="cs2"><Input id="cs2" defaultValue="Study Desk" className="!border-primary !bg-lavender/40" /></Field>
          <Field label="Error" htmlFor="cs3" error="Enter the service name."><Input id="cs3" invalid defaultValue="" /></Field>
          <Field label="Disabled" htmlFor="cs4"><Input id="cs4" disabled defaultValue="+91 ••••• ••210" /></Field>
        </div>
        <div className="mt-4 grid gap-3">
          <DateField label="Date and exact time" value={d1} onChange={setD1} />
          <DateField label="Unknown date" value={d2} onChange={setD2} />
          <DateField label="Date only" value={d3} onChange={setD3} />
          <DateField label="Error" value={d3} onChange={setD3} error="The cutoff is after the next charge. Check the provider’s terms." />
        </div>
      </Block>

      <Block title="Switches">
        <div className="divide-y divide-line border-y border-line">
          <Switch checked={sw} onChange={setSw} label="Interactive" description="Toggle me" />
          <Switch checked={false} onChange={() => {}} label="Off" />
          <Switch checked disabled onChange={() => {}} label="Disabled" description="WhatsApp is off in Settings" />
        </div>
      </Block>

      <Block title="Status and source labels" note="Colour always appears with text.">
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          <StatusTag status="active" />
          <StatusTag status="trial" />
          <StatusTag status="paused" />
          <StatusTag status="cancelled" />
          <StatusTag status="review" />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <BasisTag basis="email" />
          <BasisTag basis="calculated" />
          <BasisTag basis="review" />
          <BasisTag basis="you" />
        </div>
      </Block>

      <Block title="Notices">
        <div className="grid gap-3">
          <Notice title="Default">Reminders are timed before the next charge.</Notice>
          <Notice tone="success" title="Success">WhatsApp verified · +91 ••••• ••210</Notice>
          <Notice tone="caution" title="Caution">This code has expired.</Notice>
          <Notice tone="error" title="Error">That code doesn’t match.</Notice>
        </div>
      </Block>

      <Block title="Message previews">
        <div className="grid gap-4">
          <MessagePreview text={messageFor(sd, 'Riya', 'english')} language="English" sendLabel="Wed, 18 Nov · 5 pm IST" onView={() => {}} />
          <MessagePreview text={messageFor(sd, 'Riya', 'hinglish')} language="Hinglish" sendLabel="Wed, 18 Nov · 5 pm IST" state="delivered" onView={() => {}} />
          <MessagePreview text={messageFor(fc, 'Riya', 'english')} language="English" state="off" />
        </div>
      </Block>

      <Block title="Dialog">
        <Button onClick={() => setDlg(true)}>Open sample dialog</Button>
        <Dialog
          open={dlg}
          onClose={() => setDlg(false)}
          title="Have you cancelled Study Desk?"
          description="Keyboard: focus is trapped inside, Escape closes, and focus returns to the trigger."
          footer={
            <>
              <Button onClick={() => setDlg(false)}>Keep tracking</Button>
              <Button variant="primary" onClick={() => setDlg(false)}>Yes, mark cancelled</Button>
            </>
          }
        />
      </Block>
    </>
  )
}
