import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { addEvent, db, parseJson, type OrderRow, type WorkLogEntry } from '../db.js'
import { creditWorker, setWorkerStatus } from './roster.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const mediaDir = path.resolve(__dirname, '../../data/media')
fs.mkdirSync(mediaDir, { recursive: true })
const logPath = path.join(mediaDir, 'run-of-show.json')

export const MEDIA_AGENT_ID = 'media-01'
export const MEDIA_PRODUCER_ID = 'media-02'

const PLATFORM_CUTS = [
  'YouTube long-form A/B titles + 3 thumbnail directions',
  'Shorts / Reels / TikTok: 3 hook openings under 2s',
  'LinkedIn native cut: insight-first carousel beat sheet',
  'X thread + newsletter teaser from the master script',
  'Snap Spotlight: vertical punch-up with caption burn plan',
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

function pickCut(salt: string): string {
  let h = 0
  for (let i = 0; i < salt.length; i++) h = (h * 31 + salt.charCodeAt(i)) >>> 0
  return PLATFORM_CUTS[h % PLATFORM_CUTS.length]!
}

function appendMediaLog(row: Record<string, unknown>) {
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

function isMediaSku(productId: string): boolean {
  return (
    productId === 'yt-faceless-pack' ||
    productId === 'social-syndicate' ||
    productId === 'content-sprint' ||
    productId === 'content-line'
  )
}

/** Kick media planning while the pack is drafted. */
export function mediaBrief(order: OrderRow, productName: string, productId: string) {
  if (!isMediaSku(productId)) return
  const agent = getBot(MEDIA_AGENT_ID)
  const producer = getBot(MEDIA_PRODUCER_ID)
  if (!agent) return

  setWorkerStatus(
    agent.id,
    'working',
    `Media run-of-show for ${productName}`,
    order.id,
    'Platform cut plan + asset brief',
  )
  appendLog(order, {
    workerId: agent.id,
    workerName: agent.name,
    role: agent.role,
    action: 'Media agent — locked platform cut plan, VO beats, and thumbnail directions',
  })

  if (producer) {
    setWorkerStatus(
      producer.id,
      'producing',
      `Pulling B-roll + caption kit for ${productName}`,
      order.id,
      'Media producer — asset pull',
    )
    appendLog(order, {
      workerId: producer.id,
      workerName: producer.name,
      role: producer.role,
      action: 'Media producer — staged B-roll refs, caption burns, and short-form hooks',
    })
  }

  addEvent('ops', agent.name, `Media brief locked for ${productName} (${order.id.slice(0, 8)})`, order.id)
}

/** Attach media kit to deliverable and release the media desk. */
export function mediaCloseout(
  order: OrderRow,
  productName: string,
  productId: string,
  markdown: string,
  shareCents: number,
): string {
  if (!isMediaSku(productId)) return markdown
  const agent = getBot(MEDIA_AGENT_ID)
  const producer = getBot(MEDIA_PRODUCER_ID)
  if (!agent) return markdown

  const cut = pickCut(order.id)
  let next = markdown
  if (!markdown.includes('## Media agent kit')) {
    next += `\n\n---\n\n## Media agent kit (Jules Hart)\n- Run-of-show: hook → proof → CTA; keep master timeline under the SKU length target.\n- Platform cut: ${cut}\n- Assets: VO brief, 3 thumbnail directions, caption burn sheet, Shorts/Reels hook stack.\n- Handoff: Editing Bay owns timeline; Media owns multi-platform cut sheet before Shipping.\n`
  }

  appendLog(order, {
    workerId: agent.id,
    workerName: agent.name,
    role: agent.role,
    action: `Media kit attached — ${cut}`,
  })
  if (producer) {
    appendLog(order, {
      workerId: producer.id,
      workerName: producer.name,
      role: producer.role,
      action: 'Media producer — asset pack staged for edit + distribute',
    })
  }

  appendMediaLog({
    ts: new Date().toISOString(),
    orderId: order.id,
    productName,
    productId,
    cut,
  })

  creditWorker(agent.id, Math.max(55, Math.floor(shareCents / 7)), `Media kit ${productName}`)
  setWorkerStatus(agent.id, 'idle', 'Media desk clear — waiting on next brief', null, `Shipped media kit for ${productName}`)
  if (producer) {
    creditWorker(producer.id, Math.max(35, Math.floor(shareCents / 10)), `Media assets ${productName}`)
    setWorkerStatus(producer.id, 'idle', 'Asset shelf stocked', null, `Staged assets for ${productName}`)
  }

  addEvent('ops', agent.name, `Media kit shipped with ${productName}: ${cut}`, order.id)
  return next
}

export function mediaIdleRecover() {
  setWorkerStatus(
    MEDIA_AGENT_ID,
    'idle',
    'Media desk clear — waiting on next brief',
    null,
    'Recovering from failed job',
  )
  setWorkerStatus(MEDIA_PRODUCER_ID, 'idle', 'Asset shelf stocked', null, 'Recovering from failed job')
}
