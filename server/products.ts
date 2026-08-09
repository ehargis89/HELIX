export type ProductId =
  | 'content-sprint'
  | 'content-line'
  | 'yt-faceless-pack'
  | 'social-syndicate'
  | 'lead-engine'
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
  /** First go-to-market offers */
  featured: boolean
  /** Shown on storefront; false = pipeline / later */
  active: boolean
  category: 'content' | 'pipeline'
}

/**
 * Go-to-market: start with content (simplest deliverable, fastest cash).
 * Better than raw "blog posts": sell an Authority Content Sprint —
 * one pillar article + social atoms a buyer can publish this week.
 */
export const PRODUCTS: Product[] = [
  {
    id: 'content-sprint',
    sku: 'HLX-CONTENT-SPRINT',
    name: 'Authority Content Sprint',
    tagline: '1 SEO pillar article + 5 social posts, ready to publish this week.',
    problem: 'You need visible content now, not a messy freelance back-and-forth.',
    deliverable:
      'One 1,200–1,600 word SEO article (title options, meta description, H2 outline), plus 5 platform-ready social posts derived from it, and a 3-bullet CTA suggestion block.',
    priceCents: 24900,
    currency: 'usd',
    ownerDept: 'production',
    workerRoles: ['Floor Lead', 'Production Worker', 'Manufacturing Engineer', 'Quality Inspector'],
    turnaroundHours: 24,
    incomeModel: 'Entry productized service',
    stripePriceEnv: 'STRIPE_PRICE_CONTENT_SPRINT',
    featured: true,
    active: true,
    category: 'content',
  },
  {
    id: 'content-line',
    sku: 'HLX-CONTENT-4',
    name: 'Content Production Line',
    tagline: 'Four publish-ready SEO articles in your voice.',
    problem: 'Content cadence stalls without a full editorial team.',
    deliverable:
      '4 long-form articles (1,200–1,800 words each), titles, metas, internal link suggestions, and a social blurb pack (3 posts per article).',
    priceCents: 69700,
    currency: 'usd',
    ownerDept: 'production',
    workerRoles: ['Floor Lead', 'Production Worker', 'Manufacturing Engineer', 'Quality Inspector'],
    turnaroundHours: 48,
    incomeModel: 'Productized content pack',
    stripePriceEnv: 'STRIPE_PRICE_CONTENT_LINE',
    featured: true,
    active: true,
    category: 'content',
  },
  {
    id: 'yt-faceless-pack',
    sku: 'HLX-YT-FACELESS',
    name: 'Faceless YouTube Publish Kit',
    tagline: 'Script, thumb brief, B-roll list, SEO, and CTAs for one video.',
    problem: 'Faceless channels stall on scripting and packaging, not ideas.',
    deliverable:
      'Full faceless publish kit: 5 title options, thumbnail brief, hook, voiceover script, shot list, description, tags, end-screen CTA, affiliate/product insert points.',
    priceCents: 34900,
    currency: 'usd',
    ownerDept: 'editing',
    workerRoles: ['Edit Lead', 'Video Editor', 'Floor Lead', 'Production Worker', 'Quality Inspector'],
    turnaroundHours: 24,
    incomeModel: 'Productized YouTube kit (also powers HELIX channel)',
    stripePriceEnv: 'STRIPE_PRICE_YT_FACELESS',
    featured: true,
    active: true,
    category: 'content',
  },
  {
    id: 'social-syndicate',
    sku: 'HLX-SOCIAL-SYNDICATE',
    name: 'Multi-Platform Paying Social Kit',
    tagline: 'One idea → TikTok, Reels, Shorts, X, LinkedIn, Newsletter packs.',
    problem: 'Creators leave money on the table by posting to one platform.',
    deliverable:
      'Native publish kits for YouTube Shorts, TikTok, Instagram Reels, Facebook Reels, X, Snapchat Spotlight, LinkedIn, and a newsletter issue — captions, hooks, CTAs, monetization notes.',
    priceCents: 49900,
    currency: 'usd',
    ownerDept: 'growth',
    workerRoles: ['Growth Lead', 'Production Worker', 'Quality Inspector'],
    turnaroundHours: 36,
    incomeModel: 'Productized distribution pack',
    stripePriceEnv: 'STRIPE_PRICE_SOCIAL_SYNDICATE',
    featured: true,
    active: true,
    category: 'content',
  },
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
    featured: false,
    active: false,
    category: 'pipeline',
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
    featured: false,
    active: false,
    category: 'pipeline',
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
    featured: false,
    active: false,
    category: 'pipeline',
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
    featured: false,
    active: false,
    category: 'pipeline',
  },
]

export function getProduct(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id)
}

export function getStorefrontProducts(): Product[] {
  return PRODUCTS.filter((p) => p.active)
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(
    cents / 100,
  )
}
