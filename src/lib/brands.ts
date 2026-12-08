import catalogue from './brands.json'

export interface Brand {
  id: string
  name: string
  aliases: string[]
  category: string
  domain: string
  logo: string
  source: string
  verified: string
}

export const brands: Brand[] = catalogue

function key(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/\+/g, 'plus').replace(/[^\p{L}\p{N}]/gu, '')
}

const names = new Map<string, Brand>()
const hosts = new Map<string, Brand[]>()
const index = brands.map(brand => {
  const terms = [brand.name, ...brand.aliases].map(key)
  for (const term of terms) names.set(term, brand)
  if (brand.logo) hosts.set(brand.domain, [...(hosts.get(brand.domain) ?? []), brand])
  return { brand, terms }
})

const shared: Record<string, string[]> = {
  'amazon.com': ['amazon-prime', 'prime-video'],
  'amazon.in': ['amazon-prime', 'prime-video'],
  'amazon.co.uk': ['amazon-prime', 'prime-video'],
  'google.com': ['google-one', 'google-drive', 'youtube', 'youtube-music', 'google-gemini'],
  'apple.com': ['apple-music', 'icloud', 'apple-tv-plus'],
  'microsoft.com': ['microsoft-365', 'microsoft-onedrive', 'microsoft-copilot'],
  'openai.com': ['chatgpt'],
  'notion.com': ['notion'],
  'zoom.com': ['zoom'],
  'office.com': ['microsoft-365'],
  'audible.in': ['audible'],
  'jiohotstar.com': ['jiohotstar'],
}

export function identifyBrand(name: string, provider = ''): Brand | undefined {
  const normalized = name.trim().toLowerCase().replace(/[\s–—-]+/g, ' ')
  let named = names.get(key(normalized))
  let base = normalized
  while (!named) {
    const shorter = base.replace(/ (premium|plus|pro|family|individual|student|standard|basic|monthly|annual|yearly|business|personal|plan|teams?|\d+\s?(?:gb|tb))$/, '')
    if (shorter === base) break
    base = shorter
    named = names.get(key(base))
  }
  if (!provider.trim()) return named
  try {
    const url = new URL(/^https?:\/\//i.test(provider) ? provider : 'https://' + provider)
    if (url.username || url.password || url.port) return
    const host = url.hostname.replace(/^www\./, '')
    // Resolve the most specific host first. Never infer a product from a shared parent.
    const parts = host.split('.')
    while (parts.length >= 2) {
      const domain = parts.join('.')
      const candidates = hosts.get(domain)
      if (candidates?.length || Object.prototype.hasOwnProperty.call(shared, domain)) {
        if (named) return candidates?.includes(named) || shared[domain]?.includes(named.id) ? named : undefined
        if (shared[domain]?.length > 1 || candidates?.length !== 1) return
        return candidates[0]
      }
      parts.shift()
    }
  } catch {
    return
  }
}

export function searchBrands(text: string) {
  const q = key(text)
  if (!q) return []
  return index.flatMap(({ brand, terms }) => {
    const score = terms.includes(q) ? 0 : terms.some(t => t.startsWith(q)) ? 1
      : q.length >= 3 && terms.some(t => t.includes(q)) ? 2 : -1
    return score < 0 ? [] : [{ brand, score }]
  }).sort((a, b) => a.score - b.score || a.brand.name.localeCompare(b.brand.name))
    .slice(0, 7).map(item => item.brand)
}
