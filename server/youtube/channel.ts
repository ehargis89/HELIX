import { addEvent, db } from '../db.js'

/** HELIX-owned faceless channel engineered toward a $1M/year stack. */
export const DEFAULT_CHANNEL = {
  id: 'yt-autonomy-desk',
  name: 'Autonomy Desk',
  handle: '@AutonomyDesk',
  niche: 'AI leverage systems for operators (faceless)',
  positioning:
    'Faceless documentary-style channel that teaches how to build automated income systems — then funnels viewers into HELIX content packs, tool affiliates, and sponsorships.',
  avatarStyle:
    'No face on camera. Stock + screen recordings + motion graphics + AI voiceover. Cold, precise, operator aesthetic.',
  cadencePerWeek: 5,
  status: 'building',
}

/**
 * Transparent path to $1M/year — AdSense alone rarely hits this.
 * Stack: ads + affiliates + digital products + sponsorships.
 */
export function millionPathModel(input?: {
  videosPerWeek?: number
  avgViewsPerVideo?: number
  rpmCents?: number
  affiliatePerViewCents?: number
  productConversionRate?: number
  productAovCents?: number
  sponsorMonthlyCents?: number
}) {
  // At-scale assumptions (not day-one). Tuned to clear ~$1M with a stacked model.
  const videosPerWeek = input?.videosPerWeek ?? 5
  const avgViewsPerVideo = input?.avgViewsPerVideo ?? 40000
  const rpmCents = input?.rpmCents ?? 800 // $8.00 RPM — AI/business leverage niche potential
  const affiliatePerViewCents = input?.affiliatePerViewCents ?? 1.5
  const productConversionRate = input?.productConversionRate ?? 0.00045 // 0.045% of views → $249 sprint
  const productAovCents = input?.productAovCents ?? 24900
  const sponsorMonthlyCents = input?.sponsorMonthlyCents ?? 150000 // $1.5k/mo blended

  const videosPerYear = videosPerWeek * 52
  const viewsPerYear = videosPerYear * avgViewsPerVideo
  const adsCents = Math.round((viewsPerYear / 1000) * rpmCents)
  const affiliateCents = Math.round(viewsPerYear * affiliatePerViewCents)
  const productCents = Math.round(viewsPerYear * productConversionRate * productAovCents)
  const sponsorCents = sponsorMonthlyCents * 12
  const totalCents = adsCents + affiliateCents + productCents + sponsorCents

  return {
    assumptions: {
      videosPerWeek,
      avgViewsPerVideo,
      rpmDollars: rpmCents / 100,
      affiliatePerViewDollars: affiliatePerViewCents / 100,
      productConversionRate,
      productAovDollars: productAovCents / 100,
      sponsorMonthlyDollars: sponsorMonthlyCents / 100,
      videosPerYear,
      viewsPerYear,
    },
    yearly: {
      adsCents,
      affiliateCents,
      productCents,
      sponsorCents,
      totalCents,
      adsDisplay: usd(adsCents),
      affiliateDisplay: usd(affiliateCents),
      productDisplay: usd(productCents),
      sponsorDisplay: usd(sponsorCents),
      totalDisplay: usd(totalCents),
      hitsMillion: totalCents >= 100_000_000,
      millionGapCents: Math.max(0, 100_000_000 - totalCents),
      millionGapDisplay: usd(Math.max(0, 100_000_000 - totalCents)),
    },
    milestones: [
      {
        name: 'Foundation',
        target: '0–50 videos, 1k subs, RPM unlocked',
        monthlyBurnFocus: 'Script → voice → edit system reliability',
      },
      {
        name: 'Distribution',
        target: '50–150 videos, 25k–100k views/video on winners',
        monthlyBurnFocus: 'Double down on top 20% titles; kill losers fast',
      },
      {
        name: 'Monetization stack',
        target: 'Ads + 2 affiliate offers + HELIX Content Sprint CTA',
        monthlyBurnFocus: 'Own product attached to every CTA',
      },
      {
        name: '$1M run-rate',
        target: '~45k views/video × 5/week + affiliates + product + sponsors',
        monthlyBurnFocus: 'Scale cadence / clone winning formats',
      },
    ],
    whyThisNiche: [
      'Commercial intent: viewers already want leverage, tools, and systems.',
      'Faceless format is repeatable by bots (script, VO brief, B-roll, thumb).',
      'HELIX can sell its own Content Sprint ($249) in-video — not only AdSense.',
      'Affiliate tools (AI, hosting, editors, stock) compound with every upload.',
    ],
  }
}

function usd(cents: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(
    cents / 100,
  )
}

export const TOPIC_BANK = [
  'I replaced a 5-person content team with a bot floor — here’s the exact stack',
  'The $249 content machine that funds a YouTube channel',
  'Faceless channels that print money in 2026 (and the ones that die)',
  'Why AdSense alone won’t make you rich — build the stack instead',
  'One video format that compounds for 12 months',
  'How to brief AI so scripts don’t sound like AI',
  'The operator’s thumbnail system (no designer on payroll)',
  'Turn every video into a product checkout — without being salesy',
  'Automation vs agency: real unit economics',
  'The 5-video/week cadence without burnout (bot edition)',
  'Affiliate offers that don’t destroy trust',
  'From 0 to monetization: the first 30 uploads plan',
  'Kill vanity metrics — track revenue per upload',
  'Documentary B-roll that looks expensive on a $0 face budget',
  'SEO titles that win vs titles that get ignored',
]

export function ensureChannelSeeded() {
  const row = db.prepare(`SELECT id FROM yt_channels WHERE id = ?`).get(DEFAULT_CHANNEL.id)
  if (row) return
  db.prepare(
    `INSERT INTO yt_channels (
      id, name, handle, niche, positioning, avatar_style, cadence_per_week, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    DEFAULT_CHANNEL.id,
    DEFAULT_CHANNEL.name,
    DEFAULT_CHANNEL.handle,
    DEFAULT_CHANNEL.niche,
    DEFAULT_CHANNEL.positioning,
    DEFAULT_CHANNEL.avatarStyle,
    DEFAULT_CHANNEL.cadencePerWeek,
    DEFAULT_CHANNEL.status,
    new Date().toISOString(),
  )
  addEvent(
    'decision',
    'CEO',
    'Launched Autonomy Desk — HELIX-owned faceless YouTube venture aimed at a $1M/year stack.',
  )
}
