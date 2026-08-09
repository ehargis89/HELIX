import { Router } from 'express'
import { db } from '../db.js'
import { llmConfigured, llmStatusLabel } from '../llm.js'
import { ensureChannelSeeded, millionPathModel, subscriberGrowthPlan, TOPIC_BANK } from '../youtube/channel.js'
import {
  getYoutubeDashboard,
  produceVideo,
  pumpYoutubeQueue,
  queueBatch,
  queueVideo,
} from '../youtube/pipeline.js'

export const youtubeRouter = Router()

youtubeRouter.get('/dashboard', (_req, res) => {
  ensureChannelSeeded()
  const dash = getYoutubeDashboard()
  const path = millionPathModel({
    videosPerWeek: Number(dash.channel?.cadencePerWeek || 5),
  })
  res.json({
    ...dash,
    millionPath: path,
    subscriberPlan: subscriberGrowthPlan(),
    topicBank: TOPIC_BANK,
    openaiConfigured: llmConfigured(),
    llmConfigured: llmConfigured(),
    llmLabel: llmStatusLabel(),
  })
})

youtubeRouter.post('/queue', async (req, res) => {
  ensureChannelSeeded()
  const count = Math.min(Number(req.body?.count || 1), 12)
  const title = typeof req.body?.title === 'string' ? req.body.title : undefined
  const ids =
    count > 1
      ? await queueBatch(count)
      : title
        ? [queueVideo({ title })]
        : await queueBatch(1)
  void pumpYoutubeQueue()
  res.json({ queued: ids, editorial: 'Growth + Media decided the slate' })
})

youtubeRouter.post('/produce/:id', async (req, res) => {
  await produceVideo(req.params.id)
  res.json({ ok: true })
})

youtubeRouter.get('/videos/:id', (req, res) => {
  const row = db.prepare(`SELECT * FROM yt_videos WHERE id = ?`).get(req.params.id) as
    | Record<string, unknown>
    | undefined
  if (!row) {
    res.status(404).json({ error: 'Not found' })
    return
  }
  res.json({
    video: {
      id: row.id,
      title: row.title,
      hook: row.hook,
      status: row.status,
      episode: row.episode,
      packMarkdown: row.pack_markdown,
      estimatedViews: row.estimated_views,
      estimatedRevenueCents: row.estimated_revenue_cents,
      workLog: JSON.parse(String(row.work_log || '[]')),
      error: row.error,
      publishAt: row.publish_at,
      completedAt: row.completed_at,
    },
  })
})

youtubeRouter.post('/path', (req, res) => {
  res.json(millionPathModel(req.body || {}))
})
