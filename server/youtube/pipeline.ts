import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { addEvent, db, parseJson, type WorkLogEntry } from '../db.js'
import { llmClient, llmModel } from '../llm.js'
import { closeEditBay, editingIdleRecover, runEditBayPass } from '../workers/editing.js'
import { creditWorker, setWorkerStatus } from '../workers/roster.js'
import { syndicateFromVideo } from '../distribute/pipeline.js'
import { youtubeAutoPublish, youtubeConnected } from './auth.js'
import { DEFAULT_CHANNEL, TOPIC_BANK } from './channel.js'
import { publishVideo } from './publish.js'
import { planEditorialSlate, type EditorialPick } from './strategy.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const packsDir = path.resolve(__dirname, '../../data/youtube')
fs.mkdirSync(packsDir, { recursive: true })

const STAGE_MS = Number(process.env.YT_STAGE_MS || 1000)

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

export type YtStatus =
  | 'queued'
  | 'scripting'
  | 'voice_brief'
  | 'visual_brief'
  | 'editing'
  | 'qa'
  | 'ready'
  | 'rendering'
  | 'uploading'
  | 'published'
  | 'failed'

interface YtVideoRow {
  id: string
  channel_id: string
  title: string
  hook: string
  status: YtStatus
  episode: number
  target_length_min: number
  seo_keywords: string
  assigned_workers: string
  work_log: string
  pack_markdown: string | null
  pack_path: string | null
  video_path: string | null
  youtube_video_id: string | null
  youtube_url: string | null
  estimated_views: number
  estimated_revenue_cents: number
  error: string | null
  created_at: string
  started_at: string | null
  completed_at: string | null
  publish_at: string | null
  published_at: string | null
}

function appendLog(video: YtVideoRow, entry: Omit<WorkLogEntry, 'ts'>) {
  const log = parseJson<WorkLogEntry[]>(video.work_log, [])
  log.push({ ...entry, ts: new Date().toISOString() })
  db.prepare(`UPDATE yt_videos SET work_log = ? WHERE id = ?`).run(JSON.stringify(log), video.id)
  video.work_log = JSON.stringify(log)
}

function nextEpisode(channelId: string) {
  const row = db
    .prepare(`SELECT COALESCE(MAX(episode), 0) AS m FROM yt_videos WHERE channel_id = ?`)
    .get(channelId) as { m: number }
  return row.m + 1
}

function pickTitle(episode: number, custom?: string) {
  if (custom?.trim()) return custom.trim()
  return TOPIC_BANK[(episode - 1) % TOPIC_BANK.length]
}

export function queueVideo(opts?: {
  title?: string
  channelId?: string
  hook?: string
  pick?: EditorialPick
}) {
  const channelId = opts?.channelId ?? DEFAULT_CHANNEL.id
  const episode = nextEpisode(channelId)
  const title = pickTitle(episode, opts?.title || opts?.pick?.title)
  const id = crypto.randomUUID()
  const hook =
    opts?.hook?.trim() ||
    opts?.pick?.hook?.trim() ||
    `Cold open: a single concrete stake that makes the viewer stay.`
  const publish = new Date(Date.now() + episode * 24 * 60 * 60 * 1000).toISOString()

  db.prepare(
    `INSERT INTO yt_videos (
      id, channel_id, title, hook, status, episode, target_length_min,
      seo_keywords, assigned_workers, work_log, estimated_views, estimated_revenue_cents,
      created_at, publish_at
    ) VALUES (?, ?, ?, ?, 'queued', ?, 10, '[]', '[]', '[]', 0, 0, ?, ?)`,
  ).run(id, channelId, title, hook, episode, new Date().toISOString(), publish)

  const why = opts?.pick?.whyNow ? ` · ${opts.pick.whyNow}` : ''
  addEvent(
    'research',
    opts?.pick?.decidedBy?.split('+')[0]?.trim() || 'Growth Lead',
    `Queued ${DEFAULT_CHANNEL.handle} ep.${episode}: ${title}${why}`,
    id,
  )
  return id
}

/** Growth + Media lock an editorial slate, then queue those episodes. */
export async function queueBatch(count = 5) {
  const slate = await planEditorialSlate(count)
  return slate.map((pick) => queueVideo({ pick }))
}

async function generatePack(video: YtVideoRow): Promise<string> {
  const client = llmClient()
  const system = `You are the HELIX YouTube production floor for Erik's channel ${DEFAULT_CHANNEL.handle}.
Write a complete publish kit for a faceless-capable channel (no on-camera host required).
Stakeholder: Erik. Channel: ${DEFAULT_CHANNEL.name} (${DEFAULT_CHANNEL.handle}).
PHASE: pre-monetization / subscriber growth. Primary CTA everywhere = Subscribe + notification bell.
Editorial rule: Growth + Media chose this topic — match the title/hook; do not force a sports niche.
Do NOT hard-sell HELIX products or affiliates as the main CTA (soft mention OK).
Positioning: ${DEFAULT_CHANNEL.positioning}
Google account: ${DEFAULT_CHANNEL.googleAccountEmail}. Channel URL: ${DEFAULT_CHANNEL.channelUrl}.
Tone: clear, opinionated with receipts, built for binge + follow.
Output Markdown with these exact sections:
1. Title options (5) — each should make someone want to Subscribe for more
2. Thumbnail brief (visual + text overlay ≤ 4 words)
3. Hook (first 15 seconds, spoken) — promise that earns a follow
4. Full voiceover script (~135 words/minute for target length)
5. B-roll / screen-record shot list
6. On-screen text callouts (include Subscribe reminders)
7. Description (timestamps + Subscribe CTA + series tease)
8. Tags / keywords
9. End screen / pinned comment — Subscribe + next video / Part 2
10. Community / comment prompt that invites replies (grows algorithm + loyalty)
11. Retention notes (where drop-off risk is)
12. Copyright / rights line (© Erik Hargis / ${DEFAULT_CHANNEL.handle}; all rights reserved; no reuploads)`

  const user = `Episode ${video.episode}
Title seed: ${video.title}
Hook seed: ${video.hook}
Target length: ${video.target_length_min} minutes
Produce the full pack now.`

  if (!client) {
    await sleep(STAGE_MS)
    return fallbackPack(video)
  }

  const completion = await client.chat.completions.create({
    model: llmModel(),
    temperature: 0.5,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  })
  const text = completion.choices[0]?.message?.content?.trim()
  if (!text) throw new Error('Empty YouTube pack from model')
  return text
}

function fallbackPack(video: YtVideoRow): string {
  return `# ${DEFAULT_CHANNEL.name} — Episode ${video.episode}

## Title options
1. ${video.title}
2. ${video.title.replace(/—/g, '|')}
3. Why this makes people Subscribe: ${video.title}
4. Watch this before you post again — ${video.title}
5. Part 1: ${video.title}

## Thumbnail brief
Visual: high-contrast documentary still, bold lower-third, clean motion graphic.  
Text overlay: "SUBSCRIBE" or "PART 1".  
Face: none required.

## Hook (0:00–0:15)
${video.hook}
"If you care about this, hit Subscribe — Part 2 only goes out to people who follow."

## Voiceover script (~${video.target_length_min} min target)
Intro — stake + why this episode matters enough to follow the channel.
Part 1 — the claim with receipts.
Part 2 — the usable system / story.
Part 3 — tease Part 2 / next upload (reason to Subscribe).
Close — Subscribe + bell + comment prompt (no hard product pitch — channel is pre-monetization).

OPENAI_API_KEY / XAI_API_KEY is not set — this is a production scaffold. Add a Grok or OpenAI key and regenerate for a full spoken script.

## B-roll / screen-record shot list
- Dashboard / terminal screen recordings
- Stock B-roll matching the episode angle
- Kinetic titles
- End-screen Subscribe button mock

## On-screen text callouts
- "Subscribe for Part 2"
- "5 videos / week"
- "${DEFAULT_CHANNEL.handle}"

## Description
${video.title}

${DEFAULT_CHANNEL.handle} is Erik's YouTube channel, operated by HELIX bots.
Phase 1: grow subscribers (not monetized yet). Editorial owned by Growth + Media.
Google account: ${DEFAULT_CHANNEL.googleAccountEmail}
Channel: ${DEFAULT_CHANNEL.channelUrl}

Timestamps:
0:00 Hook
0:30 The claim
3:00 The system
7:00 Subscribe / next

CTA: Subscribe + turn on notifications. Comment what you want in Part 2.

## Tags
youtube growth, subscribe, faceless youtube, helix, ${DEFAULT_CHANNEL.name}

## End screen / pinned comment
Pinned: "Subscribe if you want Part 2 — drop your question below and we’ll answer it on-camera (faceless)."

## Community / comment prompt
Ask viewers to comment the one thing they’re stuck on — reply in the next upload.

## Retention notes
- Pattern interrupt at 0:45 and 3:00
- Promise payoff before minute 2
- Explicit Subscribe ask after the first win, not only at the end

---
*HELIX YouTube Floor · Subscribe phase · ${DEFAULT_CHANNEL.handle} · Stakeholder Erik*`
}

let producing = false

export async function produceVideo(videoId: string) {
  const video = db.prepare(`SELECT * FROM yt_videos WHERE id = ?`).get(videoId) as
    | YtVideoRow
    | undefined
  if (!video) return
  if (!['queued', 'failed'].includes(video.status)) return

  const claimed = db
    .prepare(
      `UPDATE yt_videos SET status = 'scripting', started_at = COALESCE(started_at, ?)
       WHERE id = ? AND status IN ('queued', 'failed')`,
    )
    .run(new Date().toISOString(), videoId)
  if (claimed.changes === 0) return

  const roles = ['Floor Lead', 'Production Worker', 'Growth Lead', 'Quality Inspector']
  const crew = db
    .prepare(
      `SELECT id, name, role FROM workers
       WHERE role IN (${roles.map(() => '?').join(',')})
       ORDER BY CASE WHEN status = 'idle' THEN 0 ELSE 1 END, jobs_completed ASC
       LIMIT 4`,
    )
    .all(...roles) as { id: string; name: string; role: string }[]

  try {
    db.prepare(`UPDATE yt_videos SET assigned_workers = ? WHERE id = ?`).run(
      JSON.stringify(crew.map((c) => c.id)),
      videoId,
    )

    for (const w of crew) {
      setWorkerStatus(w.id, 'working', `YT ep.${video.episode}: ${video.title}`, videoId, 'YouTube production')
      appendLog(video, {
        workerId: w.id,
        workerName: w.name,
        role: w.role,
        action: `Assigned to ${DEFAULT_CHANNEL.handle} ep.${video.episode}`,
      })
    }
    addEvent('work', 'Production Floor', `Scripting ${DEFAULT_CHANNEL.handle} ep.${video.episode}`, videoId)
    await sleep(STAGE_MS)

    const writer = crew.find((c) => c.role === 'Production Worker') ?? crew[0]
    if (writer) {
      setWorkerStatus(writer.id, 'working', `Writing VO script ep.${video.episode}`, videoId, 'Scripting')
      appendLog(video, {
        workerId: writer.id,
        workerName: writer.name,
        role: writer.role,
        action: 'Drafting voiceover script + SEO titles',
      })
    }

    const pack = await generatePack(video)

    db.prepare(`UPDATE yt_videos SET status = 'voice_brief' WHERE id = ?`).run(videoId)
    setWorkerStatus('prod-02', 'working', `Voiceover brief ep.${video.episode}`, videoId, 'VO brief')
    appendLog(video, {
      workerId: 'prod-02',
      workerName: 'Unit Loom',
      role: 'Production Worker',
      action: 'Packaging voiceover pacing + pronunciation notes',
    })
    await sleep(STAGE_MS)

    db.prepare(`UPDATE yt_videos SET status = 'visual_brief' WHERE id = ?`).run(videoId)
    setWorkerStatus('growth-01', 'working', `Thumbnail + SEO ep.${video.episode}`, videoId, 'Thumb/SEO')
    appendLog(video, {
      workerId: 'growth-01',
      workerName: 'Echo Vale',
      role: 'Growth Lead',
      action: 'Thumbnail brief + title testing angles',
    })
    setWorkerStatus(
      'mkt-01',
      'working',
      `Campaign hooks + CTA for ep.${video.episode}`,
      videoId,
      'YT marketing angles',
    )
    appendLog(video, {
      workerId: 'mkt-01',
      workerName: 'Vera Cole',
      role: 'Marketing Lead',
      action: 'Marketing angles — hooks, offer CTA, and series positioning',
    })
    await sleep(STAGE_MS)

    db.prepare(`UPDATE yt_videos SET status = 'editing' WHERE id = ?`).run(videoId)
    runEditBayPass({
      videoId,
      episode: video.episode,
      title: video.title,
      appendLog: (entry) => appendLog(video, entry),
    })
    await sleep(STAGE_MS)

    db.prepare(`UPDATE yt_videos SET status = 'qa' WHERE id = ?`).run(videoId)
    const qa = crew.find((c) => c.role.includes('Quality')) 
    if (qa) {
      setWorkerStatus(qa.id, 'reviewing', `QA YouTube pack ep.${video.episode}`, videoId, 'YT QA')
      appendLog(video, {
        workerId: qa.id,
        workerName: qa.name,
        role: qa.role,
        action: 'QA — hype check, claim check, CTA clarity',
      })
    }
    await sleep(STAGE_MS)

    const filePath = path.join(packsDir, `${videoId}.md`)
    fs.writeFileSync(filePath, pack, 'utf8')

    // Early-stage estimates; stakeholder can overwrite with analytics later
    const estimatedViews = 8000 + video.episode * 1200
    const estimatedRevenueCents = Math.round((estimatedViews / 1000) * 850 + estimatedViews * 2.2)

    db.prepare(
      `UPDATE yt_videos
       SET status = 'ready',
           pack_markdown = ?,
           pack_path = ?,
           estimated_views = ?,
           estimated_revenue_cents = ?,
           completed_at = ?,
           error = NULL,
           seo_keywords = ?
       WHERE id = ?`,
    ).run(
      pack,
      filePath,
      estimatedViews,
      estimatedRevenueCents,
      new Date().toISOString(),
      JSON.stringify(['youtube growth', 'subscribe', 'faceless youtube', 'helix', DEFAULT_CHANNEL.name]),
      videoId,
    )

    for (const w of crew) {
      creditWorker(w.id, Math.floor(estimatedRevenueCents / Math.max(crew.length, 1)), `YT ep.${video.episode} ready`)
    }
    setWorkerStatus('prod-02', 'idle', 'Line ready', null, `VO brief ep.${video.episode}`)
    setWorkerStatus('growth-01', 'idle', 'Packaging offers', null, `Thumb ep.${video.episode}`)
    setWorkerStatus('mkt-01', 'idle', 'Campaign studio ready', null, `YT hooks ep.${video.episode}`)
    creditWorker('mkt-01', Math.floor(estimatedRevenueCents / 8), `YT marketing ep.${video.episode}`)
    closeEditBay(videoId, video.episode, estimatedRevenueCents)

    addEvent(
      'revenue',
      DEFAULT_CHANNEL.name,
      `Episode ${video.episode} publish kit ready — est. ${estimatedViews.toLocaleString()} views`,
      videoId,
    )

    // Push cut-downs to every other platform that pays
    try {
      const syndicated = syndicateFromVideo(videoId)
      addEvent(
        'growth',
        'Distribution Desk',
        `Auto-queued ${syndicated.length} native packs from ep.${video.episode}`,
        videoId,
      )
    } catch {
      /* syndication is best-effort */
    }

    if (youtubeAutoPublish() && youtubeConnected()) {
      try {
        await publishVideo(videoId)
      } catch {
        /* publishVideo records failure on the row */
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    db.prepare(`UPDATE yt_videos SET status = 'failed', error = ? WHERE id = ?`).run(message, videoId)
    addEvent('ops', 'CTO', `YouTube pack failed ep.${video.episode}: ${message}`, videoId)
    for (const w of crew) setWorkerStatus(w.id, 'idle', 'Recovering from YT job failure', null)
    setWorkerStatus('mkt-01', 'idle', 'Campaign studio ready', null, 'Recovering from YT job failure')
    editingIdleRecover()
  }
}

export async function pumpYoutubeQueue() {
  if (producing) return
  producing = true
  try {
    const row = db
      .prepare(
        `SELECT id FROM yt_videos WHERE status IN ('queued', 'failed') ORDER BY episode ASC LIMIT 1`,
      )
      .get() as { id: string } | undefined
    if (row) await produceVideo(row.id)
  } finally {
    producing = false
  }
}

export function getYoutubeDashboard() {
  const channel = db.prepare(`SELECT * FROM yt_channels WHERE id = ?`).get(DEFAULT_CHANNEL.id) as
    | Record<string, unknown>
    | undefined
  const videos = db
    .prepare(
      `SELECT id, title, hook, status, episode, target_length_min as targetLengthMin,
              estimated_views as estimatedViews, estimated_revenue_cents as estimatedRevenueCents,
              created_at as createdAt, completed_at as completedAt, publish_at as publishAt,
              published_at as publishedAt, error, pack_markdown as packMarkdown,
              youtube_video_id as youtubeVideoId, youtube_url as youtubeUrl,
              video_path as videoPath
       FROM yt_videos WHERE channel_id = ? ORDER BY episode DESC LIMIT 40`,
    )
    .all(DEFAULT_CHANNEL.id)

  const ready = videos.filter((v: { status: string }) => v.status === 'ready')
  const published = videos.filter((v: { status: string }) => v.status === 'published')
  const inFlight = videos.filter((v: { status: string }) =>
    [
      'queued',
      'scripting',
      'voice_brief',
      'visual_brief',
      'editing',
      'qa',
      'rendering',
      'uploading',
    ].includes(v.status),
  )

  return {
    channel: channel
      ? {
          id: channel.id,
          name: channel.name,
          handle: channel.handle,
          niche: channel.niche,
          positioning: channel.positioning,
          avatarStyle: channel.avatar_style,
          cadencePerWeek: channel.cadence_per_week,
          status: channel.status,
          googleAccountEmail:
            channel.google_account_email || DEFAULT_CHANNEL.googleAccountEmail,
          channelUrl: channel.channel_url || DEFAULT_CHANNEL.channelUrl,
        }
      : null,
    metrics: {
      episodes: videos.length,
      ready: ready.length,
      published: published.length,
      inFlight: inFlight.length,
      estimatedViews: ready.reduce(
        (s: number, v: { estimatedViews: number }) => s + Number(v.estimatedViews || 0),
        0,
      ),
      estimatedRevenueCents: ready.reduce(
        (s: number, v: { estimatedRevenueCents: number }) => s + Number(v.estimatedRevenueCents || 0),
        0,
      ),
    },
    videos,
  }
}
