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
}
