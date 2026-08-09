import { addEvent, db } from '../db.js'

export interface WorkerSeed {
  id: string
  name: string
  role: string
  department: string
  focus: string
  /** Optional shirt/outfit color override (defaults to department zone color). */
  outfitColor?: string
}

/** Real operating staff — not decorative. They process paid orders. */
export const WORKER_SEEDS: WorkerSeed[] = [
  { id: 'ceo-01', name: 'Aria Voss', role: 'CEO', department: 'executive', focus: 'Capital allocation & client commitments' },
  { id: 'cfo-01', name: 'Miles Chen', role: 'CFO', department: 'finance', focus: 'Cash, margins, payout readiness' },
  { id: 'cto-01', name: 'Nova Okonkwo', role: 'CTO', department: 'engineering', focus: 'Delivery systems & model routing' },
  { id: 'cho-01', name: 'Reed Alcott', role: 'CHO', department: 'people', focus: 'Staffing fulfillment capacity' },
  {
    id: 'train-01',
    name: 'Mara Ellison',
    role: 'Training Lead',
    department: 'training',
    focus: 'HELIX Academy — drills, promotion ramps, and floor skill-ups after every ship',
    outfitColor: '#c49a6c',
  },
  {
    id: 'train-02',
    name: 'Drill',
    role: 'Trainer',
    department: 'training',
    focus: 'Run hands-on coaching blocks for low-rep and recovering bots',
  },
  { id: 'ciso-01', name: 'Kade Mercer', role: 'CISO', department: 'security', focus: 'Client data handling controls' },
  { id: 'sec-01', name: 'Sentry-7', role: 'Security Analyst', department: 'security', focus: 'PII scrub on outbound packs' },
  {
    id: 'cyber-01',
    name: 'Rex Hale',
    role: 'Cybersecurity Engineer',
    department: 'security',
    focus: 'Threat review, secret scan, and outbound pack hardening',
  },
  {
    id: 'law-01',
    name: 'Morgan Vale, Esq.',
    role: 'General Counsel',
    department: 'legal',
    focus: 'Contract, privacy, and compliance review for client packs',
  },
  { id: 'floor-01', name: 'Juno Hale', role: 'Floor Lead', department: 'production', focus: 'Content & pack throughput' },
  { id: 'prod-01', name: 'Unit Rivet', role: 'Production Worker', department: 'production', focus: 'Draft generation' },
  { id: 'prod-02', name: 'Unit Loom', role: 'Production Worker', department: 'production', focus: 'Formatting & packaging' },
  {
    id: 'mfg-01',
    name: 'Quinn Sato',
    role: 'Manufacturing Engineer',
    department: 'production',
    focus: 'Line design, cycle time, and process routing for every SKU on the floor',
    outfitColor: '#e07028',
  },
  {
    id: 'edit-01',
    name: 'Nina Crowe',
    role: 'Edit Lead',
    department: 'editing',
    focus: 'Cut authority, pacing, captions, and final assembly for @ssportsfreak18',
  },
  {
    id: 'edit-02',
    name: 'Frame',
    role: 'Video Editor',
    department: 'editing',
    focus: 'B-roll assembly, caption burns, and short-form cutdowns',
  },
  {
    id: 'rnd-01',
    name: 'Dr. Lina Park',
    role: 'R&D Lead',
    department: 'rnd',
    focus: 'Audience research — what the public wants for max YouTube views',
  },
  {
    id: 'rnd-02',
    name: 'Hypothesis',
    role: 'Researcher',
    department: 'rnd',
    focus: 'Market research — competitive whitespace and demand vs saturation',
  },
  { id: 'qa-01', name: 'Iris Quinn', role: 'QA Lead', department: 'quality', focus: 'Release gate for client packs' },
  { id: 'qa-02', name: 'Caliper', role: 'Quality Inspector', department: 'quality', focus: 'Defect & claim checks' },
  { id: 'eng-01', name: 'Theo Marquez', role: 'Eng Manager', department: 'engineering', focus: 'Support Autopilot builds' },
  { id: 'eng-02', name: 'Bolt', role: 'Software Engineer', department: 'engineering', focus: 'Playbook & prompt engineering' },
  {
    id: 'eng-03',
    name: 'Ada Finch',
    role: 'Software Engineer',
    department: 'engineering',
    focus: 'Improve HELIX fulfillment code: refactors, reliability, and tech-debt burn-down',
    outfitColor: '#3db8c9',
  },
  { id: 'it-01', name: 'Samir Ortiz', role: 'IT Lead', department: 'it', focus: 'Uptime & delivery storage' },
  {
    id: 'maint-01',
    name: 'Wes Calder',
    role: 'Maintenance Lead',
    department: 'maintenance',
    focus: 'Preventive checks on delivery tooling, sandboxes, and floor stations',
  },
  {
    id: 'maint-02',
    name: 'Spanner',
    role: 'Maintenance Tech',
    department: 'maintenance',
    focus: 'Clear stuck jobs, reset queues, keep edit/production stations ready',
  },
  { id: 'growth-01', name: 'Echo Vale', role: 'Growth Lead', department: 'growth', focus: 'Lead packs & offer conversion' },
  { id: 'growth-02', name: 'Pipeline', role: 'Revenue Analyst', department: 'growth', focus: 'Scoring & ICP fit' },
  {
    id: 'mkt-01',
    name: 'Vera Cole',
    role: 'Marketing Lead',
    department: 'marketing',
    focus: 'Offers, messaging, campaigns, and demand creative for HELIX products',
  },
  {
    id: 'media-01',
    name: 'Jules Hart',
    role: 'Media Agent',
    department: 'media',
    focus: 'Multi-platform media kits: run-of-show, thumbs, VO beats, Shorts/Reels cuts',
    outfitColor: '#2f8f9a',
  },
  {
    id: 'media-02',
    name: 'Clip',
    role: 'Media Producer',
    department: 'media',
    focus: 'B-roll refs, caption burns, and platform-native asset staging',
  },
  {
    id: 'lean-01',
    name: 'Sora Kline',
    role: 'Lean & 5S Lead',
    department: 'lean',
    focus: 'Gemba walks, muda cuts, and standard-work upgrades after every delivery',
  },
  {
    id: 'ship-01',
    name: 'Avery Blane',
    role: 'Shipping Lead',
    department: 'shipping',
    focus: 'Manifest seal, carrier route, and client release for every cleared pack',
    outfitColor: '#5c8fad',
  },
  {
    id: 'ship-02',
    name: 'Parcel',
    role: 'Shipping Clerk',
    department: 'shipping',
    focus: 'Label packs, attach tracking, stage dock handoff to the client',
  },
  {
    id: 'waste-01',
    name: 'Dana Moss',
    role: 'Waste Lead',
    department: 'waste',
    focus: 'Purge muda: scrap drafts, stale sandboxes, and dead prompt branches',
  },
  {
    id: 'waste-02',
    name: 'Bin',
    role: 'Waste Tech',
    department: 'waste',
    focus: 'Haul staging leftovers and recycle usable fragments into backlog',
  },
  {
    id: 'pm-01',
    name: 'Casey Mendez',
    role: 'Project Manager',
    department: 'pmo',
    focus: 'Own each paid job: scope, timeline, blockers, client handoff',
  },
  {
    id: 'pgm-01',
    name: 'Harper Quinn',
    role: 'Program Manager',
    department: 'pmo',
    focus: 'Portfolio cadence across content, YouTube, and syndicate lines',
  },
]

export function ensureWorkersSeeded() {
  const insert = db.prepare(
    `INSERT INTO workers (id, name, role, department, status, current_order_id, focus, jobs_completed, revenue_attributed_cents, base_role, level)
     VALUES (@id, @name, @role, @department, 'idle', NULL, @focus, 0, 0, @role, 0)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       department = excluded.department,
       base_role = COALESCE(workers.base_role, excluded.role),
       -- Keep promoted titles; only reset role when never promoted
       role = CASE
         WHEN COALESCE(workers.level, 0) > 0 THEN workers.role
         ELSE excluded.role
       END,
       focus = CASE
         WHEN workers.status = 'idle' AND workers.current_order_id IS NULL
           AND COALESCE(workers.level, 0) = 0 THEN excluded.focus
         WHEN workers.status = 'idle' AND workers.current_order_id IS NULL
           AND COALESCE(workers.level, 0) > 0 THEN workers.focus
         ELSE workers.focus
       END`,
  )

  const before = db.prepare('SELECT COUNT(*) AS c FROM workers').get() as { c: number }
  const tx = db.transaction(() => {
    for (const w of WORKER_SEEDS) insert.run(w)
  })
  tx()
  const after = db.prepare('SELECT COUNT(*) AS c FROM workers').get() as { c: number }
  if (before.c === 0) {
    addEvent('ops', 'HELIX', `Seeded ${WORKER_SEEDS.length} operating bots for fulfillment.`)
  } else if (after.c > before.c) {
    addEvent('hire', 'CHO', `Staffed ${after.c - before.c} new bot(s) onto the HELIX floor.`)
  }
}

export function listWorkers() {
  return db
    .prepare(
      `SELECT id, name, role, department, status, current_order_id as currentOrderId, focus,
              jobs_completed as jobsCompleted, revenue_attributed_cents as revenueAttributedCents,
              last_action as lastAction, updated_at as updatedAt,
              COALESCE(base_role, role) as baseRole,
              COALESCE(level, 0) as level,
              promoted_at as promotedAt
       FROM workers ORDER BY department, name`,
    )
    .all()
}

export function setWorkerStatus(
  id: string,
  status: string,
  focus: string,
  orderId: string | null = null,
  lastAction?: string,
) {
  db.prepare(
    `UPDATE workers
     SET status = ?,
         focus = ?,
         current_order_id = ?,
         last_action = COALESCE(?, last_action),
         updated_at = ?
     WHERE id = ?`,
  ).run(status, focus, orderId, lastAction ?? focus, new Date().toISOString(), id)
}

export function creditWorker(id: string, amountCents: number, lastAction?: string) {
  db.prepare(
    `UPDATE workers
     SET jobs_completed = jobs_completed + 1,
         revenue_attributed_cents = revenue_attributed_cents + ?,
         status = 'idle',
         current_order_id = NULL,
         focus = 'Standing by for next paid order',
         last_action = COALESCE(?, last_action),
         updated_at = ?
     WHERE id = ?`,
  ).run(amountCents, lastAction ?? null, new Date().toISOString(), id)
}
