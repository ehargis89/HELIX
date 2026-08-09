import { addEvent, db } from '../db.js'

/** Erik's real YouTube channel — HELIX bots decide what to post. */
export const DEFAULT_CHANNEL = {
  id: 'yt-ssportsfreak18',
  name: 'ssportsfreak18',
  handle: '@ssportsfreak18',
  googleAccountEmail: 'ssportsfreak18-7264@pages.plusgoogle.com',
  channelUrl: 'https://www.youtube.com/@ssportsfreak18',
  niche: 'Team-led (Growth + Media pick the slate)',
  positioning:
    'Erik’s YouTube channel operated by HELIX. Growth and Media decide niche, titles, and formats from retention + revenue data — not a fixed sports mandate. Faceless-capable packs stack AdSense, affiliates, HELIX product CTAs, and sponsorships toward a $1M/year run-rate.',
  avatarStyle:
    'Faceless-capable: B-roll, screen recordings, motion graphics, AI voiceover. Visual system adapts to whatever niche the editorial board picks.',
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
  const videosPerWeek = input?.videosPerWeek ?? 5
  const avgViewsPerVideo = input?.avgViewsPerVideo ?? 40000
  const rpmCents = input?.rpmCents ?? 700
  const affiliatePerViewCents = input?.affiliatePerViewCents ?? 1.4
  const productConversionRate = input?.productConversionRate ?? 0.0004
  const productAovCents = input?.productAovCents ?? 24900
  const sponsorMonthlyCents = input?.sponsorMonthlyCents ?? 150000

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
        monthlyBurnFocus: 'Let Growth/Media find winning formats fast',
      },
      {
        name: 'Distribution',
        target: '50–150 videos, 25k–100k views/video on winners',
        monthlyBurnFocus: 'Double down on top 20% titles; kill losers fast',
      },
      {
        name: 'Monetization stack',
        target: 'Ads + affiliates + HELIX Content Sprint CTA + brand deals',
        monthlyBurnFocus: 'Own product attached to every CTA',
      },
      {
        name: '$1M run-rate',
        target: '~40k+ views/video × 5/week + affiliates + product + sponsors',
        monthlyBurnFocus: 'Scale cadence / clone winning formats the team discovered',
      },
    ],
    whyThisNiche: [
      'Editorial is bot-owned — Growth + Media pick what ships based on what retains and converts.',
      'Faceless format stays repeatable regardless of topic.',
      'Erik owns @ssportsfreak18; HELIX runs the publishing machine on that account.',
      'Revenue stack (ads + affiliates + product + sponsors) beats betting on one niche forever.',
    ],
  }
}

function usd(cents: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(
    cents / 100,
  )
}

/** Seed ideas only — editorial board may ignore these. */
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

const LEGACY_CHANNEL_ID = 'yt-autonomy-desk'

export function ensureChannelSeeded() {
  const legacy = db.prepare(`SELECT id FROM yt_channels WHERE id = ?`).get(LEGACY_CHANNEL_ID)
  if (legacy) {
    db.prepare(`UPDATE yt_videos SET channel_id = ? WHERE channel_id = ?`).run(
      DEFAULT_CHANNEL.id,
      LEGACY_CHANNEL_ID,
    )
    db.prepare(`DELETE FROM yt_channels WHERE id = ?`).run(LEGACY_CHANNEL_ID)
  }

  const existing = db.prepare(`SELECT id FROM yt_channels WHERE id = ?`).get(DEFAULT_CHANNEL.id)
  db.prepare(
    `INSERT INTO yt_channels (
      id, name, handle, niche, positioning, avatar_style, cadence_per_week, status, created_at,
      google_account_email, channel_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      handle = excluded.handle,
      niche = excluded.niche,
      positioning = excluded.positioning,
      avatar_style = excluded.avatar_style,
      cadence_per_week = excluded.cadence_per_week,
      status = excluded.status,
      google_account_email = excluded.google_account_email,
      channel_url = excluded.channel_url`,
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
    DEFAULT_CHANNEL.googleAccountEmail,
    DEFAULT_CHANNEL.channelUrl,
  )

  if (!existing) {
    addEvent(
      'decision',
      'CEO',
      legacy
        ? `Migrated YouTube engine to ${DEFAULT_CHANNEL.handle} — Growth/Media own the editorial slate.`
        : `Bound HELIX YouTube engine to ${DEFAULT_CHANNEL.handle}; editorial owned by Growth + Media.`,
    )
  }
}
