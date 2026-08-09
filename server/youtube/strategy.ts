import { addEvent, db } from '../db.js'
import { llmClient, llmModel } from '../llm.js'
import {
  formatFindingsForEditorial,
  runRndResearchCycle,
  topRecommendedTitles,
} from '../rnd/research.js'
import { setWorkerStatus } from '../workers/roster.js'
import { DEFAULT_CHANNEL, TOPIC_BANK } from './channel.js'

export interface EditorialPick {
  title: string
  hook: string
  angle: string
  whyNow: string
  decidedBy: string
}

function recentTitles(limit = 40): string[] {
  const rows = db
    .prepare(
      `SELECT title FROM yt_videos WHERE channel_id = ? ORDER BY episode DESC LIMIT ?`,
    )
    .all(DEFAULT_CHANNEL.id, limit) as { title: string }[]
  return rows.map((r) => r.title)
}

/** Deterministic fallback when no LLM — prefer R&D title ideas, then TOPIC_BANK. */
function heuristicSlate(count: number, recent: string[]): EditorialPick[] {
  const used = new Set(recent.map((t) => t.toLowerCase()))
  const researched = topRecommendedTitles(16)
  const unusedBank = TOPIC_BANK.filter((t) => !used.has(t.toLowerCase()))
  const restBank = TOPIC_BANK.filter((t) => used.has(t.toLowerCase()))
  const pool = [
    ...researched.filter((t) => !used.has(t.toLowerCase())),
    ...unusedBank,
    ...researched,
    ...restBank,
  ]
  const picks: EditorialPick[] = []
  const seen = new Set<string>()
  for (let i = 0; i < count; i++) {
    let title = pool[i % Math.max(pool.length, 1)] || TOPIC_BANK[0]!
    for (let j = 0; j < pool.length; j++) {
      const candidate = pool[(i + j) % pool.length]!
      if (!seen.has(candidate.toLowerCase())) {
        title = candidate
        break
      }
    }
    seen.add(title.toLowerCase())
    const fromRnd = researched.some((t) => t.toLowerCase() === title.toLowerCase())
    picks.push({
      title,
      hook: `Cold open on the cost of ignoring this — then prove the fix in 60 seconds.`,
      angle: fromRnd
        ? 'R&D-backed, subscribe-first, max-views'
        : 'Subscribe-first, faceless, bingeable',
      whyNow: fromRnd
        ? 'R&D audience/market research ranked this for view potential'
        : unusedBank.includes(title)
          ? 'Unused title with strong subscribe-hook potential'
          : 'Best available rotation while editorial LLM offline',
      decidedBy: fromRnd
        ? 'R&D brief → Echo Vale (Growth) · heuristic slate'
        : 'Echo Vale (Growth) · heuristic slate',
    })
  }
  return picks
}

function parseSlateJson(raw: string, count: number): EditorialPick[] | null {
  try {
    const start = raw.indexOf('[')
    const end = raw.lastIndexOf(']')
    if (start < 0 || end < 0) return null
    const parsed = JSON.parse(raw.slice(start, end + 1)) as {
      title?: string
      hook?: string
      angle?: string
      whyNow?: string
    }[]
    if (!Array.isArray(parsed) || !parsed.length) return null
    return parsed.slice(0, count).map((p, i) => ({
      title: (p.title || TOPIC_BANK[i % TOPIC_BANK.length]!).trim(),
      hook: (p.hook || 'Cold open that forces a stay.').trim(),
      angle: (p.angle || 'Faceless operator content').trim(),
      whyNow: (p.whyNow || 'Team editorial pick').trim(),
      decidedBy: 'R&D brief → Echo Vale (Growth) + Jules Hart (Media)',
    }))
  } catch {
    return null
  }
}

/**
 * HELIX editorial desk — R&D researches demand; Growth + Media lock the slate.
 * Phase 1: maximize views + subscribers + watch time.
 */
export async function planEditorialSlate(count = 5): Promise<EditorialPick[]> {
  const n = Math.max(1, Math.min(count, 12))
  const recent = recentTitles(50)

  setWorkerStatus(
    'rnd-01',
    'working',
    `Briefing Growth with audience demand for ${DEFAULT_CHANNEL.handle}`,
    null,
    'R&D → editorial handoff',
  )
  setWorkerStatus(
    'rnd-02',
    'working',
    `Market whitespace brief for next ${n} uploads`,
    null,
    'R&D → editorial handoff',
  )
  setWorkerStatus(
    'growth-01',
    'working',
    `Subscriber board — picking next ${n} max-view uploads for ${DEFAULT_CHANNEL.handle}`,
    null,
    'YouTube subscribe strategy',
  )
  setWorkerStatus(
    'media-01',
    'working',
    `Scoring hooks for views + subscribe conversion on ${DEFAULT_CHANNEL.handle}`,
    null,
    'YouTube subscribe strategy',
  )

  // Ensure R&D has fresh signals before the board decides.
  try {
    await runRndResearchCycle()
  } catch {
    /* board can still run on prior findings / heuristics */
  }

  const researchBrief = formatFindingsForEditorial(8)
  const researchedTitles = topRecommendedTitles(10)
  const client = llmClient()
  let picks = heuristicSlate(n, recent)

  if (client) {
    try {
      const completion = await client.chat.completions.create({
        model: llmModel(),
        temperature: 0.7,
        messages: [
          {
            role: 'system',
            content: `You are HELIX's YouTube editorial board for Erik's channel ${DEFAULT_CHANNEL.handle}.
R&D (Dr. Lina Park + Hypothesis) researched what the public wants and market whitespace for MAX VIEWS.
Growth Lead (Echo Vale) and Media Agent (Jules Hart) decide what to post using that research — Erik does not prescribe the niche.
PHASE: pre-monetization. Optimize ONLY for: views, CTR, subscriber growth, watch time, return visits, series binge loops, and subscribe CTAs.
Do NOT prioritize AdSense, affiliates, or product checkout CTAs yet.
Do NOT force sports content unless R&D shows it wins views right now.
Prefer R&D recommended titles / insights when they score high on viewPotential.
Avoid repeating recent titles.
Return ONLY a JSON array of ${n} objects with keys: title, hook, angle, whyNow.
Each whyNow must cite the R&D signal (audience or market) and how the title earns views + a Subscribe.`,
          },
          {
            role: 'user',
            content: `Channel: ${DEFAULT_CHANNEL.name} (${DEFAULT_CHANNEL.handle})
Phase: ${DEFAULT_CHANNEL.phase} — ${DEFAULT_CHANNEL.subscriberGoals.nowFocus}
YPP targets: ${DEFAULT_CHANNEL.subscriberGoals.yppSubs} subs · ${DEFAULT_CHANNEL.subscriberGoals.yppWatchHours} watch hours
Current positioning: ${DEFAULT_CHANNEL.positioning}

R&D RESEARCH BRIEF (authoritative demand + market signals):
${researchBrief}

R&D recommended title ideas:
${researchedTitles.map((t) => `- ${t}`).join('\n') || '- (none yet)'}

Recent titles (do not repeat):
${recent.slice(0, 20).map((t) => `- ${t}`).join('\n') || '- (none yet)'}

Legacy seed ideas (optional):
${TOPIC_BANK.slice(0, 6).map((t) => `- ${t}`).join('\n')}

Decide the next ${n} videos that maximize views and grow the subscriber list.`,
          },
        ],
      })
      const text = completion.choices[0]?.message?.content?.trim() || ''
      const parsed = parseSlateJson(text, n)
      if (parsed?.length) picks = parsed
    } catch (err) {
      addEvent(
        'ops',
        'Growth Lead',
        `Editorial LLM failed — using R&D/heuristic slate (${err instanceof Error ? err.message : String(err)})`,
      )
    }
  }

  for (const p of picks) {
    addEvent(
      'decision',
      'Growth Lead',
      `Max-views pick for ${DEFAULT_CHANNEL.handle}: "${p.title}" — ${p.whyNow}`,
    )
  }

  setWorkerStatus('rnd-01', 'idle', 'R&D lab ready', null, 'Editorial board briefed')
  setWorkerStatus('rnd-02', 'idle', 'R&D lab ready', null, 'Market brief delivered')
  setWorkerStatus('growth-01', 'idle', 'Packaging offers', null, `Sub slate: ${picks.length} titles`)
  setWorkerStatus('media-01', 'idle', 'Media desk clear — waiting on a brief', null, 'Subscribe slate locked')

  return picks
}
