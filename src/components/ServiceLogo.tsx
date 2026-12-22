import { identifyBrand } from '../lib/brands'
import { useState } from 'react'
import type { Service } from '../lib/types'

type LogoProps = Pick<Service, 'name' | 'providerUrl' | 'customLogo'>

export function ServiceLogo({ name, providerUrl, customLogo }: LogoProps) {
  const [failed, setFailed] = useState('')
  const brand = identifyBrand(name, providerUrl)
  const source = customLogo || brand?.logo
  if (source && source !== failed) {
    return <img referrerPolicy="no-referrer" alt="" width={36} height={36} className="size-9 shrink-0 object-contain" src={source} onError={() => setFailed(source)} />
  }
  const initials = name.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu)?.slice(0, 2)
    .map(word => Array.from(word)[0]).join('').toUpperCase()
  return (
    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[7px] bg-[var(--dashboard-panel,#efedf5)] font-heading text-[13px] font-semibold text-muted">
      {initials || '—'}
    </span>
  )
}
