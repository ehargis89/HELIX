import { addEvent, db, parseJson, type OrderRow, type WorkLogEntry } from '../db.js'
import { creditWorker, setWorkerStatus } from './roster.js'

export const MARKETING_LEAD_ID = 'mkt-01'

function appendLog(order: OrderRow, entry: Omit<WorkLogEntry, 'ts'>) {
  const log = parseJson<WorkLogEntry[]>(order.work_log, [])
  log.push({ ...entry, ts: new Date().toISOString() })
  db.prepare(`UPDATE orders SET work_log = ? WHERE id = ?`).run(JSON.stringify(log), order.id)
  order.work_log = JSON.stringify(log)
}

function getMarketer() {
  return db
    .prepare(`SELECT id, name, role FROM workers WHERE id = ?`)
    .get(MARKETING_LEAD_ID) as { id: string; name: string; role: string } | undefined
}

/** Lock offer messaging / CTA angles while the pack is built. */
export function marketingBrief(order: OrderRow, productName: string) {
  const m = getMarketer()
  if (!m) return
  setWorkerStatus(
    m.id,
    'working',
    `Offer creative + CTA angles for ${productName}`,
    order.id,
    'Campaign messaging brief',
  )
  appendLog(order, {
    workerId: m.id,
    workerName: m.name,
    role: m.role,
    action: 'Marketing brief — positioning, hooks, and CTA variants for the pack',
  })
  addEvent('growth', m.name, `Marketing brief locked for ${productName} (${order.id.slice(0, 8)})`, order.id)
}

/** Attach a short marketing block to the deliverable and close the campaign task. */
export function marketingCloseout(
  order: OrderRow,
  productName: string,
  markdown: string,
  shareCents: number,
): string {
  const m = getMarketer()
  if (!m) return markdown

  let next = markdown
  if (!markdown.includes('## Marketing launch kit')) {
    next += `\n\n---\n\n## Marketing launch kit (Vera Cole)\n- Hook: Ship ${productName} as a “done-for-you this week” offer, not a vague content favor.\n- CTA variants: (1) Book the next sprint (2) Upgrade to the production line (3) Pair with @ssportsfreak18 distribution.\n- Channel note: Lead with the outcome screenshot / outline proof before the price.\n`
  }

  appendLog(order, {
    workerId: m.id,
    workerName: m.name,
    role: m.role,
    action: 'Attached marketing launch kit (hooks + CTAs)',
  })
  creditWorker(m.id, Math.max(60, Math.floor(shareCents / 6)), `Marketing kit ${productName}`)
  setWorkerStatus(m.id, 'idle', 'Campaign studio ready', null, `Shipped kit for ${productName}`)
  addEvent('growth', m.name, `Marketing launch kit shipped with ${productName}`, order.id)
  return next
}

export function marketingIdleRecover() {
  setWorkerStatus(MARKETING_LEAD_ID, 'idle', 'Campaign studio ready', null, 'Recovering from failed job')
}
