import { Router } from 'express'
import { db } from '../db.js'
import { llmConfigured, llmStatusLabel } from '../llm.js'
import {
  clearTokens,
  exchangeCode,
  getAuthUrl,
  oauthStatus,
  refreshConnectedChannel,
  youtubeClientConfigured,
} from '../youtube/auth.js'
import { ensureChannelSeeded, millionPathModel, subscriberGrowthPlan, TOPIC_BANK } from '../youtube/channel.js'
import {
  getYoutubeDashboard,
  produceVideo,
  pumpYoutubeQueue,
  queueBatch,
  queueVideo,
} from '../youtube/pipeline.js'
import { copyrightStatus } from '../legal/copyright.js'
import {
  getResearchDashboard,
  runAudienceResearch,
  runMarketResearch,
} from '../marketing/research.js'
import { getRndDashboard, runRndDevelopment } from '../rnd/develop.js'
import { publishVideo } from '../youtube/publish.js'
import { renderCapabilityStatus } from '../youtube/render.js'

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
    oauth: oauthStatus(),
    render: renderCapabilityStatus(),
    research: getResearchDashboard(),
    rnd: getRndDashboard(),
    copyright: copyrightStatus(),
  })
})

youtubeRouter.get('/copyright', (_req, res) => {
  res.json(copyrightStatus())
})

youtubeRouter.get('/research', (_req, res) => {
  ensureChannelSeeded()
  res.json(getResearchDashboard())
})

youtubeRouter.post('/research/audience', async (_req, res) => {
  try {
    const findings = await runAudienceResearch()
    res.json({ ok: true, kind: 'audience', findings, research: getResearchDashboard() })
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) })
  }
})

youtubeRouter.post('/research/market', async (_req, res) => {
  try {
    const findings = await runMarketResearch()
    res.json({ ok: true, kind: 'market', findings, research: getResearchDashboard() })
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) })
  }
})

youtubeRouter.get('/rnd', (_req, res) => {
  res.json(getRndDashboard())
})

youtubeRouter.post('/rnd/develop', async (_req, res) => {
  try {
    const developments = await runRndDevelopment()
    res.json({ ok: true, developments, rnd: getRndDashboard() })
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) })
  }
})

youtubeRouter.get('/oauth/status', async (_req, res) => {
  try {
    if (oauthStatus().connected) await refreshConnectedChannel()
  } catch {
    /* keep cached identity */
  }
  res.json(oauthStatus())
})

youtubeRouter.post('/oauth/refresh-channel', async (_req, res) => {
  try {
    res.json(await refreshConnectedChannel())
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : String(e) })
  }
})

youtubeRouter.get('/oauth/start', (_req, res) => {
  if (!youtubeClientConfigured()) {
    res.status(400).json({
      error:
        'Set YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET in .env (Google Cloud OAuth client + YouTube Data API enabled).',
      redirectUri: oauthStatus().redirectUri,
    })
    return
  }
  res.redirect(getAuthUrl())
})

youtubeRouter.get('/oauth/callback', async (req, res) => {
  const code = typeof req.query.code === 'string' ? req.query.code : ''
  const err = typeof req.query.error === 'string' ? req.query.error : ''
  const publicUrl = (process.env.PUBLIC_URL || 'http://127.0.0.1:5173').replace(/\/$/, '')
  if (err) {
    res.redirect(`${publicUrl}/youtube?oauth=error&reason=${encodeURIComponent(err)}`)
    return
  }
  if (!code) {
    res.status(400).send('Missing OAuth code')
    return
  }
  try {
    await exchangeCode(code)
    res.redirect(`${publicUrl}/youtube?oauth=connected`)
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    res.redirect(`${publicUrl}/youtube?oauth=error&reason=${encodeURIComponent(message)}`)
  }
})

youtubeRouter.post('/oauth/disconnect', (_req, res) => {
  clearTokens()
  res.json({ ok: true })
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

youtubeRouter.post('/publish/:id', async (req, res) => {
  try {
    const result = await publishVideo(req.params.id, { force: Boolean(req.body?.force) })
    res.json(result)
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    res.status(400).json({ error: message })
  }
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
      videoPath: row.video_path,
      youtubeVideoId: row.youtube_video_id,
      youtubeUrl: row.youtube_url,
      estimatedViews: row.estimated_views,
      estimatedRevenueCents: row.estimated_revenue_cents,
      workLog: JSON.parse(String(row.work_log || '[]')),
      error: row.error,
      publishAt: row.publish_at,
      publishedAt: row.published_at,
      completedAt: row.completed_at,
    },
  })
})

youtubeRouter.post('/path', (req, res) => {
  res.json(millionPathModel(req.body || {}))
})
