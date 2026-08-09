export type PlatformId =
  | 'youtube'
  | 'youtube_shorts'
  | 'tiktok'
  | 'instagram_reels'
  | 'facebook_reels'
  | 'x'
  | 'snapchat_spotlight'
  | 'linkedin'
  | 'newsletter'

export interface PayingPlatform {
  id: PlatformId
  name: string
  handleSuggestion: string
  paysHow: string
  facelessFit: 'excellent' | 'good' | 'fair'
  format: string
  maxLengthSec?: number
  priority: number
  /** At-scale yearly estimate helpers */
  model: {
    postsPerWeek: number
    avgViewsPerPost: number
    /** platform native pay per 1k views in cents (RPM-like) */
    nativeRpmCents: number
    affiliatePerViewCents: number
    productConversionRate: number
    productAovCents: number
    otherMonthlyCents: number
    otherLabel: string
  }
  notes: string[]
}

/**
 * Platforms that can put money in Erik's account — native creator pay
 * and/or direct commerce. LinkedIn/newsletter included because they pay
 * via high-intent product conversion even without a "creator fund."
 */
export const PAYING_PLATFORMS: PayingPlatform[] = [
  {
    id: 'youtube',
    name: 'YouTube Long-form',
    handleSuggestion: '@ssportsfreak18',
    paysHow: 'AdSense + Super Thanks + members + affiliates + product CTAs',
    facelessFit: 'excellent',
    format: '8–12 min documentary VO + B-roll',
    priority: 1,
    model: {
      postsPerWeek: 5,
      avgViewsPerPost: 40000,
      nativeRpmCents: 800,
      affiliatePerViewCents: 1.5,
      productConversionRate: 0.00045,
      productAovCents: 24900,
      otherMonthlyCents: 150000,
      otherLabel: 'Sponsorships',
    },
    notes: ["Erik's live channel @ssportsfreak18 — HELIX flagship.", 'Sports stack + HELIX product CTAs.'],
  },
  {
    id: 'youtube_shorts',
    name: 'YouTube Shorts',
    handleSuggestion: '@ssportsfreak18',
    paysHow: 'Shorts Fund / ads revenue sharing + funnel to long-form',
    facelessFit: 'excellent',
    format: '30–45s vertical cut-down with bold captions',
    maxLengthSec: 60,
    priority: 2,
    model: {
      postsPerWeek: 10,
      avgViewsPerPost: 80000,
      nativeRpmCents: 60,
      affiliatePerViewCents: 0.4,
      productConversionRate: 0.00008,
      productAovCents: 24900,
      otherMonthlyCents: 0,
      otherLabel: '—',
    },
    notes: ['Use to feed the long-form channel.', 'Native RPM is low — treat as distribution.'],
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    handleSuggestion: '@ssportsfreak18',
    paysHow: 'Creativity Program Rewards + TikTok Shop / affiliate + bio CTA',
    facelessFit: 'excellent',
    format: '20–35s faceless VO, pattern interrupts, caption-led',
    maxLengthSec: 60,
    priority: 3,
    model: {
      postsPerWeek: 10,
      avgViewsPerPost: 120000,
      nativeRpmCents: 70,
      affiliatePerViewCents: 0.9,
      productConversionRate: 0.00012,
      productAovCents: 24900,
      otherMonthlyCents: 200000,
      otherLabel: 'TikTok Shop / brand deals',
    },
    notes: ['Creativity Program pays on qualified views.', 'Shop affiliates can out-earn the fund.'],
  },
  {
    id: 'instagram_reels',
    name: 'Instagram Reels',
    handleSuggestion: '@ssportsfreak18',
    paysHow: 'Reels bonuses (when offered) + subscriptions + gifts + bio/product funnel',
    facelessFit: 'excellent',
    format: '20–30s vertical, premium motion, clean captions',
    maxLengthSec: 90,
    priority: 4,
    model: {
      postsPerWeek: 7,
      avgViewsPerPost: 70000,
      nativeRpmCents: 40,
      affiliatePerViewCents: 0.7,
      productConversionRate: 0.0002,
      productAovCents: 24900,
      otherMonthlyCents: 120000,
      otherLabel: 'Collabs / subscriptions',
    },
    notes: ['Bonuses are region/eligibility dependent.', 'Strong for brand aesthetic + product CTA.'],
  },
  {
    id: 'facebook_reels',
    name: 'Facebook Reels',
    handleSuggestion: 'ssportsfreak18',
    paysHow: 'In-stream ads / Reels play bonuses (eligibility varies) + group funnel',
    facelessFit: 'excellent',
    format: 'Same vertical master as IG/TikTok, slightly clearer CTA',
    maxLengthSec: 90,
    priority: 5,
    model: {
      postsPerWeek: 7,
      avgViewsPerPost: 90000,
      nativeRpmCents: 50,
      affiliatePerViewCents: 0.5,
      productConversionRate: 0.0001,
      productAovCents: 24900,
      otherMonthlyCents: 80000,
      otherLabel: 'Page ads / bonuses',
    },
    notes: ['Often overlooked — older demo with buying power.', 'Cross-post from IG Reels master.'],
  },
  {
    id: 'x',
    name: 'X (Twitter)',
    handleSuggestion: '@ssportsfreak18',
    paysHow: 'Ads revenue sharing + paid subscriptions + affiliate links',
    facelessFit: 'good',
    format: 'Thread + short clip; punchy operator takes',
    maxLengthSec: 60,
    priority: 6,
    model: {
      postsPerWeek: 12,
      avgViewsPerPost: 35000,
      nativeRpmCents: 35,
      affiliatePerViewCents: 0.6,
      productConversionRate: 0.00025,
      productAovCents: 24900,
      otherMonthlyCents: 50000,
      otherLabel: 'Subscriptions',
    },
    notes: ['Needs verified/eligible account for revenue share.', 'Great for high-intent operators.'],
  },
  {
    id: 'snapchat_spotlight',
    name: 'Snapchat Spotlight',
    handleSuggestion: 'ssportsfreak18',
    paysHow: 'Spotlight performance payouts',
    facelessFit: 'good',
    format: 'Fast vertical novelty + clear hook in 1s',
    maxLengthSec: 60,
    priority: 7,
    model: {
      postsPerWeek: 5,
      avgViewsPerPost: 100000,
      nativeRpmCents: 55,
      affiliatePerViewCents: 0.2,
      productConversionRate: 0.00005,
      productAovCents: 24900,
      otherMonthlyCents: 0,
      otherLabel: '—',
    },
    notes: ['Payouts vary hard by competition.', 'Use as upside, not core dependency.'],
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    handleSuggestion: 'ssportsfreak18',
    paysHow: 'No big creator fund — pays via B2B leads & $249–$697 product sales',
    facelessFit: 'fair',
    format: 'Native text carousel / short clip + document post',
    priority: 8,
    model: {
      postsPerWeek: 5,
      avgViewsPerPost: 15000,
      nativeRpmCents: 0,
      affiliatePerViewCents: 0.3,
      productConversionRate: 0.0012,
      productAovCents: 24900,
      otherMonthlyCents: 0,
      otherLabel: '—',
    },
    notes: ['Highest purchase intent for HELIX B2B offers.', 'Treat as sales channel, not ad RPM.'],
  },
  {
    id: 'newsletter',
    name: 'Newsletter (Beehiiv/Substack)',
    handleSuggestion: 'ssportsfreak18 Weekly',
    paysHow: 'Paid subs + sponsorships + product CTA each issue',
    facelessFit: 'excellent',
    format: '800–1200 word issue + clip embed',
    priority: 9,
    model: {
      postsPerWeek: 1,
      avgViewsPerPost: 8000, // opens/reads proxy
      nativeRpmCents: 0,
      affiliatePerViewCents: 3,
      productConversionRate: 0.008,
      productAovCents: 24900,
      otherMonthlyCents: 400000,
      otherLabel: 'Sponsorships + paid subs',
    },
    notes: ['Owns the audience (not rented).', 'Best LTV companion to short-form.'],
  },
]

export function platformYearly(p: PayingPlatform) {
  const m = p.model
  const postsPerYear = m.postsPerWeek * 52
  const viewsPerYear = postsPerYear * m.avgViewsPerPost
  const nativeCents = Math.round((viewsPerYear / 1000) * m.nativeRpmCents)
  const affiliateCents = Math.round(viewsPerYear * m.affiliatePerViewCents)
  const productCents = Math.round(viewsPerYear * m.productConversionRate * m.productAovCents)
  const otherCents = m.otherMonthlyCents * 12
  const totalCents = nativeCents + affiliateCents + productCents + otherCents
  return {
    platformId: p.id,
    name: p.name,
    postsPerYear,
    viewsPerYear,
    nativeCents,
    affiliateCents,
    productCents,
    otherCents,
    otherLabel: m.otherLabel,
    totalCents,
    nativeDisplay: usd(nativeCents),
    affiliateDisplay: usd(affiliateCents),
    productDisplay: usd(productCents),
    otherDisplay: usd(otherCents),
    totalDisplay: usd(totalCents),
  }
}

export function multiPlatformMillionModel() {
  const rows = PAYING_PLATFORMS.map(platformYearly)
  const naiveTotalCents = rows.reduce((s, r) => s + r.totalCents, 0)
  // Summing platforms double-counts overlapping audience. Conservative blend keeps ~32%.
  const conservativeCents = Math.round(naiveTotalCents * 0.32)
  return {
    rows,
    totalCents: conservativeCents,
    naiveTotalCents,
    totalDisplay: usd(conservativeCents),
    naiveTotalDisplay: usd(naiveTotalCents),
    hitsMillion: conservativeCents >= 100_000_000,
    millionGapDisplay: usd(Math.max(0, 100_000_000 - conservativeCents)),
    thesis: [
      'One master faceless story → cut native packs for every platform that pays.',
      'Short platforms pay native RPM poorly; they win on volume + product/affiliate.',
      'YouTube + Newsletter carry trust; TikTok/IG/FB carry reach; LinkedIn carries B2B buyers.',
      'Never depend on one creator fund — stack native pay + affiliates + HELIX SKUs.',
      'Per-platform rows are siloed max; headline total uses a conservative overlap blend.',
    ],
  }
}

function usd(cents: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(cents / 100)
}

export function getPlatform(id: string) {
  return PAYING_PLATFORMS.find((p) => p.id === id)
}
