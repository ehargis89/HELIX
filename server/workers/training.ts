import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { addEvent, db } from '../db.js'
import { setWorkerStatus } from './roster.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const trainDir = path.resolve(__dirname, '../../data/training')
fs.mkdirSync(trainDir, { recursive: true })
const logPath = path.join(trainDir, 'sessions.json')

export const TRAIN_LEAD_ID = 'train-01'
export const TRAINER_ID = 'train-02'

const DRILLS = [
  'Standard work drill — faster handoff checklist for the next similar SKU',
  'Defect hunt — claim/PII preflight so QA spends less time catching misses',
  'Voice & hook lab — tighten cold opens for faceless / Shorts cuts',
  'Cycle-time sprint — cut idle waits between draft, pack, and ship',
  'Promotion ramp — new title responsibilities + decision rights walkthrough',
] as const

export interface TrainingSession {
  id: string
  ts: string
  orderId: string | null
  trainerId: string
  trainerName: string
  traineeId: string
  traineeName: string
  department: string
  drill: string
  note: string
}

function getBot(id: string) {
  return db
    .prepare(`SELECT id, name, role FROM workers WHERE id = ?`)
    .get(id) as { id: string; name: string; role: string } | undefined
}

function pickDrill(salt: string): string {
  let h = 0
  for (let i = 0; i < salt.length; i++) h = (h * 31 + salt.charCodeAt(i)) >>> 0
  return DRILLS[h % DRILLS.length]!
}

function loadSessions(): TrainingSession[] {
  try {
    if (!fs.existsSync(logPath)) return []
    return JSON.parse(fs.readFileSync(logPath, 'utf8')) as TrainingSession[]
  } catch {
    return []
  }
}

function saveSessions(rows: TrainingSession[]) {
  fs.writeFileSync(logPath, JSON.stringify(rows.slice(-100), null, 2), 'utf8')
}

function pickTrainees(limit: number): {
  id: string
  name: string
  role: string
  department: string
  jobsCompleted: number
  level: number
  lastAction: string | null
}[] {
  // Prefer low job counts, recent failures/recoveries, or freshly promoted bots
  const rows = db
    .prepare(
      `SELECT id, name, role, department,
              jobs_completed as jobsCompleted,
              COALESCE(level, 0) as level,
              last_action as lastAction
       FROM workers
       WHERE id NOT IN (?, ?)
         AND COALESCE(base_role, role) NOT IN ('CEO', 'CHO')
       ORDER BY
         CASE
           WHEN lower(COALESCE(last_action, '')) LIKE '%fail%' THEN 0
           WHEN lower(COALESCE(last_action, '')) LIKE '%recover%' THEN 0
           WHEN lower(COALESCE(last_action, '')) LIKE '%promoted%' THEN 1
           ELSE 2
         END,
         jobs_completed ASC,
         revenue_attributed_cents ASC
       LIMIT ?`,
    )
    .all(TRAIN_LEAD_ID, TRAINER_ID, limit) as {
    id: string
    name: string
    role: string
    department: string
    jobsCompleted: number
    level: number
    lastAction: string | null
  }[]
  return rows
}

/** Post-delivery coaching — trainers upskill the floor for the next cycle. */
export function runTrainingSessions(input: {
  orderId: string
  productName: string
  shareCents: number
  maxSessions?: number
}): TrainingSession[] {
  const lead = getBot(TRAIN_LEAD_ID)
  const coach = getBot(TRAINER_ID)
  if (!lead && !coach) return []

  const maxSessions = input.maxSessions ?? 2
  const trainees = pickTrainees(maxSessions)
  if (!trainees.length) return []

  if (lead) {
    setWorkerStatus(
      lead.id,
      'working',
      `Running training board after ${input.productName}`,
      input.orderId,
      'Training lead — coach assignments',
    )
  }

  const sessions: TrainingSession[] = []
  const prior = loadSessions()

  trainees.forEach((trainee, i) => {
    const trainer = i === 0 && lead ? lead : coach || lead
    if (!trainer) return
    const drill = pickDrill(`${input.orderId}:${trainee.id}`)
    const note = `${trainee.name} · ${drill.split('—')[0]!.trim()}`

    setWorkerStatus(
      trainer.id,
      'working',
      `Training ${trainee.name} — ${drill.split('—')[0]!.trim()}`,
      input.orderId,
      note,
    )
    setWorkerStatus(
      trainee.id,
      'idle',
      `In coaching: ${drill}`,
      null,
      `Trained on ${drill.split('—')[0]!.trim()}`,
    )

    // Small coaching credit to trainer (not a full job tick)
    db.prepare(
      `UPDATE workers
       SET revenue_attributed_cents = revenue_attributed_cents + ?,
           last_action = ?,
           updated_at = ?
       WHERE id = ?`,
    ).run(
      Math.max(25, Math.floor(input.shareCents / 16)),
      `Coached ${trainee.name}`,
      new Date().toISOString(),
      trainer.id,
    )

    const row: TrainingSession = {
      id: `train-${trainee.id.slice(0, 6)}-${Date.now().toString(36)}`,
      ts: new Date().toISOString(),
      orderId: input.orderId,
      trainerId: trainer.id,
      trainerName: trainer.name,
      traineeId: trainee.id,
      traineeName: trainee.name,
      department: trainee.department,
      drill,
      note,
    }
    sessions.push(row)
    prior.push(row)

    addEvent(
      'hire',
      trainer.name,
      `Trained ${trainee.name} (${trainee.role}): ${drill} · after ${input.productName}`,
      input.orderId,
    )
  })

  if (lead) {
    setWorkerStatus(
      lead.id,
      'idle',
      'Academy open — next coaching block queued',
      null,
      `Ran ${sessions.length} training session(s)`,
    )
  }
  if (coach) {
    setWorkerStatus(
      coach.id,
      'idle',
      'Drills stocked — ready for the next cohort',
      null,
      sessions.find((s) => s.trainerId === coach.id)?.note ?? 'Training complete',
    )
  }

  saveSessions(prior)
  return sessions
}

export function trainingIdleRecover() {
  setWorkerStatus(
    TRAIN_LEAD_ID,
    'idle',
    'Academy open — next coaching block queued',
    null,
    'Recovering from failed job',
  )
  setWorkerStatus(
    TRAINER_ID,
    'idle',
    'Drills stocked — ready for the next cohort',
    null,
    'Recovering from failed job',
  )
}

export function listRecentTrainingSessions(limit = 12): TrainingSession[] {
  return loadSessions().slice(-limit).reverse()
}

export function getTrainingBoard(limit = 8) {
  const recent = listRecentTrainingSessions(limit)
  const cohort = pickTrainees(6).map((t) => ({
    id: t.id,
    name: t.name,
    role: t.role,
    department: t.department,
    jobsCompleted: t.jobsCompleted,
    level: t.level,
    reason:
      (t.lastAction || '').toLowerCase().includes('fail') ||
      (t.lastAction || '').toLowerCase().includes('recover')
        ? 'Recovery coaching'
        : (t.lastAction || '').toLowerCase().includes('promoted')
          ? 'Promotion ramp'
          : t.jobsCompleted < 3
            ? 'New / low reps'
            : 'Skill polish',
  }))
  return {
    recent,
    cohort,
    academyLabel: `HELIX Academy · ${recent.length} sessions logged`,
  }
}
