export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || res.statusText)
  }
  return res.json() as Promise<T>
}

export interface Product {
  id: string
  sku: string
  name: string
  tagline: string
  problem: string
  deliverable: string
  priceCents: number
  priceDisplay: string
  ownerDept: string
  workerRoles: string[]
  turnaroundHours: number
  incomeModel: string
  featured?: boolean
  active?: boolean
  category?: 'content' | 'pipeline'
}

export interface LaunchStatus {
  stakeholder: string
  company: string
  canAcceptCards: boolean
  canFullyAutomateFulfillment: boolean
  publicUrl: string
  checklist: { id: string; label: string; done: boolean; why: string }[]
}

export interface OpsSummary {
  company: string
  stakeholder: string
  metrics: {
    ordersTotal: number
    awaitingPayment: number
    inFlight: number
    delivered: number
    revenuePaidCents: number
    revenuePaidDisplay: string
    revenueDeliveredCents: number
    revenueDeliveredDisplay: string
    headcount: number
  }
  byProduct: {
    id: string
    name: string
    priceDisplay: string
    orders: number
    delivered: number
    revenueCents: number
    revenueDisplay: string
  }[]
  workers: {
    id: string
    name: string
    role: string
    department: string
    status: string
    currentOrderId: string | null
    focus: string
    jobsCompleted: number
    revenueAttributedCents: number
  }[]
  events: {
    id: string
    ts: string
    kind: string
    actor: string
    message: string
    orderId: string | null
  }[]
  recentOrders: {
    id: string
    productId: string
    productName?: string
    customerName: string
    customerEmail: string
    amountCents: number
    amountDisplay: string
    status: string
    paymentMode: string
    createdAt: string
    paidAt: string | null
    completedAt: string | null
    error: string | null
  }[]
  stripeConfigured: boolean
  openaiConfigured: boolean
  llmConfigured?: boolean
  llmLabel?: string
}

export interface FloorBench {
  id: string
  agentId: string
  department: string
  style: string
  color: string
  label: string
  x: number
  y: number
  occupied: boolean
}

export interface FloorAgent {
  id: string
  name: string
  role: string
  department: string
  departmentName: string
  status: string
  currentOrderId: string | null
  focus: string
  lastAction: string | null
  updatedAt: string | null
  jobsCompleted: number
  revenueAttributedCents: number
  revenueDisplay: string
  color: string
  x: number
  y: number
  facing?: 'left' | 'right'
  skinTone?: string
  mood?: 'calm' | 'focused' | 'happy' | 'proud' | 'tense' | 'curious' | 'tired'
  level?: number
  baseRole?: string
  promoted?: boolean
  promotedAt?: string | null
  moving?: boolean
  atWorkbench?: boolean
  needsWorkbench?: boolean
  benchStyle?: string
  activity: string
  workKind?: string
  workTitle?: string
  pulse: boolean
  currentOrder: {
    id: string
    productName: string
    customerName: string
    status: string
    amountDisplay: string
  } | null
}

export interface FloorFlow {
  id: string
  from: string
  to: string
  label: string
  kind: 'main' | 'support'
  active: boolean
  bottleneck?: boolean
  color: string
  x1: number
  y1: number
  x2: number
  y2: number
}

export interface FloorBottleneck {
  id: string
  departmentId: string
  departmentName: string
  severity: 'warning' | 'critical'
  reason: string
  queue: number
  utilization: number
  flowIds: string[]
}

export interface FloorSnapshot {
  ts: string
  company: string
  stakeholder: string
  metrics: {
    headcount: number
    activeAgents: number
    inFlightOrders: number
    workbenches?: number
    activeFlows?: number
    bottlenecks?: number
    criticalBottlenecks?: number
    leanSpeedGainPct?: number
    leanLevel?: number
    promotions?: number
    promotedHeadcount?: number
    trainingSessions?: number
  }
  lean?: {
    stageMsFactor: number
    qaMsFactor: number
    level: number
    speedGainPct: number
    stageMs: number
    qaMs: number
    lastFiveS: string | null
    lastMudaCut: string | null
    lastTargetDept: string | null
    lastSpeedGainPct: number
    updatedAt: string | null
  }
  promotions?: {
    topPerformers: {
      id: string
      name: string
      role: string
      department: string
      level: number
      jobsCompleted: number
      revenueAttributedCents: number
      revenueDisplay: string
      score: number
      eligible: boolean
      nextTitle: string | null
    }[]
    recent: {
      id: string
      ts: string
      workerId: string
      workerName: string
      department: string
      fromRole: string
      toRole: string
      fromLevel: number
      toLevel: number
      score: number
      bonusCents: number
      reason: string
    }[]
  }
  training?: {
    academyLabel: string
    cohort: {
      id: string
      name: string
      role: string
      department: string
      jobsCompleted: number
      level: number
      reason: string
    }[]
    recent: {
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
    }[]
  }
  departments: {
    id: string
    name: string
    color: string
    x: number
    y: number
    w: number
    h: number
    headcount: number
    active: number
    bottleneck?: boolean
    bottleneckSeverity?: 'warning' | 'critical' | null
    bottleneckReason?: string | null
  }[]
  bottlenecks?: FloorBottleneck[]
  flows?: FloorFlow[]
  benches?: FloorBench[]
  agents: FloorAgent[]
  inFlight: {
    id: string
    productName?: string
    customerName: string
    status: string
    amountDisplay: string
    assignedWorkers: string[]
    recentActions: { workerName: string; action: string; ts: string }[]
  }[]
  events: {
    id: string
    ts: string
    kind: string
    actor: string
    message: string
    orderId: string | null
  }[]
}
