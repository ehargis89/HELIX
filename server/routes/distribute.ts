import { Router } from 'express'
import { db } from '../db.js'
import {
  getDistributeDashboard,
  pumpDistributeQueue,
  queuePlatformPost,
  syndicateFromVideo,
} from '../distribute/pipeline.js'
import { multiPlatformMillionModel, PAYING_PLATFORMS, type PlatformId } from '../distribute/platforms.js'
import { llmConfigured, llmStatusLabel } from '../llm.js'

export const distributeRouter = Router()

distributeRouter.get('/dashboard', (_req, res) => {
  res.json({
    ...getDistributeDashboard(),
    millionPath: multiPlatformMillionModel(),
    platforms: PAYING_PLATFORMS,
    openaiConfigured: llmConfigured(),
    llmConfigured: llmConfigured(),
    llmLabel: llmStatusLabel(),
  })
})

distributeRouter.post('/syndicate/:videoId', (req, res) => {
  try {
    const ids = syndicateFromVideo(req.params.videoId)
    void pumpDistributeQueue()
    res.json({ queued: ids })
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) })
  }
})

distributeRouter.post('/syndicate-latest', (_req, res) => {
  const latest = db
    .prepare(`SELECT id FROM yt_videos WHERE status = 'ready' ORDER BY episode DESC LIMIT 1`)
    .get() as { id: string } | undefined
  if (!latest) {
    res.status(404).json({ error: 'No ready YouTube episode to syndicate. Produce one first.' })
    return
  }
  const ids = syndicateFromVideo(latest.id)
  void pumpDistributeQueue()
  res.json({ videoId: latest.id, queued: ids })
})

distributeRouter.post('/queue', (req, res) => {
  const platformId = req.body?.platformId as PlatformId
  if (!PAYING_PLATFORMS.some((p) => p.id === platformId)) {
    res.status(400).json({ error: 'Invalid platformId' })
    return
  }
  const id = queuePlatformPost(platformId, req.body?.title)
  void pumpDistributeQueue()
  res.json({ id })
})

distributeRouter.get('/posts/:id', (req, res) => {
  const row = db.prepare(`SELECT * FROM dist_posts WHERE id = ?`).get(req.params.id) as
    | Record<string, unknown>
    | undefined
  if (!row) {
    res.status(404).json({ error: 'Not found' })
    return
  }
  res.json({
    post: {
      id: row.id,
      platformId: row.platform_id,
      title: row.title,
      status: row.status,
      packMarkdown: row.pack_markdown,
      estimatedViews: row.estimated_views,
      estimatedRevenueCents: row.estimated_revenue_cents,
      workLog: JSON.parse(String(row.work_log || '[]')),
      error: row.error,
    },
  })
})
