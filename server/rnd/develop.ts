import { addEvent, db } from '../db.js'
import { llmClient, llmModel } from '../llm.js'
import { setWorkerStatus } from '../workers/roster.js'
import { DEFAULT_CHANNEL } from '../youtube/channel.js'

export type DevelopmentKind = 'format' | 'pipeline' | 'prototype' | 'tooling'

export interface Development {
  id: string
  kind: DevelopmentKind
  title: string
  problem: string
  approach: string
  outcome: string
  nextStep: string
  impactScore: number
  developerId: string | null
  developerName: string | null
  createdAt: string
}

interface DevRow {
  id: string
  kind: string
  title: string
  problem: string
  approach: string
  outcome: string
  next_step: string
  impact_score: number
  developer_id: string | null
  developer_name: string | null
  created_at: string
}

function mapRow(row: DevRow): Development {
  return {
    id: row.id,
    kind: row.kind as DevelopmentKind,
    title: row.title,
    problem: row.problem,
    approach: row.approach,
    outcome: row.outcome,
    nextStep: row.next_step,
    impactScore: row.impact_score,
    developerId: row.developer_id,
    developerName: row.developer_name,
    createdAt: row.created_at,
  }
}

function ensureTable() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS rnd_developments (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      problem TEXT NOT NULL,
      approach TEXT NOT NULL,
      outcome TEXT NOT NULL,
      next_step TEXT NOT NULL,
      impact_score INTEGER NOT NULL DEFAULT 0,
      developer_id TEXT,
      developer_name TEXT,
      created_at TEXT NOT NULL
    );
  `)
}

ensureTable()

function insertDevelopment(
  input: Omit<Development, 'id' | 'createdAt'> & { id?: string },
): Development {
  ensureTable()
  const id = input.id || crypto.randomUUID()
  const createdAt = new Date().toISOString()
  db.prepare(
    `INSERT INTO rnd_developments (
      id, kind, title, problem, approach, outcome, next_step,
      impact_score, developer_id, developer_name, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.kind,
    input.title,
    input.problem,
    input.approach,
    input.outcome,
    input.nextStep,
    Math.max(0, Math.min(100, Math.round(input.impactScore))),
    input.developerId,
    input.developerName,
    createdAt,
  )
  return mapRow(db.prepare(`SELECT * FROM rnd_developments WHERE id = ?`).get(id) as DevRow)
}

export function listDevelopments(limit = 12): Development[] {
  ensureTable()
  return (
    db
      .prepare(`SELECT * FROM rnd_developments ORDER BY created_at DESC LIMIT ?`)
      .all(Math.min(limit, 40)) as DevRow[]
  ).map(mapRow)
}

function heuristicDevelopments(kind: DevelopmentKind): Omit<
  Development,
  'id' | 'createdAt' | 'developerId' | 'developerName'
>[] {
  if (kind === 'format') {
    return [
      {
        kind: 'format',
        title: 'Pattern-interrupt cold open + payoff card',
        problem: 'First 5s still look like a static slate — viewers bounce before VO lands.',
        approach:
          'Prototype a 3-beat open: motion sting → on-screen claim → narrator payoff in under 5 seconds.',
        outcome: 'Format card filed for Edit + Production to standardize on next kits.',
        nextStep: 'A/B two cold-open templates on the next two ready episodes.',
        impactScore: 84,
      },
    ]
  }
  if (kind === 'pipeline') {
    return [
      {
        kind: 'pipeline',
        title: 'Narration chunk → caption timing sync',
        problem: 'Captions can drift from VO pacing on longer scripts.',
        approach: 'Develop word-rate based caption windows tied to measured TTS duration.',
        outcome: 'Spec ready for render.ts captionChunks refinement.',
        nextStep: 'Ship a tighter caption pack on the next narrated publish.',
        impactScore: 79,
      },
    ]
  }
  if (kind === 'tooling') {
    return [
      {
        kind: 'tooling',
        title: 'B-roll relevance scorer',
        problem: 'Openverse stills sometimes miss the episode angle.',
        approach: 'Score candidate images against title keywords before Ken Burns assembly.',
        outcome: 'Scoring rubric drafted for visuals.ts query ranking.',
        nextStep: 'Implement top-N re-rank before download.',
        impactScore: 76,
      },
    ]
  }
  return [
    {
      kind: 'prototype',
      title: 'AI host lip-sync spike',
      problem: 'Static AI host PiP reads as bolted-on vs a presenter.',
      approach: 'Spike talking-head API integration path (image + VO → talking clip) behind a feature flag.',
      outcome: 'Prototype brief for optional DID/HeyGen-style upload path.',
      nextStep: 'Wire env-gated talking-head render when an API key is present.',
      impactScore: 88,
    },
  ]
}

async function llmDevelopPack(kind: DevelopmentKind) {
  const client = llmClient()
  if (!client) return null
  const recent = listDevelopments(6)
  try {
    const completion = await client.chat.completions.create({
      model: llmModel(),
      temperature: 0.55,
      messages: [
        {
          role: 'system',
          content: `You are HELIX R&D (Dr. Lina Park + Hypothesis). Your job is RESEARCH & DEVELOPMENT — invent, prototype, and improve systems — not audience/market research (Marketing owns that).
Focus on: video formats, production pipelines, tooling, prototypes that make ${DEFAULT_CHANNEL.handle} videos better/faster.
Return ONLY a JSON array of 1-2 objects with keys:
kind ("format"|"pipeline"|"prototype"|"tooling"), title, problem, approach, outcome, nextStep, impactScore (0-100).
Prefer kind=${kind}.`,
        },
        {
          role: 'user',
          content: `Channel: ${DEFAULT_CHANNEL.handle}
Recent R&D work:
${recent.map((d) => `- [${d.kind}] ${d.title}`).join('\n') || '- (none)'}
Develop the next ${kind} improvement.`,
        },
      ],
    })
    const raw = completion.choices[0]?.message?.content?.trim() || ''
    const start = raw.indexOf('[')
    const end = raw.lastIndexOf(']')
    if (start < 0 || end < 0) return null
    const parsed = JSON.parse(raw.slice(start, end + 1)) as {
      kind?: string
      title?: string
      problem?: string
      approach?: string
      outcome?: string
      nextStep?: string
      impactScore?: number
    }[]
    if (!Array.isArray(parsed) || !parsed.length) return null
    return parsed.slice(0, 2).map((p) => ({
      kind: (['format', 'pipeline', 'prototype', 'tooling'].includes(String(p.kind))
        ? p.kind
        : kind) as DevelopmentKind,
      title: (p.title || `${kind} development`).trim(),
      problem: (p.problem || '').trim() || 'Production quality gap.',
      approach: (p.approach || '').trim() || 'Prototype a measurable improvement.',
      outcome: (p.outcome || '').trim() || 'Development brief filed.',
      nextStep: (p.nextStep || '').trim() || 'Hand to Production/Edit for trial.',
      impactScore: Math.max(0, Math.min(100, Math.round(Number(p.impactScore ?? 75)))),
    }))
  } catch {
    return null
  }
}

const KINDS: DevelopmentKind[] = ['format', 'pipeline', 'prototype', 'tooling']

export async function runRndDevelopment(opts?: {
  developerId?: string
  developerName?: string
  kind?: DevelopmentKind
}): Promise<Development[]> {
  const developerId = opts?.developerId || 'rnd-01'
  const developerName = opts?.developerName || 'Dr. Lina Park'
  const kind =
    opts?.kind ||
    KINDS[Math.floor(Date.now() / 60000) % KINDS.length]!

  setWorkerStatus(
    developerId,
    'working',
    `R&D ${kind} — researching & developing for ${DEFAULT_CHANNEL.handle}`,
    null,
    `R&D ${kind}`,
  )
  // Pair researcher when primary is lead
  if (developerId === 'rnd-01') {
    setWorkerStatus('rnd-02', 'working', `Supporting ${kind} development spike`, null, 'R&D pair')
  }

  try {
    const pack = (await llmDevelopPack(kind)) || heuristicDevelopments(kind)
    const saved = pack.map((d) =>
      insertDevelopment({
        ...d,
        developerId,
        developerName,
      }),
    )
    for (const d of saved) {
      addEvent(
        'research',
        developerName,
        `R&D developed: [${d.kind}] ${d.title} (impact ${d.impactScore})`,
      )
    }
    return saved
  } finally {
    setWorkerStatus(developerId, 'idle', 'R&D lab ready', null, `${kind} development filed`)
    if (developerId === 'rnd-01') {
      setWorkerStatus('rnd-02', 'idle', 'R&D lab ready', null, 'Supported development spike')
    }
  }
}

export function getRndDashboard() {
  const developments = listDevelopments(12)
  const byKind = {
    format: developments.filter((d) => d.kind === 'format').length,
    pipeline: developments.filter((d) => d.kind === 'pipeline').length,
    prototype: developments.filter((d) => d.kind === 'prototype').length,
    tooling: developments.filter((d) => d.kind === 'tooling').length,
  }
  const avgImpact = developments.length
    ? Math.round(developments.reduce((s, d) => s + d.impactScore, 0) / developments.length)
    : 0
  return {
    summary: { total: developments.length, avgImpact, byKind },
    developments,
  }
}
