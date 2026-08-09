import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { addEvent, db } from './db.js'
import { llmConfigured, llmProvider, llmStatusLabel } from './llm.js'
import { handleStripeWebhook } from './payments.js'
import { commerceRouter } from './routes/commerce.js'
import { opsRouter } from './routes/ops.js'
import { distributeRouter } from './routes/distribute.js'
import { handleGithubWebhook } from './routes/githubWebhook.js'
import { youtubeRouter } from './routes/youtube.js'
import { pumpDistributeQueue } from './distribute/pipeline.js'
import { pumpQueue } from './workers/fulfill.js'
import { runIdleWorkPump } from './workers/idleWork.js'
import { ensureWorkersSeeded } from './workers/roster.js'
import { ensureChannelSeeded } from './youtube/channel.js'
import { pumpYoutubeQueue } from './youtube/pipeline.js'
import { pumpYoutubePublish } from './youtube/publish.js'
import { oauthStatus } from './youtube/auth.js'

dotenv.config()

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const PORT = Number(process.env.PORT || 8787)

ensureWorkersSeeded()
ensureChannelSeeded()

app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  const result = await handleStripeWebhook(
    Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body ?? {})),
    req.headers['stripe-signature'],
  )
  res.status(result.status).type(result.ok ? 'json' : 'text').send(result.body)
})

app.post(
  '/api/webhooks/github',
  express.raw({ type: 'application/json' }),
  (req, res) => handleGithubWebhook(req, res),
)

app.use(cors())
app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (_req, res) => {
  const orderCount = (db.prepare('SELECT COUNT(*) AS c FROM orders').get() as { c: number }).c
  const yt = oauthStatus()
  res.json({
    ok: true,
    company: 'HELIX',
    stakeholder: 'Erik',
    mode: 'production-commerce',
    orders: orderCount,
    stripe: Boolean(process.env.STRIPE_SECRET_KEY),
    openai: llmConfigured(),
    llm: llmConfigured(),
    llmProvider: llmProvider(),
    llmLabel: llmStatusLabel(),
    youtube: {
      clientConfigured: yt.clientConfigured,
      connected: yt.connected,
      autoPublish: yt.autoPublish,
      privacy: yt.privacy,
    },
  })
})

/** Tell operators what URL to paste into GitHub webhook settings. */
app.get('/api/webhooks/github', (_req, res) => {
  const publicUrl = (process.env.PUBLIC_URL || '').replace(/\/$/, '')
  res.json({
    ok: true,
    purpose: 'GitHub webhook receiver for HELIX',
    payloadUrl: publicUrl
      ? `${publicUrl}/api/webhooks/github`
      : 'https://YOUR_PUBLIC_DOMAIN/api/webhooks/github',
    contentType: 'application/json',
    secretEnv: 'GITHUB_WEBHOOK_SECRET',
    note: 'GitHub cannot reach localhost. Deploy HELIX (or tunnel) first, then paste the public HTTPS payloadUrl into GitHub → Settings → Webhooks.',
    eventsSuggested: ['push', 'pull_request', 'issues'],
  })
})

app.use('/api', commerceRouter)
app.use('/api/ops', opsRouter)
app.use('/api/youtube', youtubeRouter)
app.use('/api/distribute', distributeRouter)

const dist = path.resolve(__dirname, '../dist')
app.use(express.static(dist))
app.get(/^(?!\/api).*/, (req, res, next) => {
  res.sendFile(path.join(dist, 'index.html'), (err) => {
    if (err) next()
  })
})

app.listen(PORT, '127.0.0.1', () => {
  addEvent('ops', 'IT Lead', `HELIX commerce API online on :${PORT}`)
  console.log(`HELIX company server listening on http://127.0.0.1:${PORT}`)
  console.log(
    `Stripe: ${process.env.STRIPE_SECRET_KEY ? 'LIVE KEYS PRESENT' : 'NOT CONFIGURED (invoice mode)'}`,
  )
  console.log(
    `LLM: ${llmConfigured() ? llmStatusLabel().toUpperCase() : 'FALLBACK SCAFFOLD MODE'}`,
  )
})

setInterval(() => {
  void pumpQueue()
}, 4000)

setInterval(() => {
  void pumpYoutubeQueue()
}, 3500)

setInterval(() => {
  void pumpYoutubePublish()
}, 8000)

setInterval(() => {
  void pumpDistributeQueue()
}, 3000)

/** If someone is idle, find subscribe-growth / desk work for them. */
setInterval(() => {
  void runIdleWorkPump()
}, 12000)
