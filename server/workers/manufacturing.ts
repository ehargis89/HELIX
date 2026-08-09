import { addEvent, db, parseJson, type OrderRow, type WorkLogEntry } from '../db.js'
import { creditWorker, setWorkerStatus } from './roster.js'

export const MFG_ENGINEER_ID = 'mfg-01'

function getMfg() {
  return db
    .prepare(`SELECT id, name, role FROM workers WHERE id = ?`)
    .get(MFG_ENGINEER_ID) as { id: string; name: string; role: string } | undefined
}

function appendLog(order: OrderRow, entry: Omit<WorkLogEntry, 'ts'>) {
  const log = parseJson<WorkLogEntry[]>(order.work_log, [])
  log.push({ ...entry, ts: new Date().toISOString() })
  db.prepare(`UPDATE orders SET work_log = ? WHERE id = ?`).run(JSON.stringify(log), order.id)
  order.work_log = JSON.stringify(log)
}

/** Set up the production line / process for this SKU before drafting. */
export function mfgLineSetup(order: OrderRow, productName: string) {
  const bot = getMfg()
  if (!bot) return
  setWorkerStatus(
    bot.id,
    'working',
    `Line setup for ${productName} (${order.id.slice(0, 8)})`,
    order.id,
    'Process routing + station balance',
  )
  appendLog(order, {
    workerId: bot.id,
    workerName: bot.name,
    role: bot.role,
    action: 'Manufacturing engineer — routed stations, cycle-time targets, and handoff points',
  })
  addEvent(
    'work',
    bot.name,
    `Production line configured for ${productName} (${order.id.slice(0, 8)})`,
    order.id,
  )
}

/** Close the mfg pass with process notes on the pack. */
export function mfgCloseout(
  order: OrderRow,
  productName: string,
  markdown: string,
  shareCents: number,
): string {
  const bot = getMfg()
  if (!bot) return markdown

  let next = markdown
  if (!markdown.includes('## Manufacturing engineer notes')) {
    next += `\n\n---\n\n## Manufacturing engineer notes (Quinn Sato)\n- Process route: intake → draft station → format/pack → QA gate → ship.\n- Cycle-time target locked for this SKU; flag rework if any station exceeds 1.5× target.\n- Handoff artifact: single markdown master — no parallel draft forks.\n`
  }

  appendLog(order, {
    workerId: bot.id,
    workerName: bot.name,
    role: bot.role,
    action: 'Manufacturing closeout — process notes attached, line released',
  })
  creditWorker(bot.id, Math.max(55, Math.floor(shareCents / 6)), `Mfg line ${productName}`)
  setWorkerStatus(bot.id, 'idle', 'Production line balanced — standing by', null, `Released ${productName}`)
  addEvent('ops', bot.name, `Line released after ${productName} (${order.id.slice(0, 8)})`, order.id)
  return next
}

export function mfgIdleRecover() {
  setWorkerStatus(
    MFG_ENGINEER_ID,
    'idle',
    'Production line balanced — standing by',
    null,
    'Recovering from failed job',
  )
}
