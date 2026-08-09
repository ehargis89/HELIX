import { addEvent, db } from '../db.js'

/** Erik's real YouTube channel — HELIX bots decide what to post. */
export const DEFAULT_CHANNEL = {
  id: 'yt-ssportsfreak18',
  name: 'ssportsfreak18',
  handle: '@ssportsfreak18',
  googleAccountEmail: 'ssportsfreak18-7264@pages.plusgoogle.com',
  channelUrl: 'https://www.youtube.com/@ssportsfreak18',
  niche: 'Team-led (Marketing researches demand → Growth + Media pick the slate; R&D develops formats)',
  /** Pre-YPP: grow subscribers first; monetization stack comes after eligibility. */
  phase: 'subscribers' as const,
  positioning:
    'Erik’s YouTube channel operated by HELIX. Phase 1 = subscriber growth (not monetized yet). Marketing researches what the public wants and market whitespace for max views; Growth and Media lock titles; R&D researches and develops formats, pipelines, and prototypes. Faceless-capable. Revenue CTAs stay soft until YouTube Partner Program eligibility.',
  avatarStyle:
    'Faceless-capable: B-roll, screen recordings, motion graphics, AI voiceover. Visual system adapts to whatever niche the editorial board picks. Every end screen pushes Subscribe.',
  cadencePerWeek: 5,
  status: 'building',
  /** Soft targets toward YPP — not live analytics yet. */
  subscriberGoals: {
    nowFocus: 'Get people to subscribe',
    yppSubs: 1000,
    yppWatchHours: 4000,
    nearTerm: [100, 250, 500, 1000],
  },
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
        name: 'Phase 1 — Subscribers',
        target: 'Hit 1,000 subs + 4,000 watch hours (YPP gate)',
        monthlyBurnFocus: 'Hooks, series, binge loops, every CTA = Subscribe',
      },
      {
        name: 'Foundation',
        target: '0–50 videos while climbing to YPP',
        monthlyBurnFocus: 'Let Growth/Media find formats that earn subs',
      },
      {
        name: 'Distribution',
        target: '50–150 videos, 25k–100k views/video on winners',
        monthlyBurnFocus: 'Double down on top 20% titles; kill losers fast',
      },
      {
        name: 'Monetization stack (after YPP)',
        target: 'Ads + affiliates + HELIX product CTA + brand deals',
        monthlyBurnFocus: 'Only after Partner eligibility — keep subscribe first until then',
      },
    ],
    whyThisNiche: [
      'Channel is pre-monetization — optimize for subscribers and watch time first.',
      'Marketing researches public demand + market whitespace for max views; Growth + Media lock the slate.',
      'R&D researches and develops formats, pipelines, and prototypes that make videos better.',
      'Erik owns @ssportsfreak18; HELIX runs the publishing machine on that account.',
    ],
  }
}

/** Explicit Phase-1 subscriber roadmap (shown on /youtube). */
export function subscriberGrowthPlan() {
  const g = DEFAULT_CHANNEL.subscriberGoals
  return {
    phase: DEFAULT_CHANNEL.phase,
    headline: 'Grow subscribers before monetization',
    why: 'YouTube Partner Program needs ~1,000 subscribers and 4,000 public watch hours (or Shorts equivalents). Until then, every pack prioritizes Subscribe — not product checkout.',
    targets: {
      nearTerm: g.nearTerm,
      yppSubs: g.yppSubs,
      yppWatchHours: g.yppWatchHours,
    },
    playbook: [
      'Marketing researches what the public wants + market gaps that can generate the most views',
      'Growth + Media turn those findings into titles that earn a Subscribe in the first 30 seconds',
      'R&D researches and develops better formats, narration, and production systems',
      'Ship series / part-2 hooks so viewers return',
      'End screens + pinned comments = Subscribe / notification bell',
      'Soft product mentions only — hard CTAs wait until YPP',
      'Cadence: keep the 5/week machine, measure views + sub rate not RPM',
    ],
  }
}

function usd(cents: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(
    cents / 100,
  )
}

/** Seed ideas only — editorial board may ignore these. Biased to subscribe growth. */
export const TOPIC_BANK = [
  'Why nobody subscribed after your last 10 uploads (fix this)',
  'The first 30 seconds that earn a Subscribe — broken down',
  'Series that make people binge then hit the bell',
  'One thumbnail change that doubled my return viewers',
  'How to pick a niche people actually follow (not just click)',
  'Faceless channel hooks that stop the scroll in 2026',
  'Posting schedule that builds a habit — not burnout',
  'Comment prompts that turn lurkers into subscribers',
  'End screens that convert (and the ones that waste the slot)',
  'What to say instead of “like and subscribe” so it still works',
  'From 0 to 1,000 subs: the boring checklist that compounds',
  'Shorts → long-form bridges that grow the list',
  'Titles people save — not just click',
  'Kill vanity views — track subscribe rate per upload',
  'Part 1 of a series designed to force Part 2',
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
