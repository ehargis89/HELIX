import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { addEvent, db } from '../db.js'
import { creditWorker, setWorkerStatus } from './roster.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const leanDir = path.resolve(__dirname, '../../data/lean')
fs.mkdirSync(leanDir, { recursive: true })
const improvementsPath = path.join(leanDir, 'improvements.json')
const lineStatePath = path.join(leanDir, 'line-state.json')

export const LEAN_BOT_ID = 'lean-01'

const MIN_STAGE_FACTOR = 0.48
const MIN_QA_FACTOR = 0.45

const FIVE_S = [
  'Sort — strip unused prompts, duplicate CTAs, and dead template branches',
  'Set in order — standardize pack folder + section order for faster handoff',
  'Shine — scrub noisy filler so QA sees defects faster',
  'Standardize — lock the winning outline into the product playbook',
  'Sustain — schedule the next audit after N deliveries',
] as const

const MUDA_CUTS = [
  {
    id: 'waiting',
    label: 'Cut waiting: parallelize research + draft for the next similar brief',
    stageDelta: 0.09,
    qaDelta: 0.02,
  },
  {
    id: 'overprocessing',
    label: 'Cut overprocessing: shorten preamble boilerplate buyers never use',
    stageDelta: 0.07,
    qaDelta: 0.03,
  },
  {
    id: 'defects',
    label: 'Cut defects: add a pre-QA claim checklist from the last fail pattern',
    stageDelta: 0.03,
    qaDelta: 0.12,
  },
  {
    id: 'motion',
    label: 'Cut motion: one-click syndicate kit from the delivered markdown',
    stageDelta: 0.08,
    qaDelta: 0.02,
  },
  {
    id: 'inventory',
    label: 'Cut inventory: archive unused offer variants cluttering production',
    stageDelta: 0.05,
    qaDelta: 0.04,
  },
] as const

export interface LeanImprovement {
  id: string
  ts: string
  orderId: string
  productId: string
  fiveS: string
  mudaCut: string
  mudaId: string
  targetDept: string
  stageMsFactor: number
  qaMsFactor: number
  speedGainPct: number
  note: string
}

export interface LeanLineState {
  stageMsFactor: number
  qaMsFactor: number
  level: number
  lastFiveS: string | null
  lastMudaCut: string | null
  lastTargetDept: string | null
  lastSpeedGainPct: number
  updatedAt: string | null
}

function defaultLineState(): LeanLineState {
  return {
    stageMsFactor: 1,
    qaMsFactor: 1,
    level: 0,
    lastFiveS: null,
    lastMudaCut: null,
    lastTargetDept: null,
    lastSpeedGainPct: 0,
    updatedAt: null,
  }
}

export function loadLeanLineState(): LeanLineState {
  try {
    if (!fs.existsSync(lineStatePath)) return defaultLineState()
    return { ...defaultLineState(), ...(JSON.parse(fs.readFileSync(lineStatePath, 'utf8')) as LeanLineState) }
  } catch {
    return defaultLineState()
  }
}

function saveLeanLineState(state: LeanLineState) {
  fs.writeFileSync(lineStatePath, JSON.stringify(state, null, 2), 'utf8')
}

function loadImprovements(): LeanImprovement[] {
  try {
    if (!fs.existsSync(improvementsPath)) return []
    return JSON.parse(fs.readFileSync(improvementsPath, 'utf8')) as LeanImprovement[]
  } catch {
    return []
  }
}

function saveImprovements(rows: LeanImprovement[]) {
  fs.writeFileSync(improvementsPath, JSON.stringify(rows.slice(-80), null, 2), 'utf8')
}

function pick<T>(items: readonly T[], salt: string): T {
  let h = 0
  for (let i = 0; i < salt.length; i++) h = (h * 31 + salt.charCodeAt(i)) >>> 0
  return items[h % items.length]!
}

function getLeanBot() {
  return db
    .prepare(`SELECT id, name, role FROM workers WHERE id = ?`)
    .get(LEAN_BOT_ID) as { id: string; name: string; role: string } | undefined
}

/** Resolve current stage wait from Lean line speed (lower = faster workflow). */
export function getEffectiveStageMs(baseMs = Number(process.env.FULFILL_STAGE_MS || 1200)): number {
  const state = loadLeanLineState()
  return Math.max(320, Math.floor(baseMs * state.stageMsFactor))
}

/** QA gate wait — Lean defect cuts shrink this hardest. */
export function getEffectiveQaMs(baseMs = Number(process.env.FULFILL_STAGE_MS || 1200)): number {
  const state = loadLeanLineState()
  return Math.max(280, Math.floor(baseMs * state.qaMsFactor))
}

export function getLeanSpeedGainPct(): number {
  const state = loadLeanLineState()
  const blended = (state.stageMsFactor + state.qaMsFactor) / 2
  return Math.round((1 - blended) * 100)
}

function primaryBottleneckDept(): string {
  const rows = db
    .prepare(
      `SELECT status, COUNT(*) as c FROM orders
       WHERE status IN ('paid', 'queued', 'in_progress', 'qa_review')
       GROUP BY status`,
    )
    .all() as { status: string; c: number }[]

  let best: { dept: string; c: number } = { dept: 'production', c: 0 }
  for (const r of rows) {
    const dept =
      r.status === 'paid'
        ? 'finance'
        : r.status === 'queued'
          ? 'pmo'
          : r.status === 'qa_review'
            ? 'quality'
            : 'production'
    if (r.c > best.c) best = { dept, c: r.c }
  }

  // Prefer a busy department if queue is empty
  if (best.c === 0) {
    const busy = db
      .prepare(
        `SELECT department, COUNT(*) as c FROM workers
         WHERE status != 'idle'
         GROUP BY department
         ORDER BY c DESC LIMIT 1`,
      )
      .get() as { department: string; c: number } | undefined
    if (busy?.department) return busy.department
  }
  return best.dept
}

function applyMudaToLine(
  state: LeanLineState,
  muda: (typeof MUDA_CUTS)[number],
  targetDept: string,
): { state: LeanLineState; speedGainPct: number } {
  // Bottleneck-aware: waiting/motion hit the jammed stage harder
  const focusBoost =
    (muda.id === 'waiting' || muda.id === 'motion') &&
    ['production', 'pmo', 'quality', 'editing'].includes(targetDept)
      ? 1.25
      : muda.id === 'defects' && targetDept === 'quality'
        ? 1.35
        : 1

  const nextStage = Math.max(
    MIN_STAGE_FACTOR,
    state.stageMsFactor * (1 - muda.stageDelta * focusBoost),
  )
  const nextQa = Math.max(MIN_QA_FACTOR, state.qaMsFactor * (1 - muda.qaDelta * focusBoost))
  const before = (state.stageMsFactor + state.qaMsFactor) / 2
  const after = (nextStage + nextQa) / 2
  const speedGainPct = Math.round((before - after) * 1000) / 10

  return {
    state: {
      ...state,
      stageMsFactor: Math.round(nextStage * 1000) / 1000,
      qaMsFactor: Math.round(nextQa * 1000) / 1000,
      level: state.level + 1,
      lastFiveS: null,
      lastMudaCut: muda.label,
      lastTargetDept: targetDept,
      lastSpeedGainPct: speedGainPct,
      updatedAt: new Date().toISOString(),
    },
    speedGainPct,
  }
}

function pushStandardWork(targetDept: string, fiveS: string, mudaLabel: string) {
  const mfg = db
    .prepare(`SELECT id FROM workers WHERE id = 'mfg-01' AND status = 'idle' LIMIT 1`)
    .get() as { id: string } | undefined
  if (mfg) {
    setWorkerStatus(mfg.id, 'idle', mudaLabel, null, 'Adopted Lean line note into process route')
  }

  const eng = db
    .prepare(
      `SELECT id FROM workers WHERE department = 'engineering' AND status = 'idle' LIMIT 1`,
    )
    .get() as { id: string } | undefined
  if (eng) {
    setWorkerStatus(eng.id, 'idle', `Playbook: ${fiveS}`, null, 'Standard work update from Lean cell')
  }

  const target = db
    .prepare(
      `SELECT id FROM workers WHERE department = ? AND status = 'idle' ORDER BY jobs_completed ASC LIMIT 1`,
    )
    .get(targetDept) as { id: string } | undefined
  if (target) {
    setWorkerStatus(
      target.id,
      'idle',
      `Standard work: ${fiveS.split('—')[0]!.trim()}`,
      null,
      `Lean optimized ${targetDept} workflow`,
    )
  }

  if (targetDept === 'maintenance' || mudaLabel.toLowerCase().includes('motion')) {
    const maint = db
      .prepare(`SELECT id FROM workers WHERE id = 'maint-01' AND status = 'idle' LIMIT 1`)
      .get() as { id: string } | undefined
    if (maint) {
      setWorkerStatus(maint.id, 'idle', 'PM loop: hold standard station setup', null, 'Lean PM loop')
    }
  }
}

/**
 * Live kaizen during a job — targets the current bottleneck and speeds the line
 * for the remaining stages (and future orders).
 */
export async function leanOptimizeWorkflow(input: {
  orderId: string
  productId: string
  productName: string
  shareCents?: number
  phase: 'kickoff' | 'midline' | 'closeout'
}): Promise<LeanLineState> {
  const bot = getLeanBot()
  const state = loadLeanLineState()
  if (!bot) return state

  const targetDept = primaryBottleneckDept()
  const fiveS = pick(FIVE_S, `${input.orderId}:${input.phase}`)
  const muda = pick(MUDA_CUTS, `${input.orderId}:${input.productId}:${targetDept}`)
  const beforeGain = getLeanSpeedGainPct()

  setWorkerStatus(
    bot.id,
    'working',
    `Optimizing ${targetDept} workflow (${input.phase}) for ${input.productName}`,
    input.orderId,
    `Kaizen → ${targetDept}: ${muda.id}`,
  )

  await new Promise((r) =>
    setTimeout(r, Math.floor(getEffectiveStageMs() / (input.phase === 'midline' ? 3 : 2))),
  )

  const applied = applyMudaToLine(state, muda, targetDept)
  applied.state.lastFiveS = fiveS
  saveLeanLineState(applied.state)

  const row: LeanImprovement = {
    id: `lean-${input.phase}-${input.orderId.slice(0, 8)}-${Date.now().toString(36)}`,
    ts: new Date().toISOString(),
    orderId: input.orderId,
    productId: input.productId,
    fiveS,
    mudaCut: muda.label,
    mudaId: muda.id,
    targetDept,
    stageMsFactor: applied.state.stageMsFactor,
    qaMsFactor: applied.state.qaMsFactor,
    speedGainPct: applied.speedGainPct,
    note: `${input.phase}: ${fiveS.split('—')[0]!.trim()} · ${muda.id} @ ${targetDept}`,
  }
  const all = loadImprovements()
  all.push(row)
  saveImprovements(all)

  pushStandardWork(targetDept, fiveS, muda.label)

  if (input.shareCents && input.phase === 'closeout') {
    creditWorker(
      bot.id,
      Math.max(50, Math.floor(input.shareCents / 4)),
      'Lean/5S workflow optimization',
    )
  } else if (input.phase !== 'closeout') {
    creditWorker(bot.id, 25, `Lean ${input.phase} kaizen`)
  }

  const totalGain = getLeanSpeedGainPct()
  setWorkerStatus(
    bot.id,
    'idle',
    `Line +${totalGain}% faster · next Gemba on ${targetDept}`,
    null,
    `${fiveS} · ${muda.label}`,
  )

  addEvent(
    'ops',
    bot.name,
    `Lean optimized ${targetDept}: ${muda.label.split(':')[0]} · line now ${totalGain}% faster (was ${beforeGain}%) — ${input.productName}`,
    input.orderId,
  )

  return applied.state
}

/** Post-delivery Lean / 5S pass — locks gains into standard work. */
export async function runLeanFiveSPass(input: {
  orderId: string
  productId: string
  productName: string
  shareCents: number
}): Promise<void> {
  await leanOptimizeWorkflow({
    ...input,
    phase: 'closeout',
  })
}

export function listRecentLeanImprovements(limit = 12): LeanImprovement[] {
  return loadImprovements().slice(-limit).reverse()
}

export function getLeanSnapshot() {
  const state = loadLeanLineState()
  return {
    ...state,
    speedGainPct: getLeanSpeedGainPct(),
    stageMs: getEffectiveStageMs(),
    qaMs: getEffectiveQaMs(),
    recent: listRecentLeanImprovements(6),
  }
}
