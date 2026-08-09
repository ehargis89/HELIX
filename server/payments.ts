import Stripe from 'stripe'
import { addEvent, db, type OrderRow } from './db.js'
import { formatUsd } from './products.js'
import { pumpQueue } from './workers/fulfill.js'

export function stripeClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) return null
  return new Stripe(key)
}

export function markPaid(orderId: string, paymentIntent: string | null, mode?: string) {
  const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId) as OrderRow | undefined
  if (!order) return false
  if (['paid', 'queued', 'in_progress', 'qa_review', 'delivered'].includes(order.status)) {
    return true
  }

  db.prepare(
    `UPDATE orders
     SET status = 'paid',
         paid_at = ?,
         stripe_payment_intent = COALESCE(?, stripe_payment_intent),
         payment_mode = COALESCE(?, payment_mode)
     WHERE id = ?`,
  ).run(new Date().toISOString(), paymentIntent, mode ?? null, orderId)

  addEvent(
    'revenue',
    'CFO',
    `Payment captured ${formatUsd(order.amount_cents)} — floor queued fulfillment`,
    orderId,
  )
  return true
}

export async function handleStripeWebhook(
  rawBody: Buffer,
  signature: string | string[] | undefined,
): Promise<{ ok: boolean; status: number; body: string }> {
  const stripe = stripeClient()
  if (!stripe) return { ok: false, status: 503, body: 'Stripe not configured' }

  const secret = process.env.STRIPE_WEBHOOK_SECRET
  let event: Stripe.Event

  try {
    if (secret && signature) {
      event = stripe.webhooks.constructEvent(rawBody, signature, secret)
    } else {
      event = JSON.parse(rawBody.toString('utf8')) as Stripe.Event
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return { ok: false, status: 400, body: `Webhook Error: ${message}` }
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session
    const orderId = session.metadata?.orderId
    if (orderId) {
      markPaid(orderId, session.payment_intent?.toString() ?? null)
      void pumpQueue()
    }
  }

  return { ok: true, status: 200, body: JSON.stringify({ received: true }) }
}
