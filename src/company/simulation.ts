import { AUTOMATION_AREAS } from './automations'
import { INITIAL_ROSTER, normalizeRoster } from './roster'
import type {
  ActivityEvent,
  Agent,
  AgentStatus,
  AutomationArea,
  CompanyState,
  DepartmentId,
} from './types'

const STATUSES: AgentStatus[] = ['idle', 'working', 'reviewing', 'blocked', 'meeting', 'hiring']

const FOCUS_POOL: Record<DepartmentId, string[]> = {
  executive: [
    'Briefing stakeholder on runway',
    'Prioritizing automation bets',
    'Resolving cross-dept blockers',
    'Setting weekly OKRs',
  ],
  security: [
    'Threat hunt on edge traffic',
    'Rotating bot credentials',
    'Reviewing anomalous API calls',
    'Hardening production sandboxes',
  ],
  production: [
    'Clearing Line A backlog',
    'Packaging client deliverables',
    'Retuning takt time',
    'Handing lots to Quality Gate',
  ],
  rnd: [
    'Running pricing experiment',
    'Prototyping new SKU',
    'Evaluating competitor signal',
    'Filing invention notes',
  ],
  quality: [
    'Sampling outbound packs',
    'Closing defect tickets',
    'Updating release checklist',
    'Auditing automation accuracy',
  ],
  engineering: [
    'Shipping orchestrator PR',
    'Fixing integration flake',
    'Improving agent tooling APIs',
    'Load-testing Support Autopilot',
  ],
  it: [
    'Patching cluster nodes',
    'Provisioning R&D sandbox',
    'Monitoring agent uptime',
    'Backing up knowledge stores',
  ],
  people: [
    'Screening candidate bots',
    'Updating capacity plan',
    'Onboarding new hire',
    'Calibrating role scorecards',
  ],
  finance: [
    'Updating cash forecast',
    'Checking unit margins',
    'Flagging burn anomalies',
    'Pricing experiment analysis',
  ],
  growth: [
    'Packaging offer pages',
    'Qualifying inbound demand',
    'Forecasting MRR lift',
    'Running acquisition tests',
  ],
}

const HIRE_CANDIDATES: Omit<Agent, 'id' | 'x' | 'y' | 'status' | 'focus' | 'mood' | 'efficiency'>[] =
  [
    {
      name: 'Vector',
      role: 'Software Engineer',
      department: 'engineering',
      outputPerTick: 4,
      reportsTo: 'eng-01',
      hiredByStaff: true,
    },
    {
      name: 'Quill',
      role: 'Production Worker',
      department: 'production',
      outputPerTick: 5,
      reportsTo: 'floor-01',
      hiredByStaff: true,
    },
    {
      name: 'Axiom',
      role: 'Researcher',
      department: 'rnd',
      outputPerTick: 2,
      reportsTo: 'rnd-01',
      hiredByStaff: true,
    },
    {
      name: 'Bastion',
      role: 'Security Analyst',
      department: 'security',
      outputPerTick: 2,
      reportsTo: 'ciso-01',
      hiredByStaff: true,
    },
    {
      name: 'Prism',
      role: 'Quality Inspector',
      department: 'quality',
      outputPerTick: 3,
      reportsTo: 'qa-01',
      hiredByStaff: true,
    },
    {
      name: 'Beacon',
      role: 'Revenue Analyst',
      department: 'growth',
      outputPerTick: 2,
      reportsTo: 'growth-01',
      hiredByStaff: true,
    },
  ]

let eventSeq = 0
let hireSeq = 0

function uid(prefix: string) {
  eventSeq += 1
  return `${prefix}-${Date.now()}-${eventSeq}`
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

function deptAnchor(dept: DepartmentId): { x: number; y: number } {
  const map: Record<DepartmentId, { x: number; y: number }> = {
    executive: { x: 28, y: 18 },
    security: { x: 82, y: 22 },
    production: { x: 22, y: 58 },
    rnd: { x: 54, y: 54 },
    quality: { x: 76, y: 56 },
    engineering: { x: 46, y: 82 },
    it: { x: 88, y: 84 },
    people: { x: 12, y: 78 },
    finance: { x: 10, y: 32 },
    growth: { x: 92, y: 48 },
  }
  return map[dept]
}

function makeEvent(
  agent: Agent,
  message: string,
  kind: ActivityEvent['kind'],
): ActivityEvent {
  return {
    id: uid('evt'),
    ts: Date.now(),
    agentId: agent.id,
    agentName: agent.name,
    department: agent.department,
    message,
    kind,
  }
}

export function createInitialState(): CompanyState {
  return {
    tick: 0,
    running: true,
    cash: 125000,
    revenueRate: 420,
    burnRate: 310,
    qualityScore: 86,
    securityPosture: 91,
    backlog: 48,
    ideasPipeline: 12,
    agents: normalizeRoster(INITIAL_ROSTER),
    events: [
      {
        id: 'evt-boot',
        ts: Date.now(),
        agentId: 'ceo-01',
        agentName: 'Aria Voss',
        department: 'executive',
        message:
          'Company online. Stakeholder has sole equity. Staff will expand headcount as capacity requires.',
        kind: 'decision',
      },
      {
        id: 'evt-cfo',
        ts: Date.now(),
        agentId: 'cfo-01',
        agentName: 'Miles Chen',
        department: 'executive',
        message:
          'Five automation income streams modeled. Combined target ~$101k MRR at full automation.',
        kind: 'revenue',
      },
    ],
    automations: AUTOMATION_AREAS.map((a) => ({ ...a })),
    stakeholderNotes: [
      'You are the sole stakeholder. Approve capital, set risk appetite, and watch the floor.',
      'Staff (CEO/CHO) may hire additional bots when backlog or security load rises.',
    ],
  }
}

function advanceAgent(agent: Agent, state: CompanyState): { agent: Agent; event?: ActivityEvent } {
  let status = agent.status
  let focus = agent.focus
  let mood = agent.mood
  let efficiency = agent.efficiency
  let event: ActivityEvent | undefined

  // Occasional status transitions
  if (Math.random() < 0.35) {
    if (agent.role === 'CHO' && state.backlog > 55 && Math.random() < 0.4) {
      status = 'hiring'
      focus = 'Opening reqs for overloaded departments'
    } else if (agent.department === 'security' && state.securityPosture < 88) {
      status = 'working'
      focus = pick(FOCUS_POOL.security)
    } else if (agent.department === 'quality' && state.qualityScore < 85) {
      status = 'reviewing'
      focus = pick(FOCUS_POOL.quality)
    } else {
      status = pick(STATUSES.filter((s) => s !== 'hiring' || agent.role === 'CHO'))
      focus = pick(FOCUS_POOL[agent.department])
    }
  }

  // Drift position slightly within department zone
  const anchor = deptAnchor(agent.department)
  const x = clamp(agent.x + (Math.random() - 0.5) * 3, anchor.x - 14, anchor.x + 14)
  const y = clamp(agent.y + (Math.random() - 0.5) * 3, anchor.y - 12, anchor.y + 12)

  mood = clamp(mood + (status === 'blocked' ? -0.02 : 0.01) + (Math.random() - 0.5) * 0.02, 0.4, 1)
  efficiency = clamp(
    efficiency + (status === 'working' ? 0.005 : -0.002) + (Math.random() - 0.5) * 0.01,
    0.55,
    0.98,
  )

  if (Math.random() < 0.22) {
    const kind: ActivityEvent['kind'] =
      agent.department === 'security'
        ? 'security'
        : agent.department === 'quality'
          ? 'quality'
          : agent.department === 'rnd'
            ? 'research'
            : agent.department === 'growth' || agent.department === 'finance'
              ? 'revenue'
              : status === 'hiring'
                ? 'hire'
                : 'work'
    event = makeEvent(agent, `${focus}`, kind)
  }

  return {
    agent: { ...agent, status, focus, mood, efficiency, x, y },
    event,
  }
}

function maybeHire(state: CompanyState): { agents: Agent[]; event?: ActivityEvent } {
  const cho = state.agents.find((a) => a.role === 'CHO')
  if (!cho || cho.status !== 'hiring') return { agents: state.agents }
  if (state.agents.length >= 40) return { agents: state.agents }
  if (state.backlog < 50 && state.securityPosture > 85 && Math.random() > 0.15) {
    return { agents: state.agents }
  }
  if (Math.random() > 0.25) return { agents: state.agents }

  const usedNames = new Set(state.agents.map((a) => a.name))
  const candidate = HIRE_CANDIDATES.find((c) => !usedNames.has(c.name)) ?? {
    ...pick(HIRE_CANDIDATES),
    name: `${pick(HIRE_CANDIDATES).name}-${++hireSeq}`,
  }

  const anchor = deptAnchor(candidate.department)
  const hired: Agent = {
    ...candidate,
    id: uid('hire'),
    status: 'working',
    focus: `Onboarding into ${candidate.department}`,
    mood: 0.85,
    efficiency: 0.8 + Math.random() * 0.1,
    x: clamp(anchor.x + (Math.random() - 0.5) * 10, 4, 96),
    y: clamp(anchor.y + (Math.random() - 0.5) * 10, 8, 92),
  }

  return {
    agents: [...state.agents, hired],
    event: makeEvent(
      cho,
      `Hired ${hired.name} (${hired.role}) for ${hired.department} — capacity response.`,
      'hire',
    ),
  }
}

function advanceAutomations(autos: AutomationArea[], state: CompanyState): AutomationArea[] {
  return autos.map((a) => {
    const owners = state.agents.filter((ag) => ag.department === a.ownerDept)
    const working = owners.filter((o) => o.status === 'working' || o.status === 'reviewing').length
    const bump = working * 0.04 + (a.status === 'piloting' || a.status === 'scaling' ? 0.05 : 0.02)
    let automationLevel = clamp(a.automationLevel + bump * (0.5 + Math.random() * 0.5), 0, 100)
    let status = a.status
    if (automationLevel > 85) status = 'scaling'
    else if (automationLevel > 55) status = 'piloting'
    else if (automationLevel > 20) status = 'building'
    else status = 'proposed'
    return { ...a, automationLevel, status }
  })
}

export function tickCompany(state: CompanyState): CompanyState {
  if (!state.running) return state

  const nextAgents: Agent[] = []
  const newEvents: ActivityEvent[] = []

  for (const agent of state.agents) {
    const { agent: updated, event } = advanceAgent(agent, state)
    nextAgents.push(updated)
    if (event) newEvents.push(event)
  }

  const hireResult = maybeHire({ ...state, agents: nextAgents })
  const agents = hireResult.agents
  if (hireResult.event) newEvents.push(hireResult.event)

  const workingCount = agents.filter((a) => a.status === 'working').length
  const blockedCount = agents.filter((a) => a.status === 'blocked').length
  const qaCount = agents.filter((a) => a.department === 'quality' && a.status !== 'idle').length
  const secCount = agents.filter((a) => a.department === 'security' && a.status === 'working').length

  const automations = advanceAutomations(state.automations, { ...state, agents })
  const automationRevenue = automations.reduce(
    (sum, a) => sum + (a.projectedMonthly * a.automationLevel) / 100 / 30 / 24,
    0,
  )

  const revenueRate = clamp(280 + workingCount * 12 + automationRevenue, 100, 2500)
  const burnRate = clamp(180 + agents.length * 6.5 + blockedCount * 8, 120, 1800)
  const cash = state.cash + (revenueRate - burnRate)
  const backlog = clamp(
    state.backlog + blockedCount * 1.2 - workingCount * 0.55 + Math.random() * 2,
    5,
    120,
  )
  const qualityScore = clamp(
    state.qualityScore + qaCount * 0.15 - blockedCount * 0.2 + (Math.random() - 0.5),
    55,
    99,
  )
  const securityPosture = clamp(
    state.securityPosture + secCount * 0.12 - Math.random() * 0.4,
    60,
    99,
  )
  const ideasPipeline = clamp(
    state.ideasPipeline +
      agents.filter((a) => a.department === 'rnd' && a.status === 'working').length * 0.2 -
      0.1,
    0,
    40,
  )

  // Occasional executive note to stakeholder
  if (state.tick > 0 && state.tick % 14 === 0) {
    const ceo = agents.find((a) => a.role === 'CEO')
    if (ceo) {
      const top = [...automations].sort((a, b) => b.automationLevel - a.automationLevel)[0]
      newEvents.push(
        makeEvent(
          ceo,
          `Stakeholder update: ${top.title} at ${top.automationLevel.toFixed(0)}% automation. Cash $${Math.round(cash).toLocaleString()}.`,
          'decision',
        ),
      )
    }
  }

  return {
    ...state,
    tick: state.tick + 1,
    agents,
    events: [...newEvents, ...state.events].slice(0, 80),
    automations,
    cash,
    revenueRate,
    burnRate,
    backlog,
    qualityScore,
    securityPosture,
    ideasPipeline,
  }
}
