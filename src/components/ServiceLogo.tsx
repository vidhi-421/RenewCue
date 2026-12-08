import { useState } from 'react'
import type { Service } from '../lib/types'

type LogoProps = Pick<Service, 'name' | 'providerUrl' | 'customLogo'>

// Only known product hosts qualify. Shared parent domains require a matching name.
const brands = [
  ['netflix', 'netflix', 'netflix.com'],
  ['spotify', 'spotify', 'spotify.com'],
  ['youtube', 'youtube|youtube premium|youtube red', 'youtube.com'],
  ['youtube-music', 'youtube music', 'music.youtube.com'],
  ['amazon-prime', 'amazon prime|prime membership', ''],
  ['prime-video', 'amazon prime video|prime video', 'primevideo.com'],
  ['canva', 'canva', 'canva.com'],
  ['chatgpt', 'chatgpt|chat gpt|openai chatgpt', 'chatgpt.com|chat.openai.com'],
  ['google-one', 'google one|google 1', 'one.google.com'],
  ['microsoft-365', 'microsoft 365|office 365|m365', 'microsoft365.com|office.com'],
  ['apple-music', 'apple music', 'music.apple.com'],
  ['adobe', 'adobe|adobe creative cloud|creative cloud|adobe photoshop|adobe acrobat', 'adobe.com'],
  ['notion', 'notion|notion ai', 'notion.so|notion.com'],
  ['github', 'github|github copilot', 'github.com'],
  ['figma', 'figma', 'figma.com'],
  ['dropbox', 'dropbox', 'dropbox.com'],
  ['discord', 'discord|discord nitro', 'discord.com'],
  ['slack', 'slack', 'slack.com'],
  ['zoom', 'zoom|zoom workplace', 'zoom.us|zoom.com'],
  ['disney-plus', 'disney+|disney plus|disney+ hotstar', 'disneyplus.com'],
  ['icloud', 'icloud|icloud+|icloud plus', 'icloud.com'],
  ['hulu', 'hulu', 'hulu.com'],
  ['google-drive', 'google drive', 'drive.google.com'],
  ['twitch', 'twitch', 'twitch.tv'],
]

const names = new Map<string, string>()
const domains = new Map<string, string>()
for (const [brand, aliases, hosts] of brands) {
  for (const alias of aliases.split('|')) names.set(alias, brand)
  for (const host of hosts.split('|')) if (host) domains.set(host, brand)
}

const shared: Record<string, string[]> = {
  'amazon.com': ['amazon-prime', 'prime-video'],
  'amazon.in': ['amazon-prime', 'prime-video'],
  'amazon.co.uk': ['amazon-prime', 'prime-video'],
  'google.com': ['google-one', 'google-drive', 'youtube', 'youtube-music'],
  'apple.com': ['apple-music', 'icloud'],
  'microsoft.com': ['microsoft-365'],
  'openai.com': ['chatgpt'],
}

function identify(name: string, provider: string) {
  const normalized = name.trim().toLowerCase().replace(/[\s–—-]+/g, ' ')
  const base = normalized.replace(/(?: (?:premium|plus|pro|family|individual|student|standard|basic|monthly|annual|yearly|business|personal|plan|team|teams|\d+\s?(?:gb|tb)))+$/, '')
  const named = names.get(normalized) ?? names.get(base)
  if (!provider.trim()) return named
  try {
    const url = new URL(/^https?:\/\//i.test(provider) ? provider : 'https://' + provider)
    if (url.username || url.password || url.port) return
    const host = url.hostname.replace(/^www\./, '')
    const product = domains.get(host)
    if (product) return named && product !== named ? undefined : product
    if (named && (shared[host]?.includes(named) || [...domains].some(([domain, id]) =>
      id === named && host.endsWith('.' + domain)))) return named
  } catch {
    return
  }
}

export function ServiceLogo({ name, providerUrl, customLogo }: LogoProps) {
  const [failed, setFailed] = useState('')
  const brand = identify(name, providerUrl)
  const source = customLogo || (brand && '/brands/' + brand + '.svg')
  if (source && source !== failed) {
    return <img alt="" width={36} height={36} className="size-9 shrink-0 object-contain" src={source} onError={() => setFailed(source)} />
  }
  const initials = name.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu)?.slice(0, 2)
    .map(word => Array.from(word)[0]).join('').toUpperCase()
  return (
    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[7px] bg-[#efedf5] font-heading text-[13px] font-semibold text-muted">
      {initials || '—'}
    </span>
  )
}
