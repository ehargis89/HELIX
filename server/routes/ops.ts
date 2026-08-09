import { Router } from 'express'
import { db, parseJson } from '../db.js'
import { getFloorSnapshot } from '../floor.js'
import { llmConfigured, llmStatusLabel } from '../llm.js'
import { formatUsd, PRODUCTS } from '../products.js'
import { getLeanSnapshot, listRecentLeanImprovements } from '../workers/lean.js'
import {
  getPromotionBoard,
  listRecentPromotions,
  offerPerformancePromotions,
} from '../workers/promotions.js'
import { listWorkers } from '../workers/roster.js'
import { listRecentCodeImprovements } from '../workers/software.js'
import { getTrainingBoard, listRecentTrainingSessions } from '../workers/training.js'

export const opsRouter = Router()

opsRouter.get('/floor', (_req, res) => {
  res.json(getFloorSnapshot())
})

opsRouter.get('/floor/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.flushHeaders?.()

  const send = () => {
    res.write(`data: ${JSON.stringify(getFloorSnapshot())}\n\n`)
  }
  send()
  const timer = setInterval(send, 700)
  req.on('close', () => {
    clearInterval(timer)
  })
})

opsRouter.get('/summary', (_req, res) => {
  const orders = db
    .prepare(
      `SELECT status, amount_cents, product_id, payment_mode FROM orders`,
    )
    .all() as {
    status: string
    amount_cents: number
    product_id: string
    payment_mode: string
  }[]

  const delivered = orders.filter((o) => o.status === 'delivered')
  const inFlight = orders.filter((o) =>
    ['paid', 'queued', 'in_progress', 'qa_review'].includes(o.status),
  )
  const awaiting = orders.filter((o) => o.status === 'awaiting_payment')

  const revenueDelivered = delivered.reduce((s, o) => s + o.amount_cents, 0)
  const revenuePaid = orders
    .filter((o) => !['awaiting_payment', 'cancelled', 'failed'].includes(o.status))
    .reduce((s, o) => s + o.amount_cents, 0)

  const byProduct = PRODUCTS.map((p) => {
    const rows = orders.filter((o) => o.product_id === p.id)
    const sold = rows.filter((o) => o.status === 'delivered')
    return {
      id: p.id,
      name: p.name,
      priceDisplay: formatUsd(p.priceCents),
      orders: rows.length,
      delivered: sold.length,
      revenueCents: sold.reduce((s, o) => s + o.amount_cents, 0),
      revenueDisplay: formatUsd(sold.reduce((s, o) => s + o.amount_cents, 0)),
    }
  })

  const events = db
    .prepare(
      `SELECT id, ts, kind, actor, message, order_id as orderId
       FROM events ORDER BY ts DESC LIMIT 60`,
    )
    .all()

  const recentOrders = db
    .prepare(
      `SELECT id, product_id as productId, customer_name as customerName,
              customer_email as customerEmail, amount_cents as amountCents,
              status, payment_mode as paymentMode, created_at as createdAt,
              paid_at as paidAt, completed_at as completedAt, error
       FROM orders ORDER BY created_at DESC LIMIT 40`,
    )
    .all()
    .map((o: Record<string, unknown>) => ({
      ...o,
      amountDisplay: formatUsd(Number(o.amountCents)),
      productName: PRODUCTS.find((p) => p.id === o.productId)?.name,
    }))

  res.json({
    company: 'HELIX',
    stakeholder: 'Erik',
    metrics: {
      ordersTotal: orders.length,
      awaitingPayment: awaiting.length,
      inFlight: inFlight.length,
      delivered: delivered.length,
      revenuePaidCents: revenuePaid,
      revenuePaidDisplay: formatUsd(revenuePaid),
      revenueDeliveredCents: revenueDelivered,
      revenueDeliveredDisplay: formatUsd(revenueDelivered),
      headcount: listWorkers().length,
    },
    byProduct,
    workers: listWorkers(),
    events,
    recentOrders,
    leanImprovements: listRecentLeanImprovements(8),
    codeImprovements: listRecentCodeImprovements(8),
    promotions: getPromotionBoard(12),
    training: getTrainingBoard(12),
    stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
    openaiConfigured: llmConfigured(),
    llmConfigured: llmConfigured(),
    llmLabel: llmStatusLabel(),
  })
})

opsRouter.get('/lean', (_req, res) => {
  res.json({
    bot: listWorkers().find((w) => w.id === 'lean-01') ?? null,
    line: getLeanSnapshot(),
    improvements: listRecentLeanImprovements(40),
  })
})

opsRouter.get('/eng', (_req, res) => {
  res.json({
    bot: listWorkers().find((w) => w.id === 'eng-03') ?? null,
    improvements: listRecentCodeImprovements(40),
  })
})

opsRouter.get('/promotions', (_req, res) => {
  res.json({
    cho: listWorkers().find((w) => w.id === 'cho-01') ?? null,
    board: getPromotionBoard(40),
    recent: listRecentPromotions(40),
  })
})

opsRouter.post('/promotions/review', (_req, res) => {
  const offers = offerPerformancePromotions({ maxOffers: 3 })
  res.json({
    offered: offers.length,
    offers,
    board: getPromotionBoard(12),
  })
})

opsRouter.get('/training', (_req, res) => {
  res.json({
    lead: listWorkers().find((w) => w.id === 'train-01') ?? null,
    trainer: listWorkers().find((w) => w.id === 'train-02') ?? null,
    board: getTrainingBoard(40),
    recent: listRecentTrainingSessions(40),
  })
})

opsRouter.get('/order/:id/work-log', (req, res) => {
  const row = db.prepare(`SELECT work_log FROM orders WHERE id = ?`).get(req.params.id) as
    | { work_log: string }
    | undefined
  if (!row) {
    res.status(404).json({ error: 'Not found' })
    return
  }
  res.json({ workLog: parseJson(row.work_log, []) })
})
