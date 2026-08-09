import { db, parseJson } from './db.js'
import { formatUsd, getProduct } from './products.js'
import { getLeanSnapshot } from './workers/lean.js'
import { getPromotionBoard, listRecentPromotions } from './workers/promotions.js'
import { listWorkers, WORKER_SEEDS } from './workers/roster.js'
import { getTrainingBoard } from './workers/training.js'

const OUTFIT_BY_ID = new Map(
  WORKER_SEEDS.filter((w) => w.outfitColor).map((w) => [w.id, w.outfitColor as string]),
)

/** Non-overlapping campus grid — every dept is a readable box with a gap. */
export const DEPARTMENT_META: Record<
  string,
  { name: string; color: string; x: number; y: number; w: number; h: number }
> = {
  executive: { name: 'Executive Bridge', color: '#c8a45a', x: 1, y: 2, w: 18, h: 28 },
  growth: { name: 'Growth Desk', color: '#c4783a', x: 20, y: 2, w: 12, h: 28 },
  marketing: { name: 'Marketing Studio', color: '#c45a7a', x: 33, y: 2, w: 12, h: 28 },
  media: { name: 'Media Desk', color: '#2f8f9a', x: 46, y: 2, w: 13, h: 28 },
  quality: { name: 'Quality Gate', color: '#8a6bb5', x: 60, y: 2, w: 12, h: 28 },
  security: { name: 'Security Wing', color: '#d45d4c', x: 73, y: 2, w: 13, h: 28 },
  pmo: { name: 'PMO Office', color: '#6b8f9e', x: 87, y: 2, w: 12, h: 28 },
  finance: { name: 'Finance Cell', color: '#4a8f6a', x: 1, y: 32, w: 13, h: 28 },
  legal: { name: 'Legal Chamber', color: '#b08d57', x: 15, y: 32, w: 13, h: 28 },
  people: { name: 'People Ops', color: '#b8734a', x: 29, y: 32, w: 12, h: 28 },
  training: { name: 'Training Academy', color: '#9a6b4a', x: 42, y: 32, w: 13, h: 28 },
  rnd: { name: 'R&D Lab', color: '#5b7fd6', x: 56, y: 32, w: 13, h: 28 },
  engineering: { name: 'Engineering Bay', color: '#2f6f8f', x: 70, y: 32, w: 14, h: 28 },
  it: { name: 'IT Ops', color: '#6a7a4e', x: 85, y: 32, w: 14, h: 28 },
  production: { name: 'Production Floor', color: '#3d8b7a', x: 1, y: 62, w: 26, h: 36 },
  editing: { name: 'Video Edit Bay', color: '#8b5a9e', x: 28, y: 62, w: 12, h: 36 },
  maintenance: { name: 'Maintenance Bay', color: '#9a7a4a', x: 41, y: 62, w: 12, h: 36 },
  shipping: { name: 'Shipping Dock', color: '#5c8fad', x: 54, y: 62, w: 14, h: 36 },
  waste: { name: 'Waste Management', color: '#6b7a52', x: 69, y: 62, w: 13, h: 36 },
  lean: { name: 'Lean & 5S Cell', color: '#7a9e6a', x: 83, y: 62, w: 16, h: 36 },
}

/** Fulfillment pipeline edges drawn on the campus (percent coords via zone centers). */
const WORKFLOW_EDGES: {
  id: string
  from: string
  to: string
  label: string
  kind: 'main' | 'support'
  /** Order statuses that light this hop when any match in-flight work. */
  whenStatuses: string[]
  /** Also light when either endpoint dept has non-idle agents. */
  whenDeptsActive?: boolean
}[] = [
  // Left spine
  { id: 'win', from: 'growth', to: 'executive', label: 'Win & commit', kind: 'main', whenStatuses: ['paid', 'queued', 'in_progress', 'qa_review'] },
  { id: 'demand', from: 'marketing', to: 'growth', label: 'Demand', kind: 'main', whenStatuses: ['paid', 'queued', 'in_progress'], whenDeptsActive: true },
  { id: 'cash', from: 'executive', to: 'finance', label: 'Cash clear', kind: 'main', whenStatuses: ['paid', 'queued'] },
  { id: 'intake', from: 'executive', to: 'pmo', label: 'Intake', kind: 'main', whenStatuses: ['paid', 'queued', 'in_progress'] },
  { id: 'fund', from: 'finance', to: 'people', label: 'Fund capacity', kind: 'main', whenStatuses: ['paid', 'queued', 'in_progress'] },
  { id: 'staff', from: 'people', to: 'production', label: 'Staff line', kind: 'main', whenStatuses: ['queued', 'in_progress'] },
  { id: 'enroll', from: 'people', to: 'training', label: 'Enroll', kind: 'main', whenStatuses: ['queued', 'in_progress', 'qa_review'], whenDeptsActive: true },
  { id: 'coach', from: 'training', to: 'production', label: 'Coach line', kind: 'main', whenStatuses: ['in_progress', 'qa_review'], whenDeptsActive: true },
  { id: 'promo-ramp', from: 'training', to: 'people', label: 'Promo ramp', kind: 'support', whenStatuses: [], whenDeptsActive: true },
  { id: 'skill-up', from: 'training', to: 'engineering', label: 'Skill-up', kind: 'support', whenStatuses: [], whenDeptsActive: true },
  { id: 'edit-drill', from: 'training', to: 'editing', label: 'Edit drill', kind: 'support', whenStatuses: ['in_progress'], whenDeptsActive: true },
  { id: 'plan', from: 'pmo', to: 'production', label: 'Run job', kind: 'main', whenStatuses: ['queued', 'in_progress'] },
  { id: 'creative', from: 'marketing', to: 'production', label: 'Creative', kind: 'support', whenStatuses: ['in_progress'], whenDeptsActive: true },
  { id: 'media-brief', from: 'marketing', to: 'media', label: 'Media brief', kind: 'main', whenStatuses: ['paid', 'queued', 'in_progress'], whenDeptsActive: true },
  // Right wing
  { id: 'provision', from: 'engineering', to: 'it', label: 'Provision', kind: 'main', whenStatuses: ['queued', 'in_progress'] },
  { id: 'scrub', from: 'it', to: 'security', label: 'Scrub', kind: 'main', whenStatuses: ['in_progress'] },
  { id: 'preflight', from: 'it', to: 'maintenance', label: 'Preflight', kind: 'support', whenStatuses: ['queued', 'in_progress'], whenDeptsActive: true },
  { id: 'line-ready', from: 'maintenance', to: 'production', label: 'Line ready', kind: 'main', whenStatuses: ['queued', 'in_progress'], whenDeptsActive: true },
  { id: 'edit-pm', from: 'maintenance', to: 'editing', label: 'Edit PM', kind: 'support', whenStatuses: ['in_progress'], whenDeptsActive: true },
  // Into the floor + gate
  { id: 'build', from: 'security', to: 'production', label: 'Build pack', kind: 'main', whenStatuses: ['in_progress'] },
  { id: 'research', from: 'rnd', to: 'production', label: 'Research in', kind: 'support', whenStatuses: ['in_progress'], whenDeptsActive: true },
  { id: 'counsel', from: 'production', to: 'legal', label: 'Counsel', kind: 'support', whenStatuses: ['in_progress', 'qa_review'], whenDeptsActive: true },
  { id: 'cut', from: 'production', to: 'editing', label: 'Cut', kind: 'main', whenStatuses: ['in_progress', 'qa_review'], whenDeptsActive: true },
  { id: 'media-cut', from: 'media', to: 'editing', label: 'Cut sheet', kind: 'main', whenStatuses: ['in_progress', 'qa_review'], whenDeptsActive: true },
  { id: 'assembly', from: 'editing', to: 'quality', label: 'Assembly', kind: 'main', whenStatuses: ['qa_review', 'in_progress'], whenDeptsActive: true },
  { id: 'thumb-cut', from: 'marketing', to: 'editing', label: 'Thumb cut', kind: 'support', whenStatuses: ['in_progress'], whenDeptsActive: true },
  { id: 'media-thumb', from: 'media', to: 'marketing', label: 'Thumbs', kind: 'support', whenStatuses: ['in_progress'], whenDeptsActive: true },
  { id: 'syndicate', from: 'media', to: 'growth', label: 'Syndicate', kind: 'support', whenStatuses: ['qa_review', 'in_progress'], whenDeptsActive: true },
  { id: 'qa', from: 'production', to: 'quality', label: 'QA gate', kind: 'main', whenStatuses: ['qa_review', 'in_progress'] },
  { id: 'pm-gate', from: 'pmo', to: 'quality', label: 'PM gate', kind: 'support', whenStatuses: ['qa_review', 'in_progress'], whenDeptsActive: true },
  { id: 'legal-qa', from: 'legal', to: 'quality', label: 'Clear', kind: 'support', whenStatuses: ['qa_review'], whenDeptsActive: true },
  { id: 'ship', from: 'quality', to: 'shipping', label: 'Ship', kind: 'main', whenStatuses: ['qa_review'] },
  { id: 'pack-dock', from: 'production', to: 'shipping', label: 'Pack dock', kind: 'main', whenStatuses: ['qa_review', 'in_progress'], whenDeptsActive: true },
  { id: 'media-ship', from: 'media', to: 'shipping', label: 'Media pack', kind: 'support', whenStatuses: ['qa_review'], whenDeptsActive: true },
  { id: 'dispatch', from: 'shipping', to: 'it', label: 'Dispatch', kind: 'main', whenStatuses: ['qa_review'], whenDeptsActive: true },
  { id: 'last-mile', from: 'shipping', to: 'growth', label: 'Last mile', kind: 'support', whenStatuses: ['qa_review'], whenDeptsActive: true },
  { id: 'kaizen', from: 'quality', to: 'lean', label: 'Kaizen', kind: 'support', whenStatuses: ['qa_review'], whenDeptsActive: true },
  { id: 'muda', from: 'lean', to: 'waste', label: 'Muda out', kind: 'support', whenStatuses: ['qa_review'], whenDeptsActive: true },
  { id: 'scrub-waste', from: 'production', to: 'waste', label: 'Scrap', kind: 'support', whenStatuses: ['in_progress', 'qa_review'], whenDeptsActive: true },
  { id: 'recycle', from: 'waste', to: 'rnd', label: 'Recycle', kind: 'support', whenStatuses: [], whenDeptsActive: true },
  { id: 'standard', from: 'lean', to: 'production', label: 'Standard work', kind: 'support', whenStatuses: [], whenDeptsActive: true },
  { id: 'pm-loop', from: 'lean', to: 'maintenance', label: 'PM loop', kind: 'support', whenStatuses: [], whenDeptsActive: true },
  { id: 'playbook', from: 'lean', to: 'engineering', label: 'Playbook', kind: 'support', whenStatuses: [], whenDeptsActive: true },
  { id: 'portfolio', from: 'pmo', to: 'growth', label: 'Portfolio', kind: 'support', whenStatuses: [], whenDeptsActive: true },
  { id: 'shorts', from: 'editing', to: 'growth', label: 'Shorts', kind: 'support', whenStatuses: [], whenDeptsActive: true },
]

function zoneCenter(id: string): { x: number; y: number; color: string } | null {
  const z = DEPARTMENT_META[id]
  if (!z) return null
  return { x: z.x + z.w / 2, y: z.y + z.h / 2, color: z.color }
}

function buildWorkflowFlows(input: {
  inFlightStatuses: string[]
  activeDepts: Set<string>
}): {
  id: string
  from: string
  to: string
  label: string
  kind: 'main' | 'support'
  active: boolean
  bottleneck: boolean
  color: string
  x1: number
  y1: number
  x2: number
  y2: number
}[] {
  const statusSet = new Set(input.inFlightStatuses)
  const anyJob = statusSet.size > 0

  return WORKFLOW_EDGES.flatMap((edge) => {
    const a = zoneCenter(edge.from)
    const b = zoneCenter(edge.to)
    if (!a || !b) return []

    const statusHit = edge.whenStatuses.some((s) => statusSet.has(s))
    const deptHit =
      Boolean(edge.whenDeptsActive) &&
      (input.activeDepts.has(edge.from) || input.activeDepts.has(edge.to))
    const active =
      edge.kind === 'main'
        ? anyJob && (statusHit || (edge.whenStatuses.length === 0 && deptHit))
        : deptHit || (anyJob && statusHit)

    // Pull endpoints slightly inward so arrows sit between zone edges, not under labels
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy) || 1
    const inset = 5.5
    const x1 = a.x + (dx / len) * inset
    const y1 = a.y + (dy / len) * inset
    const x2 = b.x - (dx / len) * inset
    const y2 = b.y - (dy / len) * inset

    return [
      {
        id: edge.id,
        from: edge.from,
        to: edge.to,
        label: edge.label,
        kind: edge.kind,
        active,
        bottleneck: false,
        color: a.color,
        x1,
        y1,
        x2,
        y2,
      },
    ]
  })
}

/** Primary fulfillment stage that owns each order status. */
function primaryStageForStatus(status: string): string | null {
  switch (status) {
    case 'paid':
      return 'finance'
    case 'queued':
      return 'pmo'
    case 'in_progress':
      return 'production'
    case 'qa_review':
      return 'quality'
    default:
      return null
  }
}

/** Secondary pressure points that often gate the same status. */
function pressureDeptsForStatus(status: string): string[] {
  switch (status) {
    case 'paid':
      return ['finance', 'executive']
    case 'queued':
      return ['pmo', 'people', 'production']
    case 'in_progress':
      return ['production', 'editing', 'media', 'security', 'engineering']
    case 'qa_review':
      return ['quality', 'legal', 'pmo', 'shipping']
    default:
      return []
  }
}

export type BottleneckSeverity = 'warning' | 'critical'

export interface FloorBottleneck {
  id: string
  departmentId: string
  departmentName: string
  severity: BottleneckSeverity
  reason: string
  queue: number
  utilization: number
  flowIds: string[]
}

function detectBottlenecks(input: {
  departments: { id: string; name: string; headcount: number; active: number }[]
  inFlight: { status: string; assignedWorkers: string[] }[]
  agents: { id: string; department: string; status: string; lastAction: string | null }[]
  flows: { id: string; from: string; to: string; kind: string; active: boolean }[]
}): FloorBottleneck[] {
  const queueByDept: Record<string, number> = {}
  for (const job of input.inFlight) {
    const primary = primaryStageForStatus(job.status)
    if (primary) queueByDept[primary] = (queueByDept[primary] ?? 0) + 1
    for (const dept of pressureDeptsForStatus(job.status)) {
      if (dept === primary) continue
      // Lighter secondary pressure so primary stage stays the loud signal
      queueByDept[dept] = (queueByDept[dept] ?? 0) + 0.35
    }
  }

  const recoveringByDept: Record<string, number> = {}
  for (const a of input.agents) {
    const hay = (a.lastAction || '').toLowerCase()
    if (hay.includes('fail') || hay.includes('recover') || hay.includes('stuck') || hay.includes('blocked')) {
      recoveringByDept[a.department] = (recoveringByDept[a.department] ?? 0) + 1
    }
  }

  const bottlenecks: FloorBottleneck[] = []

  for (const d of input.departments) {
    if (d.headcount === 0) continue
    const util = d.active / d.headcount
    const queue = queueByDept[d.id] ?? 0
    const recovering = recoveringByDept[d.id] ?? 0
    const starved =
      queue >= 1 &&
      d.active === 0 &&
      ['production', 'quality', 'pmo', 'finance', 'editing'].includes(d.id)

    let severity: BottleneckSeverity | null = null
    let reason = ''

    if (queue >= 3 && util >= 0.75) {
      severity = 'critical'
      reason = `${Math.round(queue)} jobs stacked · line at ${Math.round(util * 100)}%`
    } else if (starved) {
      severity = 'critical'
      reason = `${Math.ceil(queue)} job(s) waiting · nobody active on station`
    } else if (util >= 1 && queue >= 1) {
      severity = 'critical'
      reason = `Fully loaded with ${Math.ceil(queue)} job(s) in stage`
    } else if (queue >= 2) {
      severity = 'warning'
      reason = `${Math.ceil(queue)} jobs queued on this stage`
    } else if (util >= 0.8) {
      severity = 'warning'
      reason = `${d.active}/${d.headcount} busy — little spare capacity`
    } else if (recovering > 0 && queue >= 1) {
      severity = 'warning'
      reason = `Recovery load while ${Math.ceil(queue)} job(s) still in stage`
    }

    if (!severity) continue

    const flowIds = input.flows
      .filter((f) => f.to === d.id || (f.from === d.id && f.kind === 'main'))
      .filter((f) => f.active || queue >= 1)
      .map((f) => f.id)

    bottlenecks.push({
      id: `bn-${d.id}`,
      departmentId: d.id,
      departmentName: d.name,
      severity,
      reason,
      queue: Math.ceil(queue),
      utilization: Math.round(util * 100) / 100,
      flowIds,
    })
  }

  bottlenecks.sort((a, b) => {
    const sev = (s: BottleneckSeverity) => (s === 'critical' ? 2 : 1)
    return sev(b.severity) - sev(a.severity) || b.queue - a.queue || b.utilization - a.utilization
  })

  return bottlenecks
}

function hashOffset(id: string, salt: number): number {
  let h = salt
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return (h % 1000) / 1000
}

/** Roles that work at a station instead of open-floor wandering while on task. */
function needsWorkbench(role: string, department: string): boolean {
  const r = role.toLowerCase()
  if (r === 'ceo' || r.includes('cho')) return false
  if (
    department === 'production' ||
    department === 'engineering' ||
    department === 'it' ||
    department === 'quality' ||
    department === 'rnd' ||
    department === 'legal' ||
    department === 'finance' ||
    department === 'security' ||
    department === 'growth' ||
    department === 'marketing' ||
    department === 'media' ||
    department === 'editing' ||
    department === 'maintenance' ||
    department === 'waste' ||
    department === 'shipping' ||
    department === 'people' ||
    department === 'training' ||
    department === 'lean' ||
    department === 'pmo'
  )
    return true
  return (
    r.includes('engineer') ||
    r.includes('worker') ||
    r.includes('analyst') ||
    r.includes('inspector') ||
    r.includes('research') ||
    r.includes('shipping') ||
    r.includes('media') ||
    r.includes('train') ||
    r.includes('counsel') ||
    r.includes('admin') ||
    r.includes('lead') ||
    r.includes('manager') ||
    r.includes('ciso') ||
    r.includes('cto') ||
    r.includes('cfo') ||
    r.includes('lean') ||
    r.includes('5s') ||
    r.includes('program') ||
    r.includes('project') ||
    r.includes('marketing') ||
    r.includes('cyber') ||
    r.includes('edit') ||
    r.includes('maintenance') ||
    r.includes('maint') ||
    r.includes('waste')
  )
}

function benchStyleFor(department: string, role: string): string {
  const r = role.toLowerCase()
  if (department === 'shipping' || r.includes('shipping') || r.includes('dispatch') || r.includes('manifest'))
    return 'shipping'
  if (department === 'waste' || r.includes('waste') || r.includes('scrap') || r.includes('recycle'))
    return 'waste'
  if (department === 'maintenance' || r.includes('maintenance') || r.includes('maint')) return 'maintenance'
  if (
    department === 'production' ||
    r.includes('production') ||
    r.includes('floor') ||
    r.includes('manufacturing')
  )
    return 'production'
  if (department === 'rnd' || r.includes('research')) return 'lab'
  if (department === 'engineering' || department === 'it' || r.includes('engineer') || r.includes('systems'))
    return 'code'
  if (department === 'quality' || r.includes('qa') || r.includes('quality')) return 'qa'
  if (department === 'legal' || r.includes('counsel')) return 'legal'
  if (department === 'finance' || r.includes('cfo') || r.includes('finance')) return 'finance'
  if (department === 'security' || r.includes('security') || r.includes('ciso')) return 'security'
  if (department === 'marketing' || r.includes('marketing')) return 'marketing'
  if (department === 'media' || r.includes('media')) return 'media'
  if (department === 'training' || r.includes('train') || r.includes('coach') || r.includes('academy'))
    return 'training'
  if (department === 'editing' || r.includes('edit')) return 'editing'
  if (department === 'growth') return 'growth'
  if (department === 'lean' || r.includes('lean') || r.includes('5s') || r.includes('kaizen')) return 'lean'
  if (department === 'pmo' || r.includes('project') || r.includes('program')) return 'pmo'
  return 'desk'
}

export type AgentMood =
  | 'calm'
  | 'focused'
  | 'happy'
  | 'proud'
  | 'tense'
  | 'curious'
  | 'tired'

/** Map ops state → a readable face mood for the floor sprites. */
function inferMood(input: {
  status: string
  activity: string
  lastAction: string | null
  currentOrderId: string | null
  jobsCompleted: number
}): AgentMood {
  const status = input.status
  const hay = `${input.activity} ${input.lastAction ?? ''}`.toLowerCase()

  if (
    hay.includes('fail') ||
    hay.includes('recover') ||
    hay.includes('stuck') ||
    hay.includes('blocked') ||
    hay.includes('incident')
  ) {
    return 'tense'
  }
  if (status === 'reviewing') return 'tense'
  if (status === 'meeting' || status === 'hiring') return 'curious'
  if (['working', 'producing', 'scripting', 'editing'].includes(status)) return 'focused'
  if (
    hay.includes('promoted') ||
    hay.includes('promotion') ||
    hay.includes('complete') ||
    hay.includes('delivered') ||
    hay.includes('sponsored') ||
    hay.includes('cleared') ||
    hay.includes('shipped') ||
    hay.includes('coached') ||
    hay.includes('trained')
  ) {
    return input.jobsCompleted > 0 || hay.includes('promoted') || hay.includes('coached')
      ? 'proud'
      : 'happy'
  }
  if (hay.includes('coaching') || hay.includes('training') || hay.includes('drill')) {
    return 'curious'
  }
  if (status === 'idle' && !input.currentOrderId) {
    // Long-tenured idle bots look a touch tired; fresh ones stay calm.
    return input.jobsCompleted >= 8 ? 'tired' : 'calm'
  }
  if (status === 'idle') return 'calm'
  return 'focused'
}

function inferWorkVisual(input: {
  department: string
  role: string
  status: string
  activity: string
  productName?: string
}): { kind: string; title: string } {
  const hay = `${input.activity} ${input.role} ${input.productName || ''} ${input.department}`.toLowerCase()
  const product = input.productName?.replace(/^HELIX\s+/i, '') || ''

  if (input.status === 'meeting') return { kind: 'meeting', title: 'Leadership sync' }
  if (
    hay.includes('edit') ||
    hay.includes('b-roll') ||
    hay.includes('caption burn') ||
    hay.includes('cutdown') ||
    hay.includes('assembly cut') ||
    hay.includes('nle') ||
    input.department === 'editing'
  )
    return { kind: 'edit', title: product ? `Edit: ${product}` : 'Timeline cut' }
  if (
    hay.includes('media agent') ||
    hay.includes('media kit') ||
    hay.includes('run-of-show') ||
    hay.includes('platform cut') ||
    hay.includes('media desk') ||
    input.department === 'media'
  )
    return { kind: 'media', title: product ? `Media: ${product}` : 'Media run-of-show' }
  if (hay.includes('youtube') || hay.includes('vo brief') || hay.includes('thumb') || hay.includes('video pack'))
    return { kind: 'youtube', title: product || 'Faceless video kit' }
  if (
    hay.includes('tiktok') ||
    hay.includes('reel') ||
    hay.includes('shorts') ||
    hay.includes('syndicat') ||
    hay.includes('distribut') ||
    hay.includes('social')
  )
    return { kind: 'social', title: product || 'Social native cut' }
  if (hay.includes('counsel') || hay.includes('legal') || hay.includes('compliance'))
    return { kind: 'legal', title: product || 'Contract / policy pack' }
  if (
    hay.includes('security') ||
    hay.includes('pii') ||
    hay.includes('scrub') ||
    hay.includes('ciso') ||
    hay.includes('cyber') ||
    hay.includes('threat')
  )
    return { kind: 'security', title: hay.includes('cyber') ? 'Cyber clearance' : 'Outbound security scrub' }
  if (hay.includes('qa') || hay.includes('quality') || hay.includes('inspect'))
    return { kind: 'qa', title: product ? `QA: ${product}` : 'Quality gate' }
  if (
    hay.includes('training') ||
    hay.includes('coach') ||
    hay.includes('drill') ||
    hay.includes('academy') ||
    hay.includes('curriculum') ||
    input.department === 'training'
  )
    return {
      kind: 'training',
      title: hay.includes('drill') ? 'Drill block' : product ? `Coach: ${product}` : 'Coaching session',
    }
  if (
    hay.includes('lean') ||
    hay.includes('5s') ||
    hay.includes('kaizen') ||
    hay.includes('muda') ||
    hay.includes('gemba') ||
    hay.includes('standard work') ||
    input.department === 'lean'
  )
    return { kind: 'lean', title: product ? `5S: ${product}` : 'Lean / 5S audit' }
  if (
    hay.includes('project manager') ||
    hay.includes('program manager') ||
    hay.includes('portfolio') ||
    hay.includes('timeline') ||
    hay.includes('blocker') ||
    hay.includes('kickoff') ||
    hay.includes('intake') ||
    input.department === 'pmo'
  )
    return {
      kind: 'pmo',
      title: hay.includes('program') || hay.includes('portfolio')
        ? 'Program cadence'
        : product
          ? `PM: ${product}`
          : 'Project plan',
    }
  if (
    hay.includes('marketing') ||
    hay.includes('campaign') ||
    hay.includes('messaging') ||
    hay.includes('positioning') ||
    hay.includes('brand') ||
    input.department === 'marketing'
  )
    return { kind: 'marketing', title: product ? `Campaign: ${product}` : 'Offer creative' }
  if (hay.includes('research') || hay.includes('hypothesis') || input.department === 'rnd')
    return { kind: 'research', title: product || 'Market research brief' }
  if (hay.includes('finance') || hay.includes('cash') || hay.includes('cfo') || hay.includes('ledger'))
    return { kind: 'finance', title: 'Unit economics' }
  if (
    hay.includes('refactor') ||
    hay.includes('improving helix') ||
    hay.includes('code improve') ||
    hay.includes('tech-debt') ||
    hay.includes('hardening')
  )
    return { kind: 'code', title: product ? `Refactor: ${product}` : 'Code improve pass' }
  if (
    hay.includes('engineer') ||
    hay.includes('api') ||
    hay.includes('code') ||
    hay.includes('sandbox') ||
    hay.includes('cluster') ||
    input.department === 'it'
  )
    return { kind: 'code', title: product || 'Systems / tooling' }
  if (
    hay.includes('shipping') ||
    hay.includes('dispatch') ||
    hay.includes('manifest') ||
    hay.includes('labeling') ||
    hay.includes('last mile') ||
    hay.includes('dock') ||
    input.department === 'shipping'
  )
    return { kind: 'shipping', title: product ? `Ship: ${product}` : 'Dispatch pack' }
  if (
    hay.includes('waste') ||
    hay.includes('muda') ||
    hay.includes('scrap') ||
    hay.includes('purge') ||
    hay.includes('recycle') ||
    hay.includes('compost') ||
    input.department === 'waste'
  )
    return { kind: 'waste', title: product ? `Sweep: ${product}` : 'Waste sweep' }
  if (
    hay.includes('maintenance') ||
    hay.includes('preflight') ||
    hay.includes('preventive') ||
    hay.includes('station pm') ||
    hay.includes('tooling check') ||
    input.department === 'maintenance'
  )
    return { kind: 'maintenance', title: product ? `PM: ${product}` : 'Line preflight' }
  if (
    hay.includes('manufacturing') ||
    hay.includes('line setup') ||
    hay.includes('cycle-time') ||
    hay.includes('process routing') ||
    hay.includes('station balance')
  )
    return { kind: 'content', title: product ? `Line: ${product}` : 'Line setup' }
  if (
    hay.includes('content') ||
    hay.includes('article') ||
    hay.includes('draft') ||
    hay.includes('sprint') ||
    hay.includes('production')
  )
    return { kind: 'content', title: product || 'Content draft' }
  if (input.status === 'idle') return { kind: 'idle', title: 'Standing by' }
  if (input.department === 'lean') return { kind: 'lean', title: 'Sustaining 5S' }
  if (input.department === 'pmo') return { kind: 'pmo', title: 'Delivery office' }
  if (input.department === 'marketing') return { kind: 'marketing', title: 'Campaign studio' }
  if (input.department === 'media') return { kind: 'media', title: 'Media desk standby' }
  if (input.department === 'editing') return { kind: 'edit', title: 'Edit bay standby' }
  if (input.department === 'maintenance') return { kind: 'maintenance', title: 'Preventive ready' }
  if (input.department === 'shipping') return { kind: 'shipping', title: 'Dock standby' }
  if (input.department === 'waste') return { kind: 'waste', title: 'Muda watch' }
  if (input.department === 'training') return { kind: 'training', title: 'Academy standby' }
  if (input.department === 'production' || input.department === 'growth')
    return { kind: 'content', title: product || 'Content work' }
  return { kind: 'idle', title: input.activity.slice(0, 42) || 'Standing by' }
}

export function getFloorSnapshot() {
  const workers = listWorkers() as {
    id: string
    name: string
    role: string
    department: string
    status: string
    currentOrderId: string | null
    focus: string
    lastAction: string | null
    updatedAt: string | null
    jobsCompleted: number
    revenueAttributedCents: number
    baseRole?: string
    level?: number
    promotedAt?: string | null
  }[]

  const byDept: Record<string, typeof workers> = {}
  for (const w of workers) {
    ;(byDept[w.department] ??= []).push(w)
  }

  const activeOrderIds = [
    ...new Set(workers.map((w) => w.currentOrderId).filter(Boolean) as string[]),
  ]
  const orderMap = new Map<
    string,
    {
      id: string
      productName: string
      customerName: string
      status: string
      amountDisplay: string
    }
  >()

  if (activeOrderIds.length) {
    const placeholders = activeOrderIds.map(() => '?').join(',')
    const rows = db
      .prepare(
        `SELECT id, product_id, customer_name, status, amount_cents
         FROM orders WHERE id IN (${placeholders})`,
      )
      .all(...activeOrderIds) as {
      id: string
      product_id: string
      customer_name: string
      status: string
      amount_cents: number
    }[]
    for (const r of rows) {
      orderMap.set(r.id, {
        id: r.id,
        productName: getProduct(r.product_id)?.name ?? r.product_id,
        customerName: r.customer_name,
        status: r.status,
        amountDisplay: formatUsd(r.amount_cents),
      })
    }
  }

  const inFlight = db
    .prepare(
      `SELECT id, product_id as productId, customer_name as customerName, status,
              amount_cents as amountCents, assigned_workers as assignedWorkers, work_log as workLog
       FROM orders
       WHERE status IN ('paid', 'queued', 'in_progress', 'qa_review')
       ORDER BY COALESCE(paid_at, created_at) ASC`,
    )
    .all()
    .map((o: Record<string, unknown>) => ({
      id: o.id as string,
      productName: getProduct(String(o.productId))?.name,
      customerName: o.customerName as string,
      status: o.status as string,
      amountDisplay: formatUsd(Number(o.amountCents)),
      assignedWorkers: parseJson<string[]>(String(o.assignedWorkers || '[]'), []),
      recentActions: parseJson<{ workerName: string; action: string; ts: string }[]>(
        String(o.workLog || '[]'),
        [],
      ).slice(-4),
    }))

  const events = db
    .prepare(
      `SELECT id, ts, kind, actor, message, order_id as orderId
       FROM events ORDER BY ts DESC LIMIT 40`,
    )
    .all()

  const now = Date.now() / 1000
  const benches: {
    id: string
    agentId: string
    department: string
    style: string
    color: string
    label: string
    x: number
    y: number
    occupied: boolean
  }[] = []

  // Stable bench slots per department for anyone who needs a station
  const benchIndexByDept: Record<string, number> = {}

  const agents = workers.map((w, idx) => {
    const zone = DEPARTMENT_META[w.department] ?? {
      name: w.department,
      color: '#888',
      x: 40,
      y: 40,
      w: 20,
      h: 20,
    }
    const peers = byDept[w.department] ?? [w]
    const peerIndex = peers.findIndex((p) => p.id === w.id)
    const wantsBench = needsWorkbench(w.role, w.department)
    const atBenchStatuses = ['working', 'reviewing', 'producing', 'scripting', 'hiring', 'editing']
    const seated = wantsBench && atBenchStatuses.includes(w.status)
    const meeting = w.status === 'meeting'
    const idleNoWork = w.status === 'idle' && !w.currentOrderId

    // Zone-stage layout (% inside the stage under the title chrome).
    const padL = 14
    const padR = 14
    // Extra top pad keeps speech bubbles under the department title chrome
    const padT = 28
    const padB = 14
    const innerW = 100 - padL - padR
    const innerH = 100 - padT - padB

    const benchPeers = peers.filter((p) => needsWorkbench(p.role, p.department))
    const slotCount = Math.max(benchPeers.length || peers.length, 1)
    const cols = Math.min(slotCount, slotCount <= 2 ? slotCount : slotCount <= 4 ? 2 : 3)
    const rows = Math.max(1, Math.ceil(slotCount / cols))

    let benchX = 50
    let benchY = 58
    let benchStyle = 'desk'
    if (wantsBench) {
      const slot = benchIndexByDept[w.department] ?? 0
      benchIndexByDept[w.department] = slot + 1
      const row = Math.floor(slot / cols)
      const col = slot % cols
      benchX = padL + (cols === 1 ? innerW / 2 : (col / Math.max(cols - 1, 1)) * innerW)
      benchY = padT + (rows === 1 ? innerH * 0.45 : (row / Math.max(rows - 1, 1)) * innerH * 0.7)
      benchStyle = benchStyleFor(w.department, w.role)
      benches.push({
        id: `bench-${w.id}`,
        agentId: w.id,
        department: w.department,
        style: benchStyle,
        color: zone.color,
        label: w.name.split(/[,\s]/)[0] ?? 'Bench',
        x: benchX,
        y: benchY,
        occupied: seated && !meeting,
      })
    }

    const homeCols = Math.min(peers.length, peers.length <= 2 ? peers.length : 2)
    const homeRows = Math.max(1, Math.ceil(peers.length / homeCols))
    const homeRow = Math.floor(peerIndex / homeCols)
    const homeCol = peerIndex % homeCols
    const homeX =
      padL + (homeCols === 1 ? innerW / 2 : (homeCol / Math.max(homeCols - 1, 1)) * innerW)
    const homeY =
      padT +
      (homeRows === 1 ? innerH * 0.55 : (homeRow / Math.max(homeRows - 1, 1)) * innerH * 0.75)

    const active = [
      'working',
      'reviewing',
      'hiring',
      'meeting',
      'producing',
      'scripting',
      'editing',
    ].includes(w.status)
    const phase = hashOffset(w.id, 11) * Math.PI * 2
    let x: number
    let y: number
    let facing: 'left' | 'right'
    let moving: boolean

    const clampLocal = (lx: number, ly: number) => ({
      x: Math.min(100 - padR, Math.max(padL, lx)),
      y: Math.min(100 - padB, Math.max(padT, ly)),
    })

    if (idleNoWork) {
      // Park a bit lower in the stage so speech bubbles above heads stay readable
      const parked = clampLocal(
        wantsBench ? benchX - 8 : homeX,
        wantsBench ? Math.min(100 - padB, benchY + 16) : Math.min(100 - padB, homeY + 8),
      )
      x = parked.x
      y = parked.y
      facing = 'right'
      moving = false
    } else if (seated && !meeting) {
      const sway = Math.sin(now * 0.9 + phase) * 1.2
      const docked = clampLocal(benchX + sway, benchY + 10)
      x = docked.x
      y = docked.y
      facing = 'right'
      moving = false
    } else {
      const speed = 0.55 + hashOffset(w.id, 13) * 0.45
      const ampX = Math.min(innerW * 0.12, 6)
      const ampY = Math.min(innerH * 0.1, 4)
      const wanderX = Math.sin(now * speed + phase) * ampX
      const wanderY = Math.cos(now * speed * 0.85 + phase * 1.3) * ampY
      const walked = clampLocal(homeX + wanderX, homeY + wanderY)
      x = walked.x
      y = walked.y
      facing = Math.cos(now * speed + phase) >= 0 ? 'right' : 'left'
      moving = true
    }

    const order = w.currentOrderId ? orderMap.get(w.currentOrderId) : null
    const skinTone = '#ffdbac'
    const activity =
      w.status === 'idle' ? w.lastAction || w.focus : w.focus || w.lastAction || 'Working'
    const work = inferWorkVisual({
      department: w.department,
      role: w.role,
      status: w.status,
      activity,
      productName: order?.productName,
    })
    const mood = inferMood({
      status: w.status,
      activity,
      lastAction: w.lastAction,
      currentOrderId: w.currentOrderId,
      jobsCompleted: w.jobsCompleted,
    })

    const level = w.level ?? 0
    return {
      ...w,
      departmentName: zone.name,
      color: OUTFIT_BY_ID.get(w.id) ?? zone.color,
      x,
      y,
      facing,
      skinTone,
      mood,
      level,
      baseRole: w.baseRole ?? w.role,
      promoted: level > 0,
      promotedAt: w.promotedAt ?? null,
      moving,
      atWorkbench: seated && !meeting,
      needsWorkbench: wantsBench,
      benchStyle,
      revenueDisplay: formatUsd(w.revenueAttributedCents),
      currentOrder: order,
      activity,
      workKind: work.kind,
      workTitle: work.title,
      pulse: active,
      sortKey: `${w.department}-${idx}`,
    }
  })

  const departmentsBase = Object.entries(DEPARTMENT_META).map(([id, meta]) => ({
    id,
    ...meta,
    headcount: (byDept[id] ?? []).length,
    active: (byDept[id] ?? []).filter((w) => w.status !== 'idle').length,
  }))

  const activeDepts = new Set(
    departmentsBase.filter((d) => d.active > 0).map((d) => d.id),
  )
  const flows = buildWorkflowFlows({
    inFlightStatuses: inFlight.map((o) => o.status),
    activeDepts,
  })

  const bottlenecks = detectBottlenecks({
    departments: departmentsBase,
    inFlight,
    agents: workers.map((w) => ({
      id: w.id,
      department: w.department,
      status: w.status,
      lastAction: w.lastAction,
    })),
    flows,
  })

  const bottleneckByDept = new Map(bottlenecks.map((b) => [b.departmentId, b]))
  const bottleneckFlowIds = new Set(bottlenecks.flatMap((b) => b.flowIds))

  for (const f of flows) {
    f.bottleneck = bottleneckFlowIds.has(f.id)
  }

  const departments = departmentsBase.map((d) => {
    const bn = bottleneckByDept.get(d.id)
    return {
      ...d,
      bottleneck: Boolean(bn),
      bottleneckSeverity: bn?.severity ?? null,
      bottleneckReason: bn?.reason ?? null,
    }
  })

  const lean = getLeanSnapshot()
  const promotions = getPromotionBoard(8)
  const recentPromos = listRecentPromotions(8)
  const training = getTrainingBoard(8)

  return {
    ts: new Date().toISOString(),
    company: 'HELIX',
    stakeholder: 'Erik',
    metrics: {
      headcount: agents.length,
      activeAgents: agents.filter((a) => a.status !== 'idle').length,
      inFlightOrders: inFlight.length,
      workbenches: benches.length,
      activeFlows: flows.filter((f) => f.active).length,
      bottlenecks: bottlenecks.length,
      criticalBottlenecks: bottlenecks.filter((b) => b.severity === 'critical').length,
      leanSpeedGainPct: lean.speedGainPct,
      leanLevel: lean.level,
      promotions: recentPromos.length,
      promotedHeadcount: agents.filter((a) => (a.level ?? 0) > 0).length,
      trainingSessions: training.recent.length,
    },
    lean,
    promotions,
    training,
    departments,
    bottlenecks,
    flows,
    benches,
    agents,
    inFlight,
    events,
  }
}
