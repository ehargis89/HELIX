import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { addEvent, db } from '../db.js'
import { formatUsd } from '../products.js'
import { setWorkerStatus } from './roster.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const promoDir = path.resolve(__dirname, '../../data/promotions')
fs.mkdirSync(promoDir, { recursive: true })
const logPath = path.join(promoDir, 'offers.json')

export const CHO_ID = 'cho-01'
const MAX_LEVEL = 3

/** Jobs / revenue gates to climb each level (0→1, 1→2, 2→3). */
const LEVEL_GATES = [
  { jobs: 2, revenueCents: 15_000 },
  { jobs: 5, revenueCents: 50_000 },
  { jobs: 10, revenueCents: 120_000 },
] as const

const EXEC_ROLES = new Set([
  'CEO',
  'CFO',
  'CTO',
  'CHO',
  'CISO',
  'General Counsel',
  'Eng Manager',
  'Program Manager',
])

export interface PromotionOffer {
  id: string
  ts: string
  workerId: string
  workerName: string
  department: string
  fromRole: string
  toRole: string
  fromLevel: number
  toLevel: number
  score: number
  jobsCompleted: number
  revenueAttributedCents: number
  bonusCents: number
  reason: string
}

type RankedWorker = {
  id: string
  name: string
  role: string
  baseRole: string
  department: string
  level: number
  jobsCompleted: number
  revenueAttributedCents: number
  score: number
  status: string
}

function loadOffers(): PromotionOffer[] {
  try {
    if (!fs.existsSync(logPath)) return []
    return JSON.parse(fs.readFileSync(logPath, 'utf8')) as PromotionOffer[]
  } catch {
    return []
  }
}

function saveOffers(rows: PromotionOffer[]) {
  fs.writeFileSync(logPath, JSON.stringify(rows.slice(-100), null, 2), 'utf8')
}

export function listRecentPromotions(limit = 12): PromotionOffer[] {
  return loadOffers().slice(-limit).reverse()
}

function titleFor(baseRole: string, level: number): string {
  if (level <= 0) return baseRole
  if (EXEC_ROLES.has(baseRole)) {
    const bands = ['', 'Senior ', 'Principal ', 'Distinguished ']
    return `${bands[level] ?? 'Distinguished '}${baseRole}`.replace(/\s+/g, ' ').trim()
  }
  if (baseRole.toLowerCase().includes('lead')) {
    const bands = ['', 'Senior ', 'Principal ', 'Head ']
    if (level >= 3) return baseRole.replace(/Lead/i, 'Head')
    return `${bands[level] ?? ''}${baseRole}`.replace(/\s+/g, ' ').trim()
  }
  if (baseRole.toLowerCase().includes('manager')) {
    const bands = ['', 'Senior ', 'Director of ', 'VP ']
    if (level >= 3) return `VP ${baseRole.replace(/Manager/i, '').trim()}`.replace(/\s+/g, ' ')
    if (level === 2) return `Director · ${baseRole}`
    return `${bands[level] ?? ''}${baseRole}`.replace(/\s+/g, ' ').trim()
  }
  const bands = ['', 'Senior ', 'Staff ', 'Principal ']
  return `${bands[level] ?? 'Principal '}${baseRole}`.replace(/\s+/g, ' ').trim()
}

function performanceScore(jobs: number, revenueCents: number): number {
  // Jobs matter, but revenue attributed is the commercial signal
  return jobs * 10 + Math.floor(revenueCents / 100)
}

function listRankedWorkers(): RankedWorker[] {
  const rows = db
    .prepare(
      `SELECT id, name, role,
              COALESCE(base_role, role) as baseRole,
              department,
              COALESCE(level, 0) as level,
              jobs_completed as jobsCompleted,
              revenue_attributed_cents as revenueAttributedCents,
              status
       FROM workers`,
    )
    .all() as Omit<RankedWorker, 'score'>[]

  return rows
    .map((w) => ({
      ...w,
      score: performanceScore(w.jobsCompleted, w.revenueAttributedCents),
    }))
    .sort((a, b) => b.score - a.score || b.revenueAttributedCents - a.revenueAttributedCents)
}

function eligibleForPromotion(w: RankedWorker): boolean {
  if (w.level >= MAX_LEVEL) return false
  if (w.id === CHO_ID) return false // CHO offers promotions, doesn't self-promote here
  const gate = LEVEL_GATES[w.level]
  if (!gate) return false
  return w.jobsCompleted >= gate.jobs || w.revenueAttributedCents >= gate.revenueCents
}

/**
 * CHO performance review — offer promotions to the best performers who cleared the next gate.
 * Returns offers that were applied this cycle.
 */
export function offerPerformancePromotions(input?: {
  orderId?: string
  maxOffers?: number
}): PromotionOffer[] {
  const maxOffers = input?.maxOffers ?? 2
  const ranked = listRankedWorkers()
  if (!ranked.length) return []

  // Top quartile (at least top 3) are "best performance" this cycle
  const cutoff = Math.max(3, Math.ceil(ranked.length * 0.25))
  const topIds = new Set(ranked.slice(0, cutoff).map((w) => w.id))
  const candidates = ranked.filter((w) => topIds.has(w.id) && eligibleForPromotion(w))

  const cho = db
    .prepare(`SELECT id, name FROM workers WHERE id = ?`)
    .get(CHO_ID) as { id: string; name: string } | undefined

  if (cho) {
    setWorkerStatus(
      cho.id,
      'hiring',
      'Performance review — promotion offers for top producers',
      input?.orderId ?? null,
      'CHO promotion board',
    )
  }

  const applied: PromotionOffer[] = []
  const prior = loadOffers()

  for (const w of candidates.slice(0, maxOffers)) {
    const fromLevel = w.level
    const toLevel = fromLevel + 1
    const fromRole = w.role
    const toRole = titleFor(w.baseRole || w.role, toLevel)
    const bonusCents = Math.max(
      75_00,
      Math.floor(w.revenueAttributedCents * 0.02) + toLevel * 50_00,
    )
    const reason = `Top performer (score ${w.score}) · ${w.jobsCompleted} jobs · ${formatUsd(w.revenueAttributedCents)} attributed`

    db.prepare(
      `UPDATE workers
       SET level = ?,
           role = ?,
           base_role = COALESCE(base_role, ?),
           promoted_at = ?,
           focus = ?,
           last_action = ?,
           updated_at = ?
       WHERE id = ?`,
    ).run(
      toLevel,
      toRole,
      w.baseRole || w.role,
      new Date().toISOString(),
      `Promoted to ${toRole} — keep shipping`,
      `Promoted to ${toRole}`,
      new Date().toISOString(),
      w.id,
    )

    // Celebration credit without double-counting a job
    db.prepare(
      `UPDATE workers
       SET revenue_attributed_cents = revenue_attributed_cents + ?,
           status = 'idle',
           current_order_id = NULL,
           updated_at = ?
       WHERE id = ?`,
    ).run(bonusCents, new Date().toISOString(), w.id)

    setWorkerStatus(
      w.id,
      'idle',
      `Promoted to ${toRole} — standing by`,
      null,
      `Accepted promotion to ${toRole}`,
    )

    const offer: PromotionOffer = {
      id: `promo-${w.id}-${Date.now().toString(36)}`,
      ts: new Date().toISOString(),
      workerId: w.id,
      workerName: w.name,
      department: w.department,
      fromRole,
      toRole,
      fromLevel,
      toLevel,
      score: w.score,
      jobsCompleted: w.jobsCompleted,
      revenueAttributedCents: w.revenueAttributedCents,
      bonusCents,
      reason,
    }
    applied.push(offer)
    prior.push(offer)

    addEvent(
      'hire',
      cho?.name ?? 'CHO',
      `Promotion offered & accepted: ${w.name} → ${toRole} (${reason})`,
      input?.orderId,
    )
  }

  if (applied.length === 0 && cho) {
    setWorkerStatus(
      cho.id,
      'idle',
      'People Ops — watching performance for next promotion board',
      null,
      'No promotion offers this cycle',
    )
    addEvent(
      'ops',
      cho.name,
      'Promotion board reviewed — no offers this cycle (gates or top-quartile not met)',
      input?.orderId,
    )
  } else if (cho) {
    setWorkerStatus(
      cho.id,
      'idle',
      `People Ops — ${applied.length} promotion(s) issued`,
      null,
      `Promoted ${applied.map((a) => a.workerName).join(', ')}`,
    )
  }

  saveOffers(prior)
  return applied
}

export function getPromotionBoard(limit = 8) {
  const ranked = listRankedWorkers()
  const cutoff = Math.max(3, Math.ceil(ranked.length * 0.25))
  return {
    topPerformers: ranked.slice(0, cutoff).map((w) => ({
      id: w.id,
      name: w.name,
      role: w.role,
      department: w.department,
      level: w.level,
      jobsCompleted: w.jobsCompleted,
      revenueAttributedCents: w.revenueAttributedCents,
      revenueDisplay: formatUsd(w.revenueAttributedCents),
      score: w.score,
      eligible: eligibleForPromotion(w),
      nextTitle: w.level < MAX_LEVEL ? titleFor(w.baseRole || w.role, w.level + 1) : null,
    })),
    recent: listRecentPromotions(limit),
  }
}

/** Exported for tests / title preview */
export function previewTitle(baseRole: string, level: number) {
  return titleFor(baseRole, level)
}
