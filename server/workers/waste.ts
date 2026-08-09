import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { addEvent, db, parseJson, type OrderRow, type WorkLogEntry } from '../db.js'
import { creditWorker, setWorkerStatus } from './roster.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const wasteDir = path.resolve(__dirname, '../../data/waste')
fs.mkdirSync(wasteDir, { recursive: true })
const logPath = path.join(wasteDir, 'purge-log.json')

export const WASTE_LEAD_ID = 'waste-01'
export const WASTE_TECH_ID = 'waste-02'

const PURGES = [
  'Scrapped duplicate draft forks left in staging',
  'Purged expired sandbox scratch + render cache',
  'Recycled unused CTA variants into idea backlog',
  'Shredded PII-bearing temp notes after cyber clear',
  'Composted dead prompt branches (unused system variants)',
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

function pickPurge(salt: string): string {
  let h = 0
  for (let i = 0; i < salt.length; i++) h = (h * 31 + salt.charCodeAt(i)) >>> 0
  return PURGES[h % PURGES.length]!
}

function appendPurgeRecord(row: Record<string, unknown>) {
  let all: Record<string, unknown>[] = []
  try {
    if (fs.existsSync(logPath)) {
      all = JSON.parse(fs.readFileSync(logPath, 'utf8')) as Record<string, unknown>[]
    }
  } catch {
    all = []
  }
  all.push(row)
  fs.writeFileSync(logPath, JSON.stringify(all.slice(-100), null, 2), 'utf8')
}

/** After ship — remove muda / scrap from the line. */
export function wasteSweep(order: OrderRow, productName: string, shareCents: number) {
  const lead = getBot(WASTE_LEAD_ID)
  const tech = getBot(WASTE_TECH_ID)
  const purge = pickPurge(order.id)

  if (lead) {
    setWorkerStatus(
      lead.id,
      'working',
      `Waste sweep on ${productName}: ${purge}`,
      order.id,
      'Muda purge',
    )
    appendLog(order, {
      workerId: lead.id,
      workerName: lead.name,
      role: lead.role,
      action: `Waste lead — ${purge}`,
    })
  }
  if (tech) {
    setWorkerStatus(
      tech.id,
      'working',
      `Hauling scrap from ${productName} stations`,
      order.id,
      'Scrap haul',
    )
    appendLog(order, {
      workerId: tech.id,
      workerName: tech.name,
      role: tech.role,
      action: 'Waste tech — cleared staging leftovers and temp artifacts',
    })
  }

  appendPurgeRecord({
    ts: new Date().toISOString(),
    orderId: order.id,
    productName,
    purge,
  })

  if (lead) {
    creditWorker(lead.id, Math.max(35, Math.floor(shareCents / 12)), `Waste sweep ${productName}`)
    setWorkerStatus(lead.id, 'idle', 'Bins clear — muda watch active', null, `Swept ${productName}`)
  }
  if (tech) {
    creditWorker(tech.id, Math.max(25, Math.floor(shareCents / 14)), `Scrap haul ${productName}`)
    setWorkerStatus(tech.id, 'idle', 'Cart empty — ready for next haul', null, `Hauled ${productName}`)
  }

  addEvent('ops', 'Waste Management', `${purge} (${productName})`, order.id)
}

export function wasteIdleRecover() {
  setWorkerStatus(WASTE_LEAD_ID, 'idle', 'Bins clear — muda watch active', null, 'Recovering from failed job')
  setWorkerStatus(WASTE_TECH_ID, 'idle', 'Cart empty — ready for next haul', null, 'Recovering from failed job')
}
