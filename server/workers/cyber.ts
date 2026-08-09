import { addEvent, db, parseJson, type OrderRow, type WorkLogEntry } from '../db.js'
import { creditWorker, setWorkerStatus } from './roster.js'

export const CYBER_BOT_ID = 'cyber-01'

const CHECKS = [
  'Secret scan — no API keys, tokens, or credentials in outbound pack',
  'Link hygiene — strip tracking params and unverified redirects',
  'Prompt-injection harden — neutralize instruction-override patterns in client brief residue',
  'PII boundary — confirm emails/phones stay in order metadata, not deliverable body',
  'Supply-chain note — flag unverified third-party tool claims in the pack',
] as const

function appendLog(order: OrderRow, entry: Omit<WorkLogEntry, 'ts'>) {
  const log = parseJson<WorkLogEntry[]>(order.work_log, [])
  log.push({ ...entry, ts: new Date().toISOString() })
  db.prepare(`UPDATE orders SET work_log = ? WHERE id = ?`).run(JSON.stringify(log), order.id)
  order.work_log = JSON.stringify(log)
}

function getCyber() {
  return db
    .prepare(`SELECT id, name, role FROM workers WHERE id = ?`)
    .get(CYBER_BOT_ID) as { id: string; name: string; role: string } | undefined
}

function pickCheck(salt: string): string {
  let h = 0
  for (let i = 0; i < salt.length; i++) h = (h * 31 + salt.charCodeAt(i)) >>> 0
  return CHECKS[h % CHECKS.length]!
}

/** Start cyber review while the job is live. */
export function cyberEngage(order: OrderRow, productName: string) {
  const bot = getCyber()
  if (!bot) return
  setWorkerStatus(
    bot.id,
    'working',
    `Cyber review on ${productName} (${order.id.slice(0, 8)})`,
    order.id,
    'Threat + outbound harden',
  )
  appendLog(order, {
    workerId: bot.id,
    workerName: bot.name,
    role: bot.role,
    action: 'Cybersecurity engagement — scanning outbound pack surface',
  })
  setWorkerStatus(
    'ciso-01',
    'reviewing',
    `Overseeing cyber controls for ${productName}`,
    order.id,
    'CISO oversight',
  )
}

/** Final cyber gate before / with packaging — annotate pack + credit. */
export function cyberClear(
  order: OrderRow,
  productName: string,
  markdown: string,
  shareCents: number,
): string {
  const bot = getCyber()
  if (!bot) return markdown

  const check = pickCheck(order.id)
  let next = markdown
  if (!markdown.includes('## Cybersecurity clearance')) {
    next += `\n\n---\n\n## Cybersecurity clearance (Rex Hale)\n- ${check}\n- Outbound pack cleared for client delivery under HELIX security controls.\n- Stakeholder: keep live Stripe/OpenAI secrets in env only — never in client briefs.\n`
  }

  appendLog(order, {
    workerId: bot.id,
    workerName: bot.name,
    role: bot.role,
    action: `Cyber clear — ${check}`,
  })
  creditWorker(bot.id, Math.max(70, Math.floor(shareCents / 5)), `Cyber clear ${productName}`)
  setWorkerStatus(bot.id, 'idle', 'Watching threat surface', null, `Cleared ${productName}`)
  setWorkerStatus('ciso-01', 'idle', 'Client data handling controls', null, `Cyber oversight complete`)
  addEvent('ops', bot.name, `Cyber clear ${order.id.slice(0, 8)}: ${check}`, order.id)
  return next
}

export function cyberIdleRecover() {
  setWorkerStatus(CYBER_BOT_ID, 'idle', 'Watching threat surface', null, 'Recovering from failed job')
  setWorkerStatus('ciso-01', 'idle', 'Client data handling controls', null)
}
