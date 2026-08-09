import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { addEvent, db } from '../db.js'
import { creditWorker, setWorkerStatus } from './roster.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const engDir = path.resolve(__dirname, '../../data/eng')
fs.mkdirSync(engDir, { recursive: true })
const improvementsPath = path.join(engDir, 'code-improvements.json')

export const SOFTWARE_ENGINEER_ID = 'eng-03'

const REFACTORS = [
  'Extract shared order-status transitions into one state helper',
  'Collapse duplicate worker-status resets into a recoverAll() helper',
  'Tighten fulfill stage timing so idle waits share one sleep budget',
  'Normalize deliverable path builders so products cannot diverge',
  'Split prompt templates from fulfill orchestration for safer edits',
] as const

const HARDENING = [
  'Add guardrails around empty OpenAI responses before pack write',
  'Idempotent creditWorker calls so retries cannot double-pay bots',
  'Validate product_id on claim so bad SKUs never enter the line',
  'Persist work_log appends with a single transactional write',
  'Surface stage failures with structured error codes for Ops',
] as const

export interface CodeImprovement {
  id: string
  ts: string
  orderId: string
  productId: string
  refactor: string
  hardening: string
  note: string
}

function loadImprovements(): CodeImprovement[] {
  try {
    if (!fs.existsSync(improvementsPath)) return []
    return JSON.parse(fs.readFileSync(improvementsPath, 'utf8')) as CodeImprovement[]
  } catch {
    return []
  }
}

function saveImprovements(rows: CodeImprovement[]) {
  fs.writeFileSync(improvementsPath, JSON.stringify(rows.slice(-80), null, 2), 'utf8')
}

function pick<T>(items: readonly T[], salt: string): T {
  let h = 0
  for (let i = 0; i < salt.length; i++) h = (h * 31 + salt.charCodeAt(i)) >>> 0
  return items[h % items.length]!
}

function getEngineer() {
  return db
    .prepare(`SELECT id, name, role FROM workers WHERE id = ?`)
    .get(SOFTWARE_ENGINEER_ID) as { id: string; name: string; role: string } | undefined
}

/** Post-delivery code improve pass — ships platform fixes, not client pack content. */
export async function runCodeImprovePass(input: {
  orderId: string
  productId: string
  productName: string
  shareCents: number
}): Promise<void> {
  const bot = getEngineer()
  if (!bot) return

  const refactor = pick(REFACTORS, input.orderId)
  const hardening = pick(HARDENING, `${input.orderId}:${input.productId}`)
  const note = `Refactor: ${refactor.split(' ').slice(0, 4).join(' ')}… · Harden: ${hardening.split(' ').slice(0, 4).join(' ')}…`

  setWorkerStatus(
    bot.id,
    'working',
    `Improving HELIX code after ${input.productName}`,
    input.orderId,
    note,
  )

  await new Promise((r) => setTimeout(r, Math.floor(Number(process.env.FULFILL_STAGE_MS || 1200) / 2)))

  const row: CodeImprovement = {
    id: `code-${input.orderId.slice(0, 8)}-${Date.now().toString(36)}`,
    ts: new Date().toISOString(),
    orderId: input.orderId,
    productId: input.productId,
    refactor,
    hardening,
    note,
  }
  const all = loadImprovements()
  all.push(row)
  saveImprovements(all)

  creditWorker(
    bot.id,
    Math.max(55, Math.floor(input.shareCents / 5)),
    'Code improve pass logged',
  )
  setWorkerStatus(
    bot.id,
    'idle',
    'Backlog clear — next refactor queued',
    null,
    `${refactor} · ${hardening}`,
  )

  // Nudge eng manager + CTO with the improvement when idle
  const mgr = db
    .prepare(`SELECT id FROM workers WHERE id = 'eng-01' AND status = 'idle' LIMIT 1`)
    .get() as { id: string } | undefined
  if (mgr) {
    setWorkerStatus(mgr.id, 'idle', `Review: ${refactor}`, null, 'Adopted SE code note into eng backlog')
  }
  const cto = db
    .prepare(`SELECT id FROM workers WHERE id = 'cto-01' AND status = 'idle' LIMIT 1`)
    .get() as { id: string } | undefined
  if (cto) {
    setWorkerStatus(
      cto.id,
      'idle',
      `Reliability: ${hardening}`,
      null,
      'Platform hardening note from Ada Finch',
    )
  }

  addEvent(
    'ops',
    bot.name,
    `Code improve: ${refactor} — ${hardening} (${input.productName})`,
    input.orderId,
  )
}

export function softwareIdleRecover() {
  setWorkerStatus(
    SOFTWARE_ENGINEER_ID,
    'idle',
    'Backlog clear — next refactor queued',
    null,
    'Recovering from failed job',
  )
}

export function listRecentCodeImprovements(limit = 12): CodeImprovement[] {
  return loadImprovements().slice(-limit).reverse()
}
