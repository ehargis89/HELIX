import { addEvent, db } from '../db.js'
import { llmClient, llmModel } from '../llm.js'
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

/** Deterministic fallback when no LLM — Growth rotates unused bank titles. */
function heuristicSlate(count: number, recent: string[]): EditorialPick[] {
  const used = new Set(recent.map((t) => t.toLowerCase()))
  const unused = TOPIC_BANK.filter((t) => !used.has(t.toLowerCase()))
  const rest = TOPIC_BANK.filter((t) => used.has(t.toLowerCase()))
  const pool = [...unused, ...rest]
  const picks: EditorialPick[] = []
  const seen = new Set<string>()
  for (let i = 0; i < count; i++) {
    let title = pool[i % pool.length]!
    // Prefer uniqueness within this slate
    for (let j = 0; j < pool.length; j++) {
      const candidate = pool[(i + j) % pool.length]!
      if (!seen.has(candidate.toLowerCase())) {
        title = candidate
        break
      }
    }
    seen.add(title.toLowerCase())
    picks.push({
      title,
      hook: `Cold open on the cost of ignoring this — then prove the fix in 60 seconds.`,
      angle: 'Subscribe-first, faceless, bingeable',
      whyNow: unused.includes(title)
        ? 'Unused title with strong subscribe-hook potential'
        : 'Best available rotation while editorial LLM offline',
      decidedBy: 'Echo Vale (Growth) · heuristic slate',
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
      decidedBy: 'Echo Vale (Growth) + Jules Hart (Media)',
    }))
  } catch {
    return null
  }
}

/**
 * HELIX editorial desk — Growth + Media decide what @ssportsfreak18 should post next.
 * Phase 1: maximize subscribers + watch time (channel not YPP-eligible yet).
 */
export async function planEditorialSlate(count = 5): Promise<EditorialPick[]> {
  const n = Math.max(1, Math.min(count, 12))
  const recent = recentTitles(50)

  setWorkerStatus(
    'growth-01',
    'working',
    `Subscriber board — picking next ${n} growth uploads for ${DEFAULT_CHANNEL.handle}`,
    null,
    'YouTube subscribe strategy',
  )
  setWorkerStatus(
    'media-01',
    'working',
    `Scoring hooks for subscribe conversion on ${DEFAULT_CHANNEL.handle}`,
    null,
    'YouTube subscribe strategy',
  )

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
Growth Lead (Echo Vale) and Media Agent (Jules Hart) decide what to post — Erik does not prescribe the niche.
PHASE: pre-monetization. Optimize ONLY for: subscriber growth, watch time, return visits, series binge loops, and subscribe CTAs.
Do NOT prioritize AdSense, affiliates, or product checkout CTAs yet.
Do NOT force sports content unless it clearly wins subscribers right now.
Avoid repeating recent titles.
Return ONLY a JSON array of ${n} objects with keys: title, hook, angle, whyNow.
Each whyNow must explain how this title earns a Subscribe.`,
          },
          {
            role: 'user',
            content: `Channel: ${DEFAULT_CHANNEL.name} (${DEFAULT_CHANNEL.handle})
Phase: ${DEFAULT_CHANNEL.phase} — ${DEFAULT_CHANNEL.subscriberGoals.nowFocus}
YPP targets: ${DEFAULT_CHANNEL.subscriberGoals.yppSubs} subs · ${DEFAULT_CHANNEL.subscriberGoals.yppWatchHours} watch hours
Current positioning: ${DEFAULT_CHANNEL.positioning}
Recent titles (do not repeat):
${recent.slice(0, 20).map((t) => `- ${t}`).join('\n') || '- (none yet)'}

Seed ideas (optional inspiration, not a mandate):
${TOPIC_BANK.slice(0, 8).map((t) => `- ${t}`).join('\n')}

Decide the next ${n} videos that grow the subscriber list.`,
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
        `Editorial LLM failed — using heuristic slate (${err instanceof Error ? err.message : String(err)})`,
      )
    }
  }

  for (const p of picks) {
    addEvent(
      'decision',
      'Growth Lead',
      `Subscribe-growth pick for ${DEFAULT_CHANNEL.handle}: "${p.title}" — ${p.whyNow}`,
    )
  }

  setWorkerStatus('growth-01', 'idle', 'Packaging offers', null, `Sub slate: ${picks.length} titles`)
  setWorkerStatus('media-01', 'idle', 'Media desk clear — waiting on a brief', null, 'Subscribe slate locked')

  return picks
}
