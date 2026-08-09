export type ProductId =
  | 'lead-engine'
  | 'content-line'
  | 'compliance-factory'
  | 'support-autopilot'
  | 'research-radar'

export interface Product {
  id: ProductId
  sku: string
  name: string
  tagline: string
  problem: string
  deliverable: string
  priceCents: number
  currency: 'usd'
  ownerDept: string
  workerRoles: string[]
  turnaroundHours: number
  incomeModel: string
  stripePriceEnv: string
}

/** Five revenue products staff selected for full automation. */
export const PRODUCTS: Product[] = [
  {
    id: 'lead-engine',
    sku: 'HLX-LEAD-50',
    name: 'Lead Qualification Engine',
    tagline: '50 scored, enriched B2B leads ready to book.',
    problem: 'Manual lead research burns sales hours and misses fit.',
    deliverable:
      'CSV + briefing of 50 ICP-matched leads with scores, emails/domains, outreach angles, and next actions.',
    priceCents: 49700,
    currency: 'usd',
    ownerDept: 'growth',
    workerRoles: ['Growth Lead', 'Revenue Analyst', 'Quality Inspector'],
    turnaroundHours: 24,
    incomeModel: 'Per-pack productized service',
    stripePriceEnv: 'STRIPE_PRICE_LEAD_ENGINE',
  },
  {
    id: 'content-line',
    sku: 'HLX-CONTENT-4',
    name: 'Content Production Line',
    tagline: 'Four publish-ready SEO articles in your voice.',
    problem: 'Content cadence stalls without a full editorial team.',
    deliverable:
      '4 long-form articles (1,200–1,800 words), titles, metas, internal link suggestions, and social blurb pack.',
    priceCents: 79700,
    currency: 'usd',
    ownerDept: 'production',
    workerRoles: ['Floor Lead', 'Production Worker', 'Quality Inspector'],
    turnaroundHours: 48,
    incomeModel: 'Per-pack productized service',
    stripePriceEnv: 'STRIPE_PRICE_CONTENT_LINE',
  },
  {
    id: 'compliance-factory',
    sku: 'HLX-COMPLY-KIT',
    name: 'Compliance Document Factory',
    tagline: 'Policy + contract starter kit tailored to your ops.',
    problem: 'Compliance packs are slow, expensive, and inconsistent.',
    deliverable:
      'Privacy policy, terms outline, data processing addendum draft, security questionnaire answers, and General Counsel revision notes. Drafts for business use — licensed attorney sign-off still recommended for your jurisdiction.',
    priceCents: 89900,
    currency: 'usd',
    ownerDept: 'legal',
    workerRoles: ['General Counsel', 'QA Lead', 'Quality Inspector'],
    turnaroundHours: 36,
    incomeModel: 'Per-kit productized service',
    stripePriceEnv: 'STRIPE_PRICE_COMPLIANCE',
  },
  {
    id: 'support-autopilot',
    sku: 'HLX-SUPPORT-SETUP',
    name: 'Support Desk Autopilot',
    tagline: 'Knowledge base + tier-1 reply playbooks for your product.',
    problem: 'Support queues spike cost while overnight quality slips.',
    deliverable:
      'Ingested FAQ knowledge map, 25 tier-1 reply templates, escalation matrix, and bot prompt pack ready to deploy.',
    priceCents: 149900,
    currency: 'usd',
    ownerDept: 'engineering',
    workerRoles: ['Eng Manager', 'Software Engineer', 'QA Lead'],
    turnaroundHours: 72,
    incomeModel: 'Setup fee (SaaS retainers later)',
    stripePriceEnv: 'STRIPE_PRICE_SUPPORT',
  },
  {
    id: 'research-radar',
    sku: 'HLX-RADAR-WEEK',
    name: 'Market Research Radar',
    tagline: 'Competitor and niche opportunity report for your market.',
    problem: 'Competitive intel is ad-hoc; decisions lag the market.',
    deliverable:
      '10–15 page market brief: competitors, positioning gaps, pricing signals, opportunity bets, and 30-day action plan.',
    priceCents: 39900,
    currency: 'usd',
    ownerDept: 'rnd',
    workerRoles: ['R&D Lead', 'Researcher', 'Growth Lead'],
    turnaroundHours: 24,
    incomeModel: 'Per-report productized service',
    stripePriceEnv: 'STRIPE_PRICE_RESEARCH',
  },
]

export function getProduct(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id)
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(
    cents / 100,
  )
}
