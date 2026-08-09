import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { addEvent, db } from '../db.js'
import { creditWorker, setWorkerStatus } from './roster.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const leanDir = path.resolve(__dirname, '../../data/lean')
fs.mkdirSync(leanDir, { recursive: true })
const improvementsPath = path.join(leanDir, 'improvements.json')

export const LEAN_BOT_ID = 'lean-01'

const FIVE_S = [
  'Sort — strip unused prompts, duplicate CTAs, and dead template branches',
  'Set in order — standardize pack folder + section order for faster handoff',
  'Shine — scrub noisy filler so QA sees defects faster',
  'Standardize — lock the winning outline into the product playbook',
  'Sustain — schedule the next audit after N deliveries',
] as const

const MUDA_CUTS = [
  'Cut waiting: parallelize research + draft for the next similar brief',
  'Cut overprocessing: shorten preamble boilerplate buyers never use',
  'Cut defects: add a pre-QA claim checklist from the last fail pattern',
  'Cut motion: one-click syndicate kit from the delivered markdown',
  'Cut inventory: archive unused offer variants cluttering production',
] as const

export interface LeanImprovement {
  id: string
  ts: string
  orderId: string
  productId: string
  fiveS: string
  mudaCut: string
  note: string
}

function loadImprovements(): LeanImprovement[] {
  try {
    if (!fs.existsSync(improvementsPath)) return []
    return JSON.parse(fs.readFileSync(improvementsPath, 'utf8')) as LeanImprovement[]
  } catch {
    return []
  }
}

function saveImprovements(rows: LeanImprovement[]) {
  fs.writeFileSync(improvementsPath, JSON.stringify(rows.slice(-80), null, 2), 'utf8')
}

function pick<T>(items: readonly T[], salt: string): T {
  let h = 0
  for (let i = 0; i < salt.length; i++) h = (h * 31 + salt.charCodeAt(i)) >>> 0
  return items[h % items.length]!
}

/** Post-delivery Lean / 5S pass — improves the line, not the client pack. */
export async function runLeanFiveSPass(input: {
  orderId: string
  productId: string
  productName: string
  shareCents: number
}): Promise<void> {
  const bot = db
    .prepare(`SELECT id, name, role FROM workers WHERE id = ?`)
    .get(LEAN_BOT_ID) as { id: string; name: string; role: string } | undefined
  if (!bot) return

  const fiveS = pick(FIVE_S, input.orderId)
  const mudaCut = pick(MUDA_CUTS, `${input.orderId}:${input.productId}`)
  const note = `5S: ${fiveS.split('—')[0]!.trim()} · Lean: ${mudaCut.split(':')[0]!.trim()}`

  setWorkerStatus(
    bot.id,
    'working',
    `Lean/5S audit on ${input.productName} line`,
    input.orderId,
    note,
  )

  await new Promise((r) => setTimeout(r, Math.floor(Number(process.env.FULFILL_STAGE_MS || 1200) / 2)))

  const row: LeanImprovement = {
    id: `lean-${input.orderId.slice(0, 8)}-${Date.now().toString(36)}`,
    ts: new Date().toISOString(),
    orderId: input.orderId,
    productId: input.productId,
    fiveS,
    mudaCut,
    note,
  }
  const all = loadImprovements()
  all.push(row)
  saveImprovements(all)

  creditWorker(bot.id, Math.max(50, Math.floor(input.shareCents / 4)), 'Lean/5S improvement logged')
  setWorkerStatus(
    bot.id,
    'idle',
    'Sustaining standard work — next Gemba walk queued',
    null,
    `${fiveS} · ${mudaCut}`,
  )

  // Push a concrete improvement into mfg + eng focus when idle
  const mfg = db
    .prepare(`SELECT id FROM workers WHERE id = 'mfg-01' AND status = 'idle' LIMIT 1`)
    .get() as { id: string } | undefined
  if (mfg) {
    setWorkerStatus(mfg.id, 'idle', mudaCut, null, 'Adopted Lean line note into process route')
  } else {
    const floor = db
      .prepare(`SELECT id FROM workers WHERE department = 'production' AND status = 'idle' LIMIT 1`)
      .get() as { id: string } | undefined
    if (floor) {
      setWorkerStatus(floor.id, 'idle', mudaCut, null, 'Adopted Lean line note')
    }
  }
  const eng = db
    .prepare(
      `SELECT id FROM workers WHERE department = 'engineering' AND status = 'idle' LIMIT 1`,
    )
    .get() as { id: string } | undefined
  if (eng) {
    setWorkerStatus(eng.id, 'idle', `Playbook: ${fiveS}`, null, 'Standard work update from Lean cell')
  }

  addEvent(
    'ops',
    bot.name,
    `Lean/5S: ${fiveS} — ${mudaCut} (${input.productName})`,
    input.orderId,
  )
}

export function listRecentLeanImprovements(limit = 12): LeanImprovement[] {
  return loadImprovements().slice(-limit).reverse()
}
