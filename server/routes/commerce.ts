import { Router } from 'express'
import { z } from 'zod'
import { addEvent, db, type OrderRow } from '../db.js'
import { llmConfigured, llmStatusLabel } from '../llm.js'
import { markPaid, stripeClient } from '../payments.js'
import { formatUsd, getProduct, getStorefrontProducts, PRODUCTS } from '../products.js'
import { fulfillOrder, pumpQueue } from '../workers/fulfill.js'

export const commerceRouter = Router()

const orderInput = z.object({
  productId: z.string(),
  customerEmail: z.string().email(),
  customerName: z.string().min(1).max(120),
  company: z.string().max(160).optional(),
  brief: z.string().min(20).max(8000),
})

commerceRouter.get('/products', (req, res) => {
  const all = req.query.all === '1'
  const list = all ? PRODUCTS : getStorefrontProducts()
  res.json({
    focus: 'content',
    products: list.map((p) => ({
      ...p,
      priceDisplay: formatUsd(p.priceCents),
    })),
    pipeline: PRODUCTS.filter((p) => !p.active).map((p) => ({
      id: p.id,
      name: p.name,
      tagline: p.tagline,
      priceDisplay: formatUsd(p.priceCents),
      category: p.category,
    })),
  })
})

commerceRouter.get('/launch-status', (_req, res) => {
  const stripe = Boolean(process.env.STRIPE_SECRET_KEY)
  const llm = llmConfigured()
  const publicUrl = process.env.PUBLIC_URL || 'http://localhost:5173'
  res.json({
    stakeholder: 'Erik',
    company: 'HELIX',
    canAcceptCards: stripe,
    canFullyAutomateFulfillment: llm,
    publicUrl,
    checklist: [
      {
        id: 'stripe',
        label: 'Stripe secret + webhook + price IDs',
        done: stripe,
        why: 'Required to charge real customers.',
      },
      {
        id: 'openai',
        label: 'LLM key (Grok via XAI_API_KEY or OpenAI)',
        done: llm,
        why: `Required for full AI floor fulfillment (fallback scaffold works without it). ${llm ? `Active: ${llmStatusLabel()}` : ''}`,
      },
      {
        id: 'public_url',
        label: 'PUBLIC_URL set to your live domain',
        done: Boolean(process.env.PUBLIC_URL),
        why: 'Stripe redirects and customer order links.',
      },
      {
        id: 'business',
        label: 'Business bank + tax identity behind Stripe',
        done: false,
        why: 'You complete this in Stripe Dashboard / legal setup.',
      },
    ],
  })
})

commerceRouter.post('/checkout', async (req, res) => {
  const parsed = orderInput.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }

  const product = getProduct(parsed.data.productId)
  if (!product) {
    res.status(404).json({ error: 'Unknown product' })
    return
  }

  const orderId = crypto.randomUUID()
  const createdAt = new Date().toISOString()
  const stripe = stripeClient()
  const publicUrl = process.env.PUBLIC_URL || 'http://localhost:5173'

  if (!stripe) {
    db.prepare(
      `INSERT INTO orders (
        id, product_id, customer_email, customer_name, company, brief,
        amount_cents, currency, status, payment_mode, assigned_workers, work_log, created_at
      ) VALUES (
        @id, @product_id, @customer_email, @customer_name, @company, @brief,
        @amount_cents, @currency, 'awaiting_payment', 'invoice', '[]', '[]', @created_at
      )`,
    ).run({
      id: orderId,
      product_id: product.id,
      customer_email: parsed.data.customerEmail,
      customer_name: parsed.data.customerName,
      company: parsed.data.company ?? null,
      brief: parsed.data.brief,
      amount_cents: product.priceCents,
      currency: product.currency,
      created_at: createdAt,
    })

    addEvent(
      'revenue',
      'Growth Desk',
      `Invoice order created for ${product.name} — Stripe not configured; awaiting payment mark.`,
      orderId,
    )

    res.json({
      mode: 'invoice',
      orderId,
      amount: formatUsd(product.priceCents),
      message:
        'Stripe is not configured. Order saved as invoice. Stakeholder can mark paid in Ops to run fulfillment, or add STRIPE_SECRET_KEY to take cards.',
      orderUrl: `${publicUrl}/order/${orderId}`,
    })
    return
  }

  const priceId = process.env[product.stripePriceEnv]
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: parsed.data.customerEmail,
    success_url: `${publicUrl}/order/${orderId}?paid=1`,
    cancel_url: `${publicUrl}/shop/${product.id}?cancelled=1`,
    metadata: { orderId, productId: product.id },
    line_items: priceId
      ? [{ price: priceId, quantity: 1 }]
      : [
          {
            quantity: 1,
            price_data: {
              currency: product.currency,
              unit_amount: product.priceCents,
              product_data: {
                name: product.name,
                description: product.tagline,
              },
            },
          },
        ],
  })

  db.prepare(
    `INSERT INTO orders (
      id, product_id, customer_email, customer_name, company, brief,
      amount_cents, currency, status, payment_mode, stripe_session_id, assigned_workers, work_log, created_at
    ) VALUES (
      @id, @product_id, @customer_email, @customer_name, @company, @brief,
      @amount_cents, @currency, 'awaiting_payment', 'stripe', @stripe_session_id, '[]', '[]', @created_at
    )`,
  ).run({
    id: orderId,
    product_id: product.id,
    customer_email: parsed.data.customerEmail,
    customer_name: parsed.data.customerName,
    company: parsed.data.company ?? null,
    brief: parsed.data.brief,
    amount_cents: product.priceCents,
    currency: product.currency,
    stripe_session_id: session.id,
    created_at: createdAt,
  })

  addEvent('revenue', 'Growth Desk', `Checkout opened for ${product.name}`, orderId)
  res.json({ mode: 'stripe', orderId, checkoutUrl: session.url })
})

commerceRouter.post('/ops/mark-paid/:orderId', (req, res) => {
  const ok = markPaid(req.params.orderId, null, 'stakeholder_seed')
  if (!ok) {
    res.status(404).json({ error: 'Order not found' })
    return
  }
  void pumpQueue()
  res.json({ ok: true })
})

commerceRouter.post('/ops/seed-demo-order', async (req, res) => {
  const productId = (req.body?.productId as string) || 'content-sprint'
  const product = getProduct(productId)
  if (!product) {
    res.status(404).json({ error: 'Unknown product' })
    return
  }

  const orderId = crypto.randomUUID()
  const now = new Date().toISOString()
  db.prepare(
    `INSERT INTO orders (
      id, product_id, customer_email, customer_name, company, brief,
      amount_cents, currency, status, payment_mode, assigned_workers, work_log, created_at, paid_at
    ) VALUES (
      @id, @product_id, @customer_email, @customer_name, @company, @brief,
      @amount_cents, 'usd', 'paid', 'stakeholder_seed', '[]', '[]', @created_at, @paid_at
    )`,
  ).run({
    id: orderId,
    product_id: product.id,
    customer_email: 'erik@helix.local',
    customer_name: 'Erik (Stakeholder Seed)',
    company: 'HELIX Internal',
    brief:
      req.body?.brief ||
      `Stakeholder seed order for ${product.name}. Target market: B2B SaaS founders in the US. Emphasize automation ROI, clear next actions, and a pack Erik can show prospective buyers.`,
    amount_cents: product.priceCents,
    created_at: now,
    paid_at: now,
  })

  addEvent('decision', 'Erik', `Seeded paid demo order for ${product.name}`, orderId)
  // Return immediately so the floor UI can watch staged fulfillment in realtime
  void fulfillOrder(orderId)
  res.json({ orderId, status: 'in_progress' })
})

commerceRouter.post('/ops/retry/:orderId', async (req, res) => {
  db.prepare(
    `UPDATE orders SET status = 'paid', error = NULL WHERE id = ? AND status = 'failed'`,
  ).run(req.params.orderId)
  await fulfillOrder(req.params.orderId)
  res.json({ ok: true })
})

commerceRouter.get('/orders/:id', (req, res) => {
  const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(req.params.id) as
    | OrderRow
    | undefined
  if (!order) {
    res.status(404).json({ error: 'Not found' })
    return
  }
  const product = getProduct(order.product_id)
  res.json({
    order: {
      id: order.id,
      status: order.status,
      productId: order.product_id,
      productName: product?.name,
      customerName: order.customer_name,
      customerEmail: order.customer_email,
      company: order.company,
      amountCents: order.amount_cents,
      amountDisplay: formatUsd(order.amount_cents),
      brief: order.brief,
      paymentMode: order.payment_mode,
      workLog: JSON.parse(order.work_log || '[]'),
      assignedWorkers: JSON.parse(order.assigned_workers || '[]'),
      deliverableMarkdown: order.deliverable_markdown,
      error: order.error,
      createdAt: order.created_at,
      paidAt: order.paid_at,
      completedAt: order.completed_at,
    },
  })
})
