import { addEvent, db } from '../db.js'

/** Erik's real YouTube channel — HELIX produces publish kits for this account. */
export const DEFAULT_CHANNEL = {
  id: 'yt-ssportsfreak18',
  name: 'ssportsfreak18',
  handle: '@ssportsfreak18',
  googleAccountEmail: 'ssportsfreak18-7264@pages.plusgoogle.com',
  channelUrl: 'https://www.youtube.com/@ssportsfreak18',
  niche: 'Sports highlights, rankings, and fan culture',
  positioning:
    'Erik’s YouTube channel operated by HELIX bots — sports breakdowns, rankings, and highlight-style faceless packs that stack AdSense, affiliates, merch/CTAs, and sponsorships toward a $1M/year run-rate.',
  avatarStyle:
    'Faceless-capable sports aesthetic: game footage fair-use style B-roll, bold lower-thirds, motion graphics, AI voiceover. High-energy, scoreboard-clean, no on-camera host required.',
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
  const avgViewsPerVideo = input?.avgViewsPerVideo ?? 45000
  const rpmCents = input?.rpmCents ?? 650 // sports RPM often mid-pack; stack fills the gap
  const affiliatePerViewCents = input?.affiliatePerViewCents ?? 1.2
  const productConversionRate = input?.productConversionRate ?? 0.00035
  const productAovCents = input?.productAovCents ?? 24900
  const sponsorMonthlyCents = input?.sponsorMonthlyCents ?? 180000 // sports brand deals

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
        monthlyBurnFocus: 'Script → voice → edit system reliability on sports formats',
      },
      {
        name: 'Distribution',
        target: '50–150 videos, 25k–100k views/video on winners',
        monthlyBurnFocus: 'Double down on top 20% titles; kill losers fast',
      },
      {
        name: 'Monetization stack',
        target: 'Ads + sports affiliates + HELIX Content Sprint CTA + brand deals',
        monthlyBurnFocus: 'Own product + merch/affiliate attached to every CTA',
      },
      {
        name: '$1M run-rate',
        target: '~45k views/video × 5/week + affiliates + product + sponsors',
        monthlyBurnFocus: 'Scale cadence / clone winning sports formats',
      },
    ],
    whyThisNiche: [
      'Sports has endless timely hooks — rankings, trades, “what if” matchups, season recaps.',
      'Faceless format is repeatable by bots (script, VO brief, B-roll, thumb).',
      'Erik already owns @ssportsfreak18 — HELIX just needs to produce and publish.',
      'Affiliate + sponsorship stack compounds beyond AdSense RPM.',
    ],
  }
}

function usd(cents: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(
    cents / 100,
  )
}

export const TOPIC_BANK = [
  'Ranking the most overrated trades of the last decade',
  'What if this draft class replayed with today’s analytics?',
  'The quietest roster move that changed a championship run',
  'Top 10 clutch performances fans still argue about',
  'Why this underdog formula keeps winning in the playoffs',
  'Stats that look fake — until you watch the tape',
  'The most disrespectful sports rivalries ranked',
  'One rule change that would break the league overnight',
  'Breakout stars nobody drafted high enough',
  'Championship DNA: what contenders share on film',
  'The worst contract decisions of the modern era',
  'Highlight-channel secrets: hooks that stop the scroll',
  'Season preview: bold predictions with receipts',
  'Underrated role players who actually win titles',
  'From highlight to checkout — sports CTAs that don’t kill trust',
]

const LEGACY_CHANNEL_ID = 'yt-autonomy-desk'

export function ensureChannelSeeded() {
  // Move any Autonomy Desk rows onto Erik's real channel id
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
        ? `Migrated YouTube engine to Erik’s channel ${DEFAULT_CHANNEL.handle} (${DEFAULT_CHANNEL.googleAccountEmail}).`
        : `Bound HELIX YouTube engine to Erik’s channel ${DEFAULT_CHANNEL.handle} (${DEFAULT_CHANNEL.googleAccountEmail}).`,
    )
  }
}
