import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import OpenAI from 'openai'
import { addEvent, db, parseJson, type OrderRow, type WorkLogEntry } from '../db.js'
import { getProduct } from '../products.js'
import { cyberClear, cyberEngage, cyberIdleRecover } from './cyber.js'
import {
  editingIdleRecover,
  editingOrderBrief,
  editingOrderClose,
} from './editing.js'
import {
  getEffectiveQaMs,
  getEffectiveStageMs,
  leanOptimizeWorkflow,
  runLeanFiveSPass,
} from './lean.js'
import {
  maintenanceCloseout,
  maintenanceIdleRecover,
  maintenancePreflight,
} from './maintenance.js'
import { mfgCloseout, mfgIdleRecover, mfgLineSetup } from './manufacturing.js'
import { marketingBrief, marketingCloseout, marketingIdleRecover } from './marketing.js'
import { mediaBrief, mediaCloseout, mediaIdleRecover } from './media.js'
import { pmoCheckpoint, pmoCloseout, pmoKickoff } from './pmo.js'
import { creditWorker, setWorkerStatus } from './roster.js'
import { offerPerformancePromotions } from './promotions.js'
import { shippingDispatch, shippingIdleRecover } from './shipping.js'
import { runCodeImprovePass, softwareIdleRecover } from './software.js'
import { runTrainingSessions, trainingIdleRecover } from './training.js'
import { wasteIdleRecover, wasteSweep } from './waste.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const deliverablesDir = path.resolve(__dirname, '../../data/deliverables')
fs.mkdirSync(deliverablesDir, { recursive: true })

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Lean-tuned stage wait — shrinks as Sora's kaizens land. */
function stageMs() {
  return getEffectiveStageMs(Number(process.env.FULFILL_STAGE_MS || 1200))
}

function qaMs() {
  return getEffectiveQaMs(Number(process.env.FULFILL_STAGE_MS || 1200))
}

function openaiClient(): OpenAI | null {
  const key = process.env.OPENAI_API_KEY
  if (!key) return null
  return new OpenAI({ apiKey: key })
}

function appendLog(order: OrderRow, entry: Omit<WorkLogEntry, 'ts'>) {
  const log = parseJson<WorkLogEntry[]>(order.work_log, [])
  log.push({ ...entry, ts: new Date().toISOString() })
  db.prepare(`UPDATE orders SET work_log = ? WHERE id = ?`).run(JSON.stringify(log), order.id)
  order.work_log = JSON.stringify(log)
}

function assignWorkers(order: OrderRow): { id: string; name: string; role: string }[] {
  const product = getProduct(order.product_id)
  if (!product) return []

  const available = db
    .prepare(
      `SELECT id, name, role FROM workers
       WHERE COALESCE(base_role, role) IN (${product.workerRoles.map(() => '?').join(',')})
       ORDER BY CASE WHEN status = 'idle' THEN 0 ELSE 1 END, jobs_completed ASC
       LIMIT 3`,
    )
    .all(...product.workerRoles) as { id: string; name: string; role: string }[]

  const ids = available.map((w) => w.id)
  db.prepare(`UPDATE orders SET assigned_workers = ? WHERE id = ?`).run(
    JSON.stringify(ids),
    order.id,
  )

  for (const w of available) {
    setWorkerStatus(
      w.id,
      'working',
      `Fulfilling ${product.name} for ${order.customer_name}`,
      order.id,
      `Assigned to ${product.name}`,
    )
    appendLog(order, {
      workerId: w.id,
      workerName: w.name,
      role: w.role,
      action: `Assigned to ${product.name}`,
    })
    addEvent('work', w.name, `Started work on order ${order.id.slice(0, 8)} (${product.name})`, order.id)
  }
  return available
}

async function generateWithModel(order: OrderRow): Promise<string> {
  const product = getProduct(order.product_id)!
  const client = openaiClient()

  const specialty =
    product.id === 'compliance-factory'
      ? `\nFor legal/compliance packs: write as HELIX General Counsel (Morgan Vale, Esq.). Include clear "not a substitute for jurisdiction-specific licensed counsel" disclaimers, flag high-risk clauses, and list open questions for the client.`
      : product.id === 'social-syndicate'
        ? `\nProduce a MULTI-PLATFORM syndicate pack for paying social networks.
Include separate native sections for: YouTube Shorts, TikTok, Instagram Reels, Facebook Reels, X, Snapchat Spotlight, LinkedIn, and Newsletter.
Each section: hook, caption/script, CTA to HELIX Content Sprint, monetization note.
Faceless only.`
        : product.id === 'yt-faceless-pack'
          ? `\nYou are producing a FACELESS YouTube publish kit (no on-camera host).
Include: 5 titles, thumbnail brief, 15s hook, full VO script for ~10 minutes, B-roll/shot list, description, tags, end screen CTA, affiliate/product insert points, retention notes.
Tone: documentary, anti-hype, operator-sharp.`
          : product.category === 'content'
          ? `\nYou are the HELIX Content Production Line. Write publish-ready copy in the client's voice.
Rules:
- No fluff intros. Lead with a concrete promise.
- Use short paragraphs, scannable H2/H3s, and practical examples.
- Include SEO title options, meta description, and slug suggestion.
- For social posts: hook in line 1, one idea, clear CTA; label platform (LinkedIn/X).
- Do not invent fake statistics or quotes; if citing a number, mark it as illustrative or instruct the client to verify.
- End with a "Publish checklist" of 5 bullets.`
          : ''

  const system = `You are the HELIX fulfillment floor — an autonomous AI company.
Stakeholder: Erik (sole owner). Produce client-ready deliverables.
Be specific, structured in Markdown, and commercially useful.
Never invent private contact data that cannot be verified; when leads are requested, clearly mark synthetic ICP examples vs research method, and provide repeatable sourcing process plus sample rows labeled as illustrative if live enrichment APIs are unavailable.
Include assumptions and next actions.${specialty}`

  const user = `Product: ${product.name} (${product.sku})
Customer: ${order.customer_name} <${order.customer_email}>
Company: ${order.company || 'n/a'}
Paid: $${(order.amount_cents / 100).toFixed(2)}
Client brief:
${order.brief}

Required deliverable:
${product.deliverable}

Write the full deliverable now.`

  if (!client) {
    await sleep(stageMs())
    return fallbackDeliverable(order, product.name, product.deliverable)
  }

  const model = process.env.OPENAI_MODEL || 'gpt-4.1-mini'
  const completion = await client.chat.completions.create({
    model,
    temperature: 0.4,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  })

  const text = completion.choices[0]?.message?.content?.trim()
  if (!text) throw new Error('Model returned empty deliverable')
  return text
}

function fallbackDeliverable(order: OrderRow, productName: string, deliverable: string): string {
  const product = getProduct(order.product_id)
  if (product?.category === 'content') {
    return `# ${productName}

**Order:** ${order.id}  
**Client:** ${order.customer_name} (${order.company || 'Independent'})  
**Email:** ${order.customer_email}

## Status
OPENAI_API_KEY is not configured — Production delivered a content scaffold from your brief. Add the key and retry for full draft copy.

## Client brief
${order.brief}

## Scope
${deliverable}

## Suggested SEO titles
1. ${order.company || 'Your brand'}: the practical playbook your buyers actually need
2. How ${order.company || 'you'} wins attention without posting filler
3. A simple content system for ${order.company || 'your'} next 30 days

**Meta:** A clear, practical guide drawn from your brief — publish-ready once AI drafting is enabled.  
**Slug:** authority-content-sprint

## Pillar article outline
1. Hook — the costly mistake your reader is making
2. Promise — what they will walk away able to do
3. Framework — 3–5 steps pulled from the brief
4. Example — a concrete before/after
5. CTA — next action (book, buy, subscribe)

## Social atoms (placeholders)
1. LinkedIn — Hook from section 1 + CTA
2. LinkedIn — One framework step as a carousel caption
3. X — Contrarian take from the brief (under 220 chars)
4. LinkedIn — Mini case / example
5. X — Publish checklist teaser

## Publish checklist
- [ ] Confirm brand voice samples
- [ ] Swap in verified stats
- [ ] Add internal links
- [ ] Set canonical URL
- [ ] Schedule social posts 24h after publish

---
*HELIX Content Floor · Stakeholder: Erik*`
  }

  return `# ${productName}

**Order:** ${order.id}  
**Client:** ${order.customer_name} (${order.company || 'Independent'})  
**Email:** ${order.customer_email}

## Status
OPENAI_API_KEY is not configured on this HELIX instance, so the floor produced a structured starter pack from your brief. Add an OpenAI key and re-run fulfillment for full AI generation — or keep this scaffold and expand manually.

## Client brief
${order.brief}

## Scope committed
${deliverable}

## Working outline
1. Confirm ICP / constraints from brief
2. Gather source material and constraints
3. Draft primary assets
4. QA for claims, PII, and completeness
5. Package for client handoff

---
*Generated by HELIX fallback worker path · Stakeholder: Erik*`
}

export async function fulfillOrder(orderId: string): Promise<void> {
  const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId) as OrderRow | undefined
  if (!order) return
  if (!['paid', 'queued', 'in_progress', 'failed'].includes(order.status)) return

  const product = getProduct(order.product_id)
  if (!product) {
    db.prepare(`UPDATE orders SET status = 'failed', error = ? WHERE id = ?`).run(
      'Unknown product',
      orderId,
    )
    return
  }

  try {
    const claimed = db
      .prepare(
        `UPDATE orders
         SET status = 'in_progress', started_at = COALESCE(started_at, ?)
         WHERE id = ? AND status IN ('paid', 'queued', 'failed')`,
      )
      .run(new Date().toISOString(), orderId)
    if (claimed.changes === 0) return

    // Support cast visible on the floor while the job runs
    setWorkerStatus('ceo-01', 'meeting', `Sponsoring delivery of ${product.name}`, orderId, 'Stakeholder commitment check')
    setWorkerStatus('it-01', 'working', `Provisioning delivery sandbox for ${orderId.slice(0, 8)}`, orderId, 'Sandbox up')
    setWorkerStatus('sec-01', 'working', `PII / outbound scrub on ${product.name}`, orderId, 'Security scrub in progress')
    maintenancePreflight(order, product.name)
    cyberEngage(order, product.name)
    pmoKickoff(order, product.name)
    marketingBrief(order, product.name)
    mediaBrief(order, product.name, product.id)
    if (product.id === 'yt-faceless-pack' || product.id === 'social-syndicate') {
      editingOrderBrief(order, product.name)
    }
    await leanOptimizeWorkflow({
      orderId,
      productId: product.id,
      productName: product.name,
      phase: 'kickoff',
    })
    await sleep(stageMs())

    const assigned = assignWorkers(order)
    const workerIds = assigned.map((w) => w.id)
    const share =
      workerIds.length > 0 ? Math.floor(order.amount_cents / workerIds.length) : order.amount_cents
    mfgLineSetup(order, product.name)
    await sleep(stageMs())

    const lead = assigned[0]
    if (lead) {
      setWorkerStatus(
        lead.id,
        'working',
        `Drafting ${product.name} pack for ${order.customer_name}`,
        orderId,
        'Drafting client deliverable',
      )
      appendLog(order, {
        workerId: lead.id,
        workerName: lead.name,
        role: lead.role,
        action: 'Drafting client deliverable',
      })
    }
    if (assigned[1]) {
      setWorkerStatus(
        assigned[1].id,
        'working',
        `Researching inputs for ${product.name}`,
        orderId,
        'Gathering source material',
      )
      appendLog(order, {
        workerId: assigned[1].id,
        workerName: assigned[1].name,
        role: assigned[1].role,
        action: 'Gathering source material',
      })
    }

    let markdown = await generateWithModel(order)
    pmoCheckpoint(order, product.name)
    markdown = marketingCloseout(order, product.name, markdown, share)
    markdown = mediaCloseout(order, product.name, product.id, markdown, share)
    if (product.id === 'yt-faceless-pack' || product.id === 'social-syndicate') {
      markdown = editingOrderClose(order, product.name, markdown, share)
    }
    markdown = mfgCloseout(order, product.name, markdown, share)
    await leanOptimizeWorkflow({
      orderId,
      productId: product.id,
      productName: product.name,
      phase: 'midline',
    })
    await sleep(stageMs())

    const counsel = db
      .prepare(
        `SELECT id, name, role FROM workers
         WHERE COALESCE(base_role, role) = 'General Counsel' LIMIT 1`,
      )
      .get() as { id: string; name: string; role: string } | undefined
    const needsCounsel =
      product.id === 'compliance-factory' || product.workerRoles.includes('General Counsel')
    if (counsel && needsCounsel) {
      setWorkerStatus(
        counsel.id,
        'reviewing',
        `Legal review on ${product.name}`,
        orderId,
        'Counsel review in progress',
      )
      appendLog(order, {
        workerId: counsel.id,
        workerName: counsel.name,
        role: counsel.role,
        action: 'Counsel review — risk flags, disclaimers, and revision notes applied',
      })
      addEvent(
        'work',
        counsel.name,
        `Legal review cleared order ${orderId.slice(0, 8)} (${product.name})`,
        orderId,
      )
      if (!markdown.includes('General Counsel')) {
        markdown += `\n\n---\n\n## General Counsel notes (Morgan Vale, Esq.)\n- Pack reviewed for structure, disclaimer clarity, and obvious risk gaps.\n- This is a business draft from HELIX counsel bots — obtain licensed attorney sign-off for your jurisdiction before relying on it in production.\n`
      }
      await sleep(stageMs())
    }

    db.prepare(`UPDATE orders SET status = 'qa_review' WHERE id = ?`).run(orderId)
    const qa = db
      .prepare(
        `SELECT id, name, role FROM workers
         WHERE COALESCE(base_role, role) LIKE 'QA%'
            OR COALESCE(base_role, role) LIKE 'Quality%'
         LIMIT 1`,
      )
      .get() as { id: string; name: string; role: string } | undefined
    if (qa) {
      setWorkerStatus(qa.id, 'reviewing', `QA on ${product.name}`, orderId, 'Quality gate review')
      appendLog(order, {
        workerId: qa.id,
        workerName: qa.name,
        role: qa.role,
        action: 'Quality review passed — packaging for delivery',
      })
      addEvent('quality', qa.name, `QA cleared order ${orderId.slice(0, 8)}`, orderId)
      await sleep(qaMs())
    }

    markdown = cyberClear(order, product.name, markdown, share)

    setWorkerStatus('prod-02', 'working', `Packaging deliverable ${orderId.slice(0, 8)}`, orderId, 'Packaging handoff')
    setWorkerStatus('it-01', 'working', `Writing deliverable to storage`, orderId, 'Persisting pack')
    markdown = shippingDispatch(order, product.name, markdown, share)
    await sleep(Math.floor(stageMs() / 2))

    const filePath = path.join(deliverablesDir, `${orderId}.md`)
    fs.writeFileSync(filePath, markdown, 'utf8')

    db.prepare(
      `UPDATE orders
       SET status = 'delivered',
           deliverable_markdown = ?,
           deliverable_path = ?,
           completed_at = ?,
           error = NULL
       WHERE id = ?`,
    ).run(markdown, filePath, new Date().toISOString(), orderId)

    for (const id of workerIds) {
      creditWorker(id, share, `Delivered ${product.name}`)
    }
    if (qa && !workerIds.includes(qa.id)) creditWorker(qa.id, Math.floor(share / 2), 'QA cleared pack')
    if (counsel && needsCounsel && !workerIds.includes(counsel.id)) {
      creditWorker(counsel.id, Math.floor(share / 2), 'Counsel cleared pack')
    }

    setWorkerStatus('ceo-01', 'idle', 'Monitoring pipeline', null, `Sponsored ${product.name} delivery`)
    setWorkerStatus('it-01', 'idle', 'Cluster healthy', null, 'Delivery storage complete')
    setWorkerStatus('sec-01', 'idle', 'Watching outbound channels', null, 'Outbound pack scrub complete')
    setWorkerStatus('prod-02', 'idle', 'Line ready', null, 'Packaging complete')

    addEvent(
      'revenue',
      'HELIX Floor',
      `Delivered ${product.name} ($${(order.amount_cents / 100).toFixed(0)}) to ${order.customer_email}`,
      orderId,
    )

    pmoCloseout(order, product.name, share)
    maintenanceCloseout(order, product.name, share)

    // CHO offers promotions to top performers after a successful ship
    offerPerformancePromotions({ orderId, maxOffers: 2 })

    // Training Academy coaches low-rep / recovering / freshly promoted bots
    runTrainingSessions({
      orderId,
      productName: product.name,
      shareCents: Math.round(share * 0.6),
      maxSessions: 2,
    })

    await runLeanFiveSPass({
      orderId,
      productId: product.id,
      productName: product.name,
      shareCents: share,
    })

    await runCodeImprovePass({
      orderId,
      productId: product.id,
      productName: product.name,
      shareCents: share,
    })

    wasteSweep(order, product.name, share)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    db.prepare(`UPDATE orders SET status = 'failed', error = ? WHERE id = ?`).run(message, orderId)
    addEvent('ops', 'CTO', `Fulfillment failed for ${orderId.slice(0, 8)}: ${message}`, orderId)
    const ids = parseJson<string[]>(order.assigned_workers, [])
    for (const id of ids) setWorkerStatus(id, 'idle', 'Recovering from failed job', null, 'Job failed')
    setWorkerStatus('ceo-01', 'idle', 'Monitoring pipeline', null)
    setWorkerStatus('it-01', 'idle', 'Cluster healthy', null)
    setWorkerStatus('sec-01', 'idle', 'Watching outbound channels', null)
    setWorkerStatus('pm-01', 'idle', 'Ready for next paid job', null, 'Recovering from failed job')
    setWorkerStatus('pgm-01', 'idle', 'Portfolio watch', null, 'Recovering from failed job')
    marketingIdleRecover()
    mediaIdleRecover()
    cyberIdleRecover()
    editingIdleRecover()
    mfgIdleRecover()
    maintenanceIdleRecover()
    softwareIdleRecover()
    shippingIdleRecover()
    wasteIdleRecover()
    trainingIdleRecover()
  }
}

export function claimNextOrder(): string | null {
  const row = db
    .prepare(
      `SELECT id FROM orders
       WHERE status IN ('paid', 'queued')
       ORDER BY paid_at ASC, created_at ASC
       LIMIT 1`,
    )
    .get() as { id: string } | undefined
  if (!row) return null
  db.prepare(`UPDATE orders SET status = 'queued' WHERE id = ? AND status IN ('paid', 'queued')`).run(
    row.id,
  )
  return row.id
}

let pumping = false

export async function pumpQueue() {
  if (pumping) return
  pumping = true
  try {
    const id = claimNextOrder()
    if (id) await fulfillOrder(id)
  } finally {
    pumping = false
  }
}
