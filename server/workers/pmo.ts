import { addEvent, db, parseJson, type OrderRow, type WorkLogEntry } from '../db.js'
import { creditWorker, setWorkerStatus } from './roster.js'

export const PROJECT_MANAGER_ID = 'pm-01'
export const PROGRAM_MANAGER_ID = 'pgm-01'

function appendLog(order: OrderRow, entry: Omit<WorkLogEntry, 'ts'>) {
  const log = parseJson<WorkLogEntry[]>(order.work_log, [])
  log.push({ ...entry, ts: new Date().toISOString() })
  db.prepare(`UPDATE orders SET work_log = ? WHERE id = ?`).run(JSON.stringify(log), order.id)
  order.work_log = JSON.stringify(log)
}

function getBot(id: string) {
  return db
    .prepare(`SELECT id, name, role FROM workers WHERE id = ?`)
    .get(id) as { id: string; name: string; role: string } | undefined
}

/** Kick off delivery — PM owns the job; Program Manager aligns the portfolio. */
export function pmoKickoff(order: OrderRow, productName: string) {
  const pm = getBot(PROJECT_MANAGER_ID)
  const pgm = getBot(PROGRAM_MANAGER_ID)

  if (pgm) {
    setWorkerStatus(
      pgm.id,
      'working',
      `Program slot for ${productName} — capacity & cadence check`,
      order.id,
      'Portfolio intake',
    )
    appendLog(order, {
      workerId: pgm.id,
      workerName: pgm.name,
      role: pgm.role,
      action: 'Program intake — confirmed capacity against active lines',
    })
    addEvent('work', pgm.name, `Program intake for ${productName} (${order.id.slice(0, 8)})`, order.id)
  }

  if (pm) {
    setWorkerStatus(
      pm.id,
      'working',
      `Project plan: ${productName} for ${order.customer_name}`,
      order.id,
      'Scope, timeline, and owners locked',
    )
    appendLog(order, {
      workerId: pm.id,
      workerName: pm.name,
      role: pm.role,
      action: 'Project kickoff — scope, owners, and delivery timeline set',
    })
    addEvent(
      'work',
      pm.name,
      `Project kickoff ${order.id.slice(0, 8)} — ${productName} for ${order.customer_name}`,
      order.id,
    )
  }
}

/** Mid-job checkpoint while production is drafting. */
export function pmoCheckpoint(order: OrderRow, productName: string) {
  const pm = getBot(PROJECT_MANAGER_ID)
  if (!pm) return
  setWorkerStatus(
    pm.id,
    'working',
    `Clearing blockers on ${productName} (${order.id.slice(0, 8)})`,
    order.id,
    'Risk & dependency check',
  )
  appendLog(order, {
    workerId: pm.id,
    workerName: pm.name,
    role: pm.role,
    action: 'Mid-job checkpoint — dependencies clear, on track for QA',
  })
}

/** Close the project and refresh program cadence after ship. */
export function pmoCloseout(order: OrderRow, productName: string, shareCents: number) {
  const pm = getBot(PROJECT_MANAGER_ID)
  const pgm = getBot(PROGRAM_MANAGER_ID)

  if (pm) {
    appendLog(order, {
      workerId: pm.id,
      workerName: pm.name,
      role: pm.role,
      action: 'Project closeout — client handoff checklist complete',
    })
    creditWorker(pm.id, Math.max(75, Math.floor(shareCents / 5)), `PM closeout ${productName}`)
    setWorkerStatus(pm.id, 'idle', 'Ready for next paid job', null, `Closed ${productName}`)
    addEvent('work', pm.name, `Closed project ${order.id.slice(0, 8)} (${productName})`, order.id)
  }

  if (pgm) {
    const inFlight = (
      db
        .prepare(
          `SELECT COUNT(*) AS c FROM orders WHERE status IN ('paid','queued','in_progress','qa_review')`,
        )
        .get() as { c: number }
    ).c
    creditWorker(pgm.id, Math.max(50, Math.floor(shareCents / 8)), `Program cadence ${productName}`)
    setWorkerStatus(
      pgm.id,
      'idle',
      `Portfolio healthy — ${inFlight} job(s) still in flight`,
      null,
      `Rebalanced after ${productName}`,
    )
    addEvent(
      'ops',
      pgm.name,
      `Program cadence updated after ${productName} — ${inFlight} active in portfolio`,
      order.id,
    )
  }
}
