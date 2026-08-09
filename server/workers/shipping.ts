import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { addEvent, db, parseJson, type OrderRow, type WorkLogEntry } from '../db.js'
import { creditWorker, setWorkerStatus } from './roster.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const shipDir = path.resolve(__dirname, '../../data/shipping')
fs.mkdirSync(shipDir, { recursive: true })
const logPath = path.join(shipDir, 'manifests.json')

export const SHIP_LEAD_ID = 'ship-01'
export const SHIP_CLERK_ID = 'ship-02'

const CARRIERS = [
  'Digital freight — encrypted pack drop to client inbox',
  'Priority lane — same-cycle handoff with receipt ack',
  'Standard route — staged deliverable + checklist seal',
  'White-glove — counsel/QA stamps attached before release',
  'Express cut — lean-tuned dispatch under compressed SLA',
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

function pickCarrier(salt: string): string {
  let h = 0
  for (let i = 0; i < salt.length; i++) h = (h * 31 + salt.charCodeAt(i)) >>> 0
  return CARRIERS[h % CARRIERS.length]!
}

function appendManifest(row: Record<string, unknown>) {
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

/** Final dock — label, manifest, and release the pack to the client. */
export function shippingDispatch(
  order: OrderRow,
  productName: string,
  markdown: string,
  shareCents: number,
): string {
  const lead = getBot(SHIP_LEAD_ID)
  const clerk = getBot(SHIP_CLERK_ID)
  const carrier = pickCarrier(order.id)
  const tracking = `HX-${order.id.slice(0, 8).toUpperCase()}`

  if (lead) {
    setWorkerStatus(
      lead.id,
      'working',
      `Dispatching ${productName} via ${carrier.split('—')[0]!.trim()}`,
      order.id,
      'Shipping lead — manifest seal',
    )
    appendLog(order, {
      workerId: lead.id,
      workerName: lead.name,
      role: lead.role,
      action: `Shipping lead — sealed manifest ${tracking}`,
    })
  }
  if (clerk) {
    setWorkerStatus(
      clerk.id,
      'working',
      `Labeling pack ${tracking} for ${order.customer_email}`,
      order.id,
      'Shipping clerk — label & route',
    )
    appendLog(order, {
      workerId: clerk.id,
      workerName: clerk.name,
      role: clerk.role,
      action: `Shipping clerk — labeled ${tracking} · ${carrier}`,
    })
  }

  appendManifest({
    ts: new Date().toISOString(),
    orderId: order.id,
    productName,
    customerEmail: order.customer_email,
    tracking,
    carrier,
  })

  let next = markdown
  if (!markdown.includes('## Shipping manifest')) {
    next += `\n\n---\n\n## Shipping manifest\n- Tracking: \`${tracking}\`\n- Route: ${carrier}\n- Consignee: ${order.customer_name} <${order.customer_email}>\n- Dock: HELIX Shipping · released after QA/cyber clear\n`
  }

  if (lead) {
    creditWorker(lead.id, Math.max(45, Math.floor(shareCents / 8)), `Shipped ${productName}`)
    setWorkerStatus(lead.id, 'idle', 'Dock clear — standing by for next release', null, `Shipped ${productName}`)
  }
  if (clerk) {
    creditWorker(clerk.id, Math.max(30, Math.floor(shareCents / 10)), `Labeled ${tracking}`)
    setWorkerStatus(clerk.id, 'idle', 'Labels stocked — ready to route', null, `Routed ${tracking}`)
  }

  addEvent(
    'ops',
    'Shipping',
    `Dispatched ${productName} · ${tracking} (${carrier.split('—')[0]!.trim()})`,
    order.id,
  )

  return next
}

export function shippingIdleRecover() {
  setWorkerStatus(
    SHIP_LEAD_ID,
    'idle',
    'Dock clear — standing by for next release',
    null,
    'Recovering from failed job',
  )
  setWorkerStatus(
    SHIP_CLERK_ID,
    'idle',
    'Labels stocked — ready to route',
    null,
    'Recovering from failed job',
  )
}
