import { addEvent, db, parseJson, type OrderRow, type WorkLogEntry } from '../db.js'
import { creditWorker, setWorkerStatus } from './roster.js'

export const EDIT_LEAD_ID = 'edit-01'
export const VIDEO_EDITOR_ID = 'edit-02'

function getBot(id: string) {
  return db
    .prepare(`SELECT id, name, role FROM workers WHERE id = ?`)
    .get(id) as { id: string; name: string; role: string } | undefined
}

/** YouTube / video edit pass — assembly, captions, B-roll, cutdowns. */
export function runEditBayPass(input: {
  videoId: string
  episode: number
  title: string
  appendLog: (entry: Omit<WorkLogEntry, 'ts'>) => void
}) {
  const lead = getBot(EDIT_LEAD_ID)
  const editor = getBot(VIDEO_EDITOR_ID)

  if (lead) {
    setWorkerStatus(
      lead.id,
      'editing',
      `Assembly cut ep.${input.episode}: ${input.title.slice(0, 40)}`,
      input.videoId,
      'Pacing + final assembly',
    )
    input.appendLog({
      workerId: lead.id,
      workerName: lead.name,
      role: lead.role,
      action: 'Edit lead — pacing, A-roll/B-roll lock, and caption pass',
    })
  }
  if (editor) {
    setWorkerStatus(
      editor.id,
      'editing',
      `B-roll + Shorts cutdowns ep.${input.episode}`,
      input.videoId,
      'Cutdowns + caption burns',
    )
    input.appendLog({
      workerId: editor.id,
      workerName: editor.name,
      role: editor.role,
      action: 'Video editor — B-roll assembly and short-form cutdowns',
    })
  }
  addEvent('work', 'Video Edit Bay', `Editing @ssportsfreak18 ep.${input.episode}`, input.videoId)
}

export function closeEditBay(videoId: string, episode: number, shareCents: number) {
  const lead = getBot(EDIT_LEAD_ID)
  const editor = getBot(VIDEO_EDITOR_ID)
  if (lead) {
    creditWorker(lead.id, Math.max(80, Math.floor(shareCents / 5)), `Edit lead ep.${episode}`)
    setWorkerStatus(lead.id, 'idle', 'Edit bay ready', null, `Shipped ep.${episode} assembly`)
  }
  if (editor) {
    creditWorker(editor.id, Math.max(60, Math.floor(shareCents / 6)), `Editor ep.${episode}`)
    setWorkerStatus(editor.id, 'idle', 'NLE idle — waiting on next cut', null, `Cutdowns ep.${episode}`)
  }
  addEvent('work', 'Video Edit Bay', `Edit bay cleared ep.${episode}`, videoId)
}

export function editingIdleRecover() {
  setWorkerStatus(EDIT_LEAD_ID, 'idle', 'Edit bay ready', null, 'Recovering from failed job')
  setWorkerStatus(VIDEO_EDITOR_ID, 'idle', 'NLE idle — waiting on next cut', null, 'Recovering from failed job')
}

/** Client YT pack order — editors contribute shot list / assembly notes. */
export function editingOrderBrief(order: OrderRow, productName: string) {
  const lead = getBot(EDIT_LEAD_ID)
  if (!lead) return
  setWorkerStatus(
    lead.id,
    'working',
    `Edit brief for ${productName}`,
    order.id,
    'Shot list + assembly notes',
  )
  const log = parseJson<WorkLogEntry[]>(order.work_log, [])
  log.push({
    workerId: lead.id,
    workerName: lead.name,
    role: lead.role,
    action: 'Edit brief — shot list, pacing marks, and caption guidance',
    ts: new Date().toISOString(),
  })
  db.prepare(`UPDATE orders SET work_log = ? WHERE id = ?`).run(JSON.stringify(log), order.id)
  order.work_log = JSON.stringify(log)
}

export function editingOrderClose(order: OrderRow, productName: string, markdown: string, shareCents: number) {
  const lead = getBot(EDIT_LEAD_ID)
  const editor = getBot(VIDEO_EDITOR_ID)
  let next = markdown
  if (lead && !markdown.includes('## Edit bay notes')) {
    next += `\n\n---\n\n## Edit bay notes (Nina Crowe)\n- Pace VO in 12–18s beats; punch B-roll on every claim.\n- Burn captions large and high-contrast for silent autoplay.\n- Export long-form master + 3 Shorts cutdowns from the same timeline.\n`
  }
  if (lead) {
    creditWorker(lead.id, Math.max(50, Math.floor(shareCents / 6)), `Edit brief ${productName}`)
    setWorkerStatus(lead.id, 'idle', 'Edit bay ready', null, `Briefed ${productName}`)
  }
  if (editor) {
    setWorkerStatus(editor.id, 'idle', 'NLE idle — waiting on next cut', null)
  }
  return next
}
