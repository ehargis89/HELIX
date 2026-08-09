export type DepartmentId =
  | 'executive'
  | 'security'
  | 'production'
  | 'rnd'
  | 'quality'
  | 'engineering'
  | 'it'
  | 'people'
  | 'finance'
  | 'growth'

export type AgentStatus = 'idle' | 'working' | 'reviewing' | 'blocked' | 'meeting' | 'hiring'

export type AgentRole =
  | 'CEO'
  | 'CFO'
  | 'CTO'
  | 'CHO'
  | 'CISO'
  | 'Security Analyst'
  | 'Floor Lead'
  | 'Production Worker'
  | 'R&D Lead'
  | 'Researcher'
  | 'QA Lead'
  | 'Quality Inspector'
  | 'Eng Manager'
  | 'Software Engineer'
  | 'IT Lead'
  | 'Systems Admin'
  | 'People Ops'
  | 'Finance Ops'
  | 'Growth Lead'
  | 'Revenue Analyst'

export interface Agent {
  id: string
  name: string
  role: AgentRole
  department: DepartmentId
  status: AgentStatus
  focus: string
  outputPerTick: number
  efficiency: number
  mood: number
  x: number
  y: number
  reportsTo?: string
  hiredByStaff: boolean
}

export interface Department {
  id: DepartmentId
  name: string
  brief: string
  color: string
}

export interface ActivityEvent {
  id: string
  ts: number
  agentId: string
  agentName: string
  department: DepartmentId
  message: string
  kind: 'work' | 'decision' | 'hire' | 'quality' | 'security' | 'revenue' | 'research'
}

export interface AutomationArea {
  id: string
  title: string
  problem: string
  product: string
  incomeModel: string
  projectedMonthly: number
  automationLevel: number
  ownerDept: DepartmentId
  status: 'proposed' | 'building' | 'piloting' | 'scaling'
  milestones: string[]
}

export interface CompanyState {
  tick: number
  running: boolean
  cash: number
  revenueRate: number
  burnRate: number
  qualityScore: number
  securityPosture: number
  backlog: number
  ideasPipeline: number
  agents: Agent[]
  events: ActivityEvent[]
  automations: AutomationArea[]
  stakeholderNotes: string[]
}
