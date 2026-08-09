import { addEvent, db, parseJson, type OrderRow, type WorkLogEntry } from '../db.js'
import { creditWorker, setWorkerStatus } from './roster.js'

export const MAINT_LEAD_ID = 'maint-01'
export const MAINT_TECH_ID = 'maint-02'

const CHECKS = [
  'Delivery sandbox disk + queue health',
  'NLE / edit bay render cache clear',
  'Production station clock sync',
  'Outbound pack storage permissions',
  'Prompt-router cool-down and retry budget',
] as const

function getBot(id: string) {
  return db
    .prepare(`SELECT id, name, role FROM workers WHERE id = ?`)
    .get(id) as { id: string; name: string; role: string } | undefined
}

function appendLog(order: OrderRow, entry: Omit<WorkLogEntry, 'ts'>) {
  const log = parseJson<WorkLogEntry[]>(order.work_log, [])
  log.push({ ...entry, ts: new Date().toISOString() })
  db.prepare(`UPDATE orders SET work_log = ? WHERE id = ?`).run(JSON.stringify(log), order.id)
  order.work_log = JSON.stringify(log)
}

function pickCheck(salt: string): string {
  let h = 0
  for (let i = 0; i < salt.length; i++) h = (h * 31 + salt.charCodeAt(i)) >>> 0
  return CHECKS[h % CHECKS.length]!
}

/** Pre-job maintenance — keep the line and tooling green. */
export function maintenancePreflight(order: OrderRow, productName: string) {
  const lead = getBot(MAINT_LEAD_ID)
  const tech = getBot(MAINT_TECH_ID)
  const check = pickCheck(order.id)

  if (lead) {
    setWorkerStatus(
      lead.id,
      'working',
      `Preflight for ${productName}: ${check}`,
      order.id,
      'Line + tooling preflight',
    )
    appendLog(order, {
      workerId: lead.id,
      workerName: lead.name,
      role: lead.role,
      action: `Maintenance preflight — ${check}`,
    })
  }
  if (tech) {
    setWorkerStatus(
      tech.id,
      'working',
      `Tooling check on ${productName} stations`,
      order.id,
      'Station PM',
    )
    appendLog(order, {
      workerId: tech.id,
      workerName: tech.name,
      role: tech.role,
      action: 'Maintenance tech — station lubricity check (figurative): clear stuck jobs, reset queues',
    })
  }
  addEvent('ops', 'Maintenance', `Preflight cleared for ${productName} (${order.id.slice(0, 8)})`, order.id)
}

/** Post-job PM — release stations back to ready. */
export function maintenanceCloseout(order: OrderRow, productName: string, shareCents: number) {
  const lead = getBot(MAINT_LEAD_ID)
  const tech = getBot(MAINT_TECH_ID)

  if (lead) {
    creditWorker(lead.id, Math.max(40, Math.floor(shareCents / 10)), `Maint preflight ${productName}`)
    setWorkerStatus(lead.id, 'idle', 'Preventive schedule on track', null, `Released after ${productName}`)
  }
  if (tech) {
    creditWorker(tech.id, Math.max(30, Math.floor(shareCents / 12)), `Station PM ${productName}`)
    setWorkerStatus(tech.id, 'idle', 'Tools stowed — ready for next call', null, `PM done ${productName}`)
  }
  addEvent('ops', 'Maintenance', `Stations released after ${productName}`, order.id)
}

export function maintenanceIdleRecover() {
  setWorkerStatus(MAINT_LEAD_ID, 'idle', 'Preventive schedule on track', null, 'Recovering from failed job')
  setWorkerStatus(MAINT_TECH_ID, 'idle', 'Tools stowed — ready for next call', null, 'Recovering from failed job')
}
