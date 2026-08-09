import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import OpenAI from 'openai'
import { addEvent, db, parseJson, type WorkLogEntry } from '../db.js'
import { creditWorker, setWorkerStatus } from '../workers/roster.js'
import { getPlatform, PAYING_PLATFORMS, type PlatformId } from './platforms.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const packsDir = path.resolve(__dirname, '../../data/distribute')
fs.mkdirSync(packsDir, { recursive: true })

const STAGE_MS = Number(process.env.DIST_STAGE_MS || 900)

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

function openaiClient() {
  const key = process.env.OPENAI_API_KEY
  return key ? new OpenAI({ apiKey: key }) : null
}

interface DistRow {
  id: string
  platform_id: string
  source_video_id: string | null
  title: string
  status: string
  assigned_workers: string
  work_log: string
  pack_markdown: string | null
  pack_path: string | null
  estimated_views: number
  estimated_revenue_cents: number
  error: string | null
}

function appendLog(row: DistRow, entry: Omit<WorkLogEntry, 'ts'>) {
  const log = parseJson<WorkLogEntry[]>(row.work_log, [])
  log.push({ ...entry, ts: new Date().toISOString() })
  db.prepare(`UPDATE dist_posts SET work_log = ? WHERE id = ?`).run(JSON.stringify(log), row.id)
  row.work_log = JSON.stringify(log)
}

/** Platforms we actively syndicate to (YouTube long-form already has its own pipeline). */
export const SYNDICATE_PLATFORMS: PlatformId[] = [
  'youtube_shorts',
  'tiktok',
  'instagram_reels',
  'facebook_reels',
  'x',
  'snapchat_spotlight',
  'linkedin',
  'newsletter',
]

export function syndicateFromVideo(videoId: string) {
  const video = db.prepare(`SELECT id, title, episode FROM yt_videos WHERE id = ?`).get(videoId) as
    | { id: string; title: string; episode: number }
    | undefined
  if (!video) throw new Error('Source video not found')

  const ids: string[] = []
  for (const platformId of SYNDICATE_PLATFORMS) {
    const existing = db
      .prepare(
        `SELECT id FROM dist_posts WHERE source_video_id = ? AND platform_id = ? LIMIT 1`,
      )
      .get(videoId, platformId)
    if (existing) continue

    const id = crypto.randomUUID()
    db.prepare(
      `INSERT INTO dist_posts (
        id, platform_id, source_video_id, title, status, assigned_workers, work_log,
        estimated_views, estimated_revenue_cents, created_at
      ) VALUES (?, ?, ?, ?, 'queued', '[]', '[]', 0, 0, ?)`,
    ).run(
      id,
      platformId,
      videoId,
      `${video.title} — ${getPlatform(platformId)?.name}`,
      new Date().toISOString(),
    )
    ids.push(id)
  }

  addEvent(
    'growth',
    'Growth Lead',
    `Syndicating ep.${video.episode} across ${ids.length} paying platforms`,
    videoId,
  )
  return ids
}

export function queuePlatformPost(platformId: PlatformId, title?: string) {
  const platform = getPlatform(platformId)
  if (!platform) throw new Error('Unknown platform')
  const id = crypto.randomUUID()
  db.prepare(
    `INSERT INTO dist_posts (
      id, platform_id, source_video_id, title, status, assigned_workers, work_log,
      estimated_views, estimated_revenue_cents, created_at
    ) VALUES (?, ?, NULL, ?, 'queued', '[]', '[]', 0, 0, ?)`,
  ).run(
    id,
    platformId,
    title?.trim() || `${platform.name} operator clip — ssportsfreak18`,
    new Date().toISOString(),
  )
  addEvent('growth', 'Growth Lead', `Queued native post for ${platform.name}`, id)
  return id
}

async function generatePack(row: DistRow, sourcePack?: string | null): Promise<string> {
  const platform = getPlatform(row.platform_id)!
  const client = openaiClient()

  const system = `You are HELIX Distribution Desk. Create a native publish kit for ${platform.name}.
Brand: ssportsfreak18 (@ssportsfreak18, sports). Stakeholder: Erik.
Platform pay model: ${platform.paysHow}
Format: ${platform.format}
Faceless only — no on-camera host.
Output Markdown with:
1. Native hook / first line
2. Full caption or script (platform-length appropriate)
3. On-screen text / caption style
4. Hashtags or keywords (if relevant)
5. CTA (HELIX Authority Content Sprint $249 + optional affiliate)
6. Thumbnail / cover brief
7. Posting checklist
8. Monetization notes specific to this platform`

  const user = `Title: ${row.title}
Platform: ${platform.name}
${platform.maxLengthSec ? `Max length: ~${platform.maxLengthSec}s` : ''}
${sourcePack ? `Source YouTube pack (adapt, don't dump):\n${sourcePack.slice(0, 6000)}` : 'Standalone short-form idea — invent a sharp operator angle.'}
Write the native kit now.`

  if (!client) {
    await sleep(STAGE_MS)
    return fallbackPack(row, platform.name, platform.paysHow, platform.format)
  }

  const completion = await client.chat.completions.create({
    model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
    temperature: 0.5,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  })
  const text = completion.choices[0]?.message?.content?.trim()
  if (!text) throw new Error('Empty distribution pack')
  return text
}

function fallbackPack(row: DistRow, platformName: string, paysHow: string, format: string) {
  return `# ${platformName} — ssportsfreak18

**Title:** ${row.title}

## Native hook
Stop trading hours for content. Steal this faceless stack.

## Caption / script
${format}.

Cold open with one expensive mistake.
Show the bot floor loop: script → VO → B-roll → post → CTA.
End on a single action: grab the Authority Content Sprint.

OPENAI_API_KEY missing — scaffold only. Add key + regenerate for full native copy.

## On-screen text
- NO FACE
- BOT FLOOR
- $249 SPRINT

## CTA
Link in bio / comment: HELIX Authority Content Sprint.

## Monetization notes
${paysHow}

## Posting checklist
- [ ] Vertical 1080x1920 export
- [ ] Captions burned in
- [ ] First 1s pattern interrupt
- [ ] CTA + tracking link
- [ ] Cross-post within 15 minutes of master cut

---
*HELIX Distribution Desk · Stakeholder Erik*`
}

let pumping = false

export async function produceDistPost(postId: string) {
  const row = db.prepare(`SELECT * FROM dist_posts WHERE id = ?`).get(postId) as DistRow | undefined
  if (!row) return
  if (!['queued', 'failed'].includes(row.status)) return

  const claimed = db
    .prepare(
      `UPDATE dist_posts SET status = 'producing', started_at = COALESCE(started_at, ?)
       WHERE id = ? AND status IN ('queued', 'failed')`,
    )
    .run(new Date().toISOString(), postId)
  if (claimed.changes === 0) return

  const platform = getPlatform(row.platform_id)
  const crew = db
    .prepare(
      `SELECT id, name, role FROM workers
       WHERE role IN ('Growth Lead', 'Marketing Lead', 'Production Worker', 'Quality Inspector', 'Floor Lead')
       ORDER BY CASE WHEN status = 'idle' THEN 0 ELSE 1 END, jobs_completed ASC
       LIMIT 4`,
    )
    .all() as { id: string; name: string; role: string }[]

  try {
    db.prepare(`UPDATE dist_posts SET assigned_workers = ? WHERE id = ?`).run(
      JSON.stringify(crew.map((c) => c.id)),
      postId,
    )
    for (const w of crew) {
      setWorkerStatus(
        w.id,
        'working',
        `${platform?.name}: ${row.title.slice(0, 48)}`,
        postId,
        `Distributing to ${platform?.name}`,
      )
      appendLog(row, {
        workerId: w.id,
        workerName: w.name,
        role: w.role,
        action: `Native pack for ${platform?.name}`,
      })
    }
    setWorkerStatus(
      'mkt-01',
      'working',
      `Native hooks for ${platform?.name}`,
      postId,
      'Platform marketing copy',
    )
    await sleep(STAGE_MS)

    let sourcePack: string | null = null
    if (row.source_video_id) {
      const src = db
        .prepare(`SELECT pack_markdown FROM yt_videos WHERE id = ?`)
        .get(row.source_video_id) as { pack_markdown: string | null } | undefined
      sourcePack = src?.pack_markdown ?? null
    }

    const pack = await generatePack(row, sourcePack)
    const filePath = path.join(packsDir, `${postId}.md`)
    fs.writeFileSync(filePath, pack, 'utf8')

    const views = platform?.model.avgViewsPerPost ?? 10000
    const rpm = platform?.model.nativeRpmCents ?? 0
    const aff = platform?.model.affiliatePerViewCents ?? 0
    const conv = platform?.model.productConversionRate ?? 0
    const aov = platform?.model.productAovCents ?? 24900
    const estRevenue = Math.round((views / 1000) * rpm + views * aff + views * conv * aov)

    db.prepare(
      `UPDATE dist_posts
       SET status = 'ready',
           pack_markdown = ?,
           pack_path = ?,
           estimated_views = ?,
           estimated_revenue_cents = ?,
           completed_at = ?,
           error = NULL
       WHERE id = ?`,
    ).run(pack, filePath, views, estRevenue, new Date().toISOString(), postId)

    for (const w of crew) {
      creditWorker(
        w.id,
        Math.floor(estRevenue / Math.max(crew.length, 1)),
        `${platform?.name} pack ready`,
      )
    }
    setWorkerStatus('mkt-01', 'idle', 'Campaign studio ready', null, `${platform?.name} hooks shipped`)
    addEvent(
      'revenue',
      'Distribution Desk',
      `${platform?.name} pack ready — est. ${views.toLocaleString()} views`,
      postId,
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    db.prepare(`UPDATE dist_posts SET status = 'failed', error = ? WHERE id = ?`).run(message, postId)
    for (const w of crew) setWorkerStatus(w.id, 'idle', 'Recovering from distribution job', null)
    setWorkerStatus('mkt-01', 'idle', 'Campaign studio ready', null, 'Recovering from distribution job')
    addEvent('ops', 'CTO', `Distribution failed on ${row.platform_id}: ${message}`, postId)
  }
}

export async function pumpDistributeQueue() {
  if (pumping) return
  pumping = true
  try {
    const row = db
      .prepare(
        `SELECT id FROM dist_posts WHERE status IN ('queued', 'failed') ORDER BY created_at ASC LIMIT 1`,
      )
      .get() as { id: string } | undefined
    if (row) await produceDistPost(row.id)
  } finally {
    pumping = false
  }
}

export function getDistributeDashboard() {
  const posts = db
    .prepare(
      `SELECT id, platform_id as platformId, source_video_id as sourceVideoId, title, status,
              estimated_views as estimatedViews, estimated_revenue_cents as estimatedRevenueCents,
              created_at as createdAt, completed_at as completedAt, pack_markdown as packMarkdown, error
       FROM dist_posts ORDER BY created_at DESC LIMIT 80`,
    )
    .all()

  const byPlatform = PAYING_PLATFORMS.map((p) => {
    const rows = posts.filter((x: { platformId: string }) => x.platformId === p.id)
    const ready = rows.filter((x: { status: string }) => x.status === 'ready')
    return {
      ...p,
      posts: rows.length,
      ready: ready.length,
      inFlight: rows.filter((x: { status: string }) =>
        ['queued', 'producing'].includes(x.status),
      ).length,
    }
  })

  const readyVideos = db
    .prepare(
      `SELECT id, title, episode, status FROM yt_videos WHERE status = 'ready' ORDER BY episode DESC LIMIT 20`,
    )
    .all()

  return {
    brand: 'ssportsfreak18',
    stakeholder: 'Erik',
    posts,
    byPlatform,
    readyVideos,
    metrics: {
      posts: posts.length,
      ready: posts.filter((p: { status: string }) => p.status === 'ready').length,
      inFlight: posts.filter((p: { status: string }) =>
        ['queued', 'producing'].includes(p.status),
      ).length,
      estimatedRevenueCents: posts
        .filter((p: { status: string }) => p.status === 'ready')
        .reduce(
          (s: number, p: { estimatedRevenueCents: number }) => s + Number(p.estimatedRevenueCents || 0),
          0,
        ),
    },
  }
}
