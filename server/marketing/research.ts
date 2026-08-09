import { addEvent, db, parseJson } from '../db.js'
import { llmClient, llmModel } from '../llm.js'
import { setWorkerStatus } from '../workers/roster.js'
import { DEFAULT_CHANNEL, TOPIC_BANK } from '../youtube/channel.js'

export type ResearchKind = 'audience' | 'market' | 'topic'

export interface ResearchFinding {
  id: string
  channelId: string
  kind: ResearchKind
  title: string
  summary: string
  insight: string
  recommendedTitles: string[]
  demandScore: number
  competitionScore: number
  viewPotential: number
  sources: string[]
  researcherId: string | null
  researcherName: string | null
  createdAt: string
}

interface FindingRow {
  id: string
  channel_id: string
  kind: string
  title: string
  summary: string
  insight: string
  recommended_titles: string
  demand_score: number
  competition_score: number
  view_potential: number
  sources: string
  researcher_id: string | null
  researcher_name: string | null
  created_at: string
}

function mapRow(row: FindingRow): ResearchFinding {
  return {
    id: row.id,
    channelId: row.channel_id,
    kind: row.kind as ResearchKind,
    title: row.title,
    summary: row.summary,
    insight: row.insight,
    recommendedTitles: parseJson<string[]>(row.recommended_titles, []),
    demandScore: row.demand_score,
    competitionScore: row.competition_score,
    viewPotential: row.view_potential,
    sources: parseJson<string[]>(row.sources, []),
    researcherId: row.researcher_id,
    researcherName: row.researcher_name,
    createdAt: row.created_at,
  }
}

function clampScore(n: number) {
  return Math.max(0, Math.min(100, Math.round(n)))
}

function insertFinding(input: Omit<ResearchFinding, 'id' | 'createdAt'> & { id?: string }) {
  const id = input.id || crypto.randomUUID()
  const createdAt = new Date().toISOString()
  db.prepare(
    `INSERT INTO research_findings (
      id, channel_id, kind, title, summary, insight, recommended_titles,
      demand_score, competition_score, view_potential, sources,
      researcher_id, researcher_name, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.channelId,
    input.kind,
    input.title,
    input.summary,
    input.insight,
    JSON.stringify(input.recommendedTitles),
    clampScore(input.demandScore),
    clampScore(input.competitionScore),
    clampScore(input.viewPotential),
    JSON.stringify(input.sources),
    input.researcherId,
    input.researcherName,
    createdAt,
  )
  return mapRow(
    db.prepare(`SELECT * FROM research_findings WHERE id = ?`).get(id) as FindingRow,
  )
}

export function listResearchFindings(opts?: {
  channelId?: string
  kind?: ResearchKind
  limit?: number
}): ResearchFinding[] {
  const channelId = opts?.channelId ?? DEFAULT_CHANNEL.id
  const limit = Math.min(opts?.limit ?? 20, 50)
  if (opts?.kind) {
    return (
      db
        .prepare(
          `SELECT * FROM research_findings WHERE channel_id = ? AND kind = ?
           ORDER BY created_at DESC LIMIT ?`,
        )
        .all(channelId, opts.kind, limit) as FindingRow[]
    ).map(mapRow)
  }
  return (
    db
      .prepare(
        `SELECT * FROM research_findings WHERE channel_id = ?
         ORDER BY created_at DESC LIMIT ?`,
      )
      .all(channelId, limit) as FindingRow[]
  ).map(mapRow)
}

export function formatFindingsForEditorial(limit = 8): string {
  const findings = listResearchFindings({ limit })
  if (!findings.length) {
    return 'No R&D findings yet — use TOPIC_BANK seeds and maximize subscribe + views.'
  }
  return findings
    .map(
      (f, i) =>
        `${i + 1}. [${f.kind}] ${f.title} (viewPotential=${f.viewPotential}, demand=${f.demandScore}, competition=${f.competitionScore})
   Insight: ${f.insight}
   Title ideas: ${f.recommendedTitles.slice(0, 3).join(' | ') || '(none)'}`,
    )
    .join('\n')
}

export function topRecommendedTitles(limit = 12): string[] {
  const findings = listResearchFindings({ limit: 15 })
  const titles: string[] = []
  const seen = new Set<string>()
  for (const f of findings.sort((a, b) => b.viewPotential - a.viewPotential)) {
    for (const t of f.recommendedTitles) {
      const key = t.toLowerCase()
      if (!t.trim() || seen.has(key)) continue
      seen.add(key)
      titles.push(t.trim())
      if (titles.length >= limit) return titles
    }
  }
  return titles
}

/** Heuristic audience brief when LLM is offline. */
function heuristicAudienceFindings(): Omit<ResearchFinding, 'id' | 'createdAt' | 'channelId' | 'researcherId' | 'researcherName'>[] {
  return [
    {
      kind: 'audience',
      title: 'Curiosity-gap explainers outperform niche flex content early',
      summary:
        'New channels win more views when titles promise a concrete payoff in under 60 seconds and a clear Part 2 reason to Subscribe.',
      insight:
        'Public wants fast “I didn’t know that” moments + a series loop. Soften sports-only framing unless the hook is universal.',
      recommendedTitles: [
        'The Mistake That Quietly Kills New YouTube Channels',
        'I Tracked What Makes People Hit Subscribe in the First 30 Seconds',
        'Stop Posting This If You Want Views Under 1k Subs',
      ],
      demandScore: 86,
      competitionScore: 54,
      viewPotential: 88,
      sources: ['heuristic:retention patterns', 'heuristic:subscribe conversion'],
    },
    {
      kind: 'audience',
      title: 'List / ranking formats drive binge + comments',
      summary:
        'Numbered breakdowns and “vs” frames earn higher click and comment rates for unknown channels.',
      insight:
        'Audience searches for ranked answers they can skim. End with a vote prompt to feed the algorithm.',
      recommendedTitles: [
        '7 Things Viewers Ignore Before They Subscribe',
        'Ranked: Hooks That Get Replayed vs Skipped',
        'Which CTA Wins — Subscribe Now or Part 2 Tease?',
      ],
      demandScore: 81,
      competitionScore: 61,
      viewPotential: 82,
      sources: ['heuristic:format CTR'],
    },
  ]
}

function heuristicMarketFindings(): Omit<ResearchFinding, 'id' | 'createdAt' | 'channelId' | 'researcherId' | 'researcherName'>[] {
  return [
    {
      kind: 'market',
      title: 'Pre-YPP market: attention > monetization offers',
      summary:
        'Competitive set for small channels is saturated with product pitches. Pure value + Subscribe asks face less fatigue.',
      insight:
        'Market gap: faceless how-to / myth-bust content with strong thumbnail text and no hard sell until ~1k subs.',
      recommendedTitles: [
        TOPIC_BANK[0] || 'What Actually Moves the Algorithm Right Now',
        'The Underrated Niche Nobody Is Covering Cleanly',
        'Why Mid-Size Creators Are Quietly Switching Formats',
      ],
      demandScore: 78,
      competitionScore: 48,
      viewPotential: 84,
      sources: ['heuristic:market whitespace', 'channel phase:subscribers'],
    },
    {
      kind: 'market',
      title: 'Search + suggested traffic pairing',
      summary:
        'Titles that answer a search query AND tease a sequel perform better in both Search and Suggested.',
      insight:
        'Pair evergeen search intent with a series cliffhanger. Avoid one-off news without a follow-up path.',
      recommendedTitles: [
        'How to Get Your First 100 Subscribers Without Going Viral',
        'The Suggested-Feed Trick Big Channels Abuse',
        'Search Intent vs Scroll Intent — Which Should You Make Next?',
      ],
      demandScore: 83,
      competitionScore: 57,
      viewPotential: 85,
      sources: ['heuristic:traffic sources'],
    },
  ]
}

async function llmResearchPack(kind: ResearchKind): Promise<
  | Omit<ResearchFinding, 'id' | 'createdAt' | 'channelId' | 'researcherId' | 'researcherName'>[]
  | null
> {
  const client = llmClient()
  if (!client) return null

  const recent = listResearchFindings({ kind, limit: 6 })
  const recentTitles = (
    db
      .prepare(`SELECT title FROM yt_videos WHERE channel_id = ? ORDER BY episode DESC LIMIT 15`)
      .all(DEFAULT_CHANNEL.id) as { title: string }[]
  ).map((r) => r.title)

  const system =
    kind === 'audience'
      ? `You are Vera Cole, Marketing Lead at HELIX. Research what the PUBLIC wants to watch on YouTube right now to maximize VIEWS + SUBSCRIBES for Erik's channel ${DEFAULT_CHANNEL.handle}.
Phase: pre-monetization. Optimize for watch time, CTR, subscribe conversion, return visits.
Do not force sports. Be specific and opinionated.
Return ONLY a JSON array of 2 objects with keys:
title, summary, insight, recommendedTitles (array of 3 strings), demandScore (0-100), competitionScore (0-100), viewPotential (0-100), sources (array of short strings).`
      : `You are Vera Cole, Marketing Lead at HELIX. Run MARKET RESEARCH for YouTube content opportunities for ${DEFAULT_CHANNEL.handle}.
Cover competitive whitespace, format trends, demand vs saturation, and where a small faceless channel can steal views.
Phase: pre-monetization / subscriber growth.
Return ONLY a JSON array of 2 objects with keys:
title, summary, insight, recommendedTitles (array of 3 strings), demandScore (0-100), competitionScore (0-100), viewPotential (0-100), sources (array of short strings).`

  const user = `Channel: ${DEFAULT_CHANNEL.name} (${DEFAULT_CHANNEL.handle})
Positioning: ${DEFAULT_CHANNEL.positioning}
Recent uploads:
${recentTitles.map((t) => `- ${t}`).join('\n') || '- (none)'}
Prior ${kind} findings:
${recent.map((f) => `- ${f.title}`).join('\n') || '- (none)'}
Seed bank:
${TOPIC_BANK.slice(0, 6).map((t) => `- ${t}`).join('\n')}

Produce fresh ${kind} research that Growth + Media can use to pick the next slate for MAX VIEWS.`

  try {
    const completion = await client.chat.completions.create({
      model: llmModel(),
      temperature: 0.6,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    })
    const raw = completion.choices[0]?.message?.content?.trim() || ''
    const start = raw.indexOf('[')
    const end = raw.lastIndexOf(']')
    if (start < 0 || end < 0) return null
    const parsed = JSON.parse(raw.slice(start, end + 1)) as {
      title?: string
      summary?: string
      insight?: string
      recommendedTitles?: string[]
      demandScore?: number
      competitionScore?: number
      viewPotential?: number
      sources?: string[]
    }[]
    if (!Array.isArray(parsed) || !parsed.length) return null
    return parsed.slice(0, 3).map((p) => ({
      kind,
      title: (p.title || `${kind} finding`).trim(),
      summary: (p.summary || '').trim() || 'Marketing signal captured.',
      insight: (p.insight || '').trim() || 'Prioritize formats with higher view velocity.',
      recommendedTitles: (p.recommendedTitles || []).map((t) => String(t).trim()).filter(Boolean).slice(0, 5),
      demandScore: clampScore(Number(p.demandScore ?? 70)),
      competitionScore: clampScore(Number(p.competitionScore ?? 50)),
      viewPotential: clampScore(Number(p.viewPotential ?? 75)),
      sources: (p.sources || [`llm:${kind}`]).map(String).slice(0, 6),
    }))
  } catch {
    return null
  }
}

export async function runAudienceResearch(opts?: {
  researcherId?: string
  researcherName?: string
}): Promise<ResearchFinding[]> {
  const researcherId = opts?.researcherId || 'mkt-01'
  const researcherName = opts?.researcherName || 'Vera Cole'
  setWorkerStatus(
    researcherId,
    'working',
    `Audience research — what the public wants for max views (${DEFAULT_CHANNEL.handle})`,
    null,
    'Audience demand research',
  )

  try {
    const pack = (await llmResearchPack('audience')) || heuristicAudienceFindings()
    const saved = pack.map((f) =>
      insertFinding({
        ...f,
        channelId: DEFAULT_CHANNEL.id,
        researcherId,
        researcherName,
      }),
    )
    for (const f of saved) {
      addEvent(
        'research',
        researcherName,
        `Audience research: ${f.title} (viewPotential ${f.viewPotential})`,
      )
    }
    return saved
  } finally {
    setWorkerStatus(researcherId, 'idle', 'Campaign studio ready', null, 'Audience research filed')
  }
}

export async function runMarketResearch(opts?: {
  researcherId?: string
  researcherName?: string
}): Promise<ResearchFinding[]> {
  const researcherId = opts?.researcherId || 'mkt-01'
  const researcherName = opts?.researcherName || 'Vera Cole'
  setWorkerStatus(
    researcherId,
    'working',
    `Market research — competitive whitespace for ${DEFAULT_CHANNEL.handle}`,
    null,
    'Market research',
  )

  try {
    const pack = (await llmResearchPack('market')) || heuristicMarketFindings()
    const saved = pack.map((f) =>
      insertFinding({
        ...f,
        channelId: DEFAULT_CHANNEL.id,
        researcherId,
        researcherName,
      }),
    )
    for (const f of saved) {
      addEvent(
        'research',
        researcherName,
        `Market research: ${f.title} (demand ${f.demandScore} / competition ${f.competitionScore})`,
      )
    }
    return saved
  } finally {
    setWorkerStatus(researcherId, 'idle', 'Campaign studio ready', null, 'Market research filed')
  }
}

/** Run the quieter of audience/market research when Marketing briefs are stale. */
export async function runMarketingResearchCycle(): Promise<{
  audience: number
  market: number
}> {
  const latestAudience = listResearchFindings({ kind: 'audience', limit: 1 })[0]
  const latestMarket = listResearchFindings({ kind: 'market', limit: 1 })[0]
  const staleMs = 45 * 60 * 1000
  const now = Date.now()
  const audienceStale =
    !latestAudience || now - Date.parse(latestAudience.createdAt) > staleMs
  const marketStale = !latestMarket || now - Date.parse(latestMarket.createdAt) > staleMs

  let audience = 0
  let market = 0
  if (audienceStale && marketStale) {
    // Alternate by minute so idle pump doesn't always do both
    if (Math.floor(now / 60000) % 2 === 0) {
      audience = (await runAudienceResearch()).length
    } else {
      market = (await runMarketResearch()).length
    }
  } else if (audienceStale) {
    audience = (await runAudienceResearch()).length
  } else if (marketStale) {
    market = (await runMarketResearch()).length
  }
  return { audience, market }
}

/** @deprecated use runMarketingResearchCycle */
export const runRndResearchCycle = runMarketingResearchCycle

export function getResearchDashboard() {
  const findings = listResearchFindings({ limit: 12 })
  const audience = findings.filter((f) => f.kind === 'audience')
  const market = findings.filter((f) => f.kind === 'market')
  const avgViewPotential = findings.length
    ? Math.round(findings.reduce((s, f) => s + f.viewPotential, 0) / findings.length)
    : 0
  return {
    summary: {
      total: findings.length,
      audience: audience.length,
      market: market.length,
      avgViewPotential,
      topTitles: topRecommendedTitles(8),
    },
    findings,
  }
}
