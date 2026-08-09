import fs from 'node:fs'
import { addEvent, db, parseJson, type WorkLogEntry } from '../db.js'
import {
  legalCopyrightClear,
  type MediaAttribution,
  youtubeRightsFooter,
} from '../legal/copyright.js'
import { setWorkerStatus } from '../workers/roster.js'
import {
  assertCorrectChannelForPublish,
  getAuthedYoutube,
  youtubeAutoPublish,
  youtubeConnected,
  youtubePrivacy,
} from './auth.js'
import { DEFAULT_CHANNEL } from './channel.js'
import { renderEpisodeVideo } from './render.js'

interface YtVideoRow {
  id: string
  channel_id: string
  title: string
  hook: string
  status: string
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
  error: string | null
  created_at: string
  started_at: string | null
  completed_at: string | null
  publish_at: string | null
  published_at: string | null
}

let publishing = false

function appendLog(video: YtVideoRow, entry: Omit<WorkLogEntry, 'ts'>) {
  const log = parseJson<WorkLogEntry[]>(video.work_log, [])
  log.push({ ...entry, ts: new Date().toISOString() })
  db.prepare(`UPDATE yt_videos SET work_log = ? WHERE id = ?`).run(JSON.stringify(log), video.id)
  video.work_log = JSON.stringify(log)
}

function sectionFromPack(pack: string, heading: string): string {
  const re = new RegExp(`##\\s*${heading}[\\s\\S]*?(?=\\n##\\s|$)`, 'i')
  const m = pack.match(re)
  if (!m) return ''
  return m[0].replace(new RegExp(`^##\\s*${heading}\\s*`, 'i'), '').trim()
}

function buildDescription(video: YtVideoRow, attributions: MediaAttribution[] = []): string {
  const pack = video.pack_markdown || ''
  const fromPack = sectionFromPack(pack, 'Description')
  const body =
    fromPack ||
    `${video.title}

${video.hook}

Subscribe for Part 2 — ${DEFAULT_CHANNEL.handle}
${DEFAULT_CHANNEL.channelUrl}`
  const footer = youtubeRightsFooter({
    episode: video.episode,
    attributions,
  })
  return `${body}\n\n${footer}`.slice(0, 4900)
}

function buildTags(video: YtVideoRow): string[] {
  const fromSeo = parseJson<string[]>(video.seo_keywords, [])
  const fromPack = sectionFromPack(video.pack_markdown || '', 'Tags')
  const packTags = fromPack
    ? fromPack
        .split(/[,\n]/)
        .map((t) => t.replace(/^[-*#\d.\s]+/, '').trim())
        .filter((t) => t.length > 1 && t.length < 40)
    : []
  const tags = [...fromSeo, ...packTags, 'subscribe', DEFAULT_CHANNEL.handle.replace('@', '')]
  const uniq: string[] = []
  for (const t of tags) {
    const clean = t.trim()
    if (!clean) continue
    if (uniq.some((u) => u.toLowerCase() === clean.toLowerCase())) continue
    uniq.push(clean)
    if (uniq.length >= 12) break
  }
  return uniq
}

export async function publishVideo(videoId: string, opts?: { force?: boolean }) {
  const video = db.prepare(`SELECT * FROM yt_videos WHERE id = ?`).get(videoId) as
    | YtVideoRow
    | undefined
  if (!video) throw new Error('Video not found')
  if (video.youtube_video_id && !opts?.force) {
    return {
      ok: true,
      already: true,
      youtubeVideoId: video.youtube_video_id,
      youtubeUrl: video.youtube_url,
    }
  }
  if (!['ready', 'published', 'failed'].includes(video.status) && !opts?.force) {
    throw new Error(`Episode must be ready before publish (status=${video.status})`)
  }
  if (!youtubeConnected()) {
    throw new Error('YouTube OAuth not connected')
  }
  assertCorrectChannelForPublish()

  const claimed = db
    .prepare(
      `UPDATE yt_videos SET status = 'rendering', error = NULL
       WHERE id = ? AND (status IN ('ready', 'failed', 'published') OR ? = 1)`,
    )
    .run(videoId, opts?.force ? 1 : 0)
  if (claimed.changes === 0) throw new Error('Could not claim video for publish')

  setWorkerStatus('prod-02', 'working', `Rendering ep.${video.episode}`, videoId, 'YT render')
  appendLog(video, {
    workerId: 'prod-02',
    workerName: 'Unit Loom',
    role: 'Production Worker',
    action: 'Rendering narrated MP4 (TTS voice + B-roll + AI host + captions)',
  })
  addEvent('work', 'YouTube Floor', `Rendering ep.${video.episode} for upload`, videoId)

  try {
    const keywords = parseJson<string[]>(video.seo_keywords, [])
    const rendered = await renderEpisodeVideo({
      videoId: video.id,
      episode: video.episode,
      title: video.title,
      hook: video.hook,
      packMarkdown: video.pack_markdown,
      keywords,
    })
    const videoPath = rendered.videoPath
    const clear = legalCopyrightClear({
      videoId: video.id,
      episode: video.episode,
      title: video.title,
      attributions: rendered.attributions,
    })
    db.prepare(
      `UPDATE yt_videos
       SET video_path = ?,
           status = 'uploading',
           media_attributions = ?,
           copyright_notice = COALESCE(copyright_notice, ?),
           copyright_cleared_at = COALESCE(copyright_cleared_at, ?)
       WHERE id = ?`,
    ).run(
      videoPath,
      JSON.stringify(rendered.attributions),
      clear.note,
      new Date().toISOString(),
      videoId,
    )
    video.video_path = videoPath

    appendLog(video, {
      workerId: 'prod-02',
      workerName: 'Unit Loom',
      role: 'Production Worker',
      action: `Narration via ${rendered.ttsProvider}/${rendered.ttsVoice} · ${rendered.brollCount} B-roll plates · presenter=${rendered.usedPresenter} · ${rendered.copyrightBurn}`,
    })
    appendLog(video, {
      workerId: 'law-01',
      workerName: 'Morgan Vale, Esq.',
      role: 'General Counsel',
      action: clear.note,
    })
    appendLog(video, {
      workerId: 'growth-01',
      workerName: 'Echo Vale',
      role: 'Growth Lead',
      action: `Uploading to YouTube (${youtubePrivacy()})`,
    })
    setWorkerStatus('growth-01', 'working', `Uploading ep.${video.episode}`, videoId, 'YT upload')
    addEvent('growth', DEFAULT_CHANNEL.name, `Uploading ep.${video.episode}…`, videoId)

    const youtube = await getAuthedYoutube()
    const title = video.title.slice(0, 95)
    const description = buildDescription(video, rendered.attributions)
    const tags = buildTags(video)
    const privacy = youtubePrivacy()

    const res = await youtube.videos.insert({
      part: ['snippet', 'status'],
      requestBody: {
        snippet: {
          title,
          description,
          tags,
          categoryId: '22',
          defaultLanguage: 'en',
          defaultAudioLanguage: 'en',
        },
        status: {
          privacyStatus: privacy,
          selfDeclaredMadeForKids: false,
          embeddable: true,
        },
      },
      media: {
        body: fs.createReadStream(videoPath),
      },
    })

    const ytId = res.data.id
    if (!ytId) throw new Error('YouTube upload returned no video id')
    const youtubeUrl = `https://www.youtube.com/watch?v=${ytId}`
    const publishedAt = new Date().toISOString()

    db.prepare(
      `UPDATE yt_videos
       SET status = 'published',
           youtube_video_id = ?,
           youtube_url = ?,
           published_at = ?,
           error = NULL
       WHERE id = ?`,
    ).run(ytId, youtubeUrl, publishedAt, videoId)

    setWorkerStatus('prod-02', 'idle', 'Line ready', null, `Rendered ep.${video.episode}`)
    setWorkerStatus('growth-01', 'idle', 'Packaging offers', null, `Uploaded ep.${video.episode}`)
    addEvent(
      'revenue',
      DEFAULT_CHANNEL.name,
      `Published ep.${video.episode} (${privacy}): ${youtubeUrl}`,
      videoId,
    )

    return { ok: true, youtubeVideoId: ytId, youtubeUrl, privacy }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    db.prepare(`UPDATE yt_videos SET status = 'failed', error = ? WHERE id = ?`).run(
      `Publish failed: ${message}`,
      videoId,
    )
    setWorkerStatus('prod-02', 'idle', 'Line ready', null, 'Publish failed')
    setWorkerStatus('growth-01', 'idle', 'Packaging offers', null, 'Publish failed')
    addEvent('ops', 'CTO', `YouTube publish failed ep.${video.episode}: ${message}`, videoId)
    throw err
  }
}

/** Auto-publish the oldest ready kit when OAuth + YOUTUBE_AUTO_PUBLISH are on. */
export async function pumpYoutubePublish() {
  if (publishing) return
  if (!youtubeAutoPublish() || !youtubeConnected()) return
  publishing = true
  try {
    const row = db
      .prepare(
        `SELECT id FROM yt_videos
         WHERE status = 'ready' AND youtube_video_id IS NULL
         ORDER BY episode ASC LIMIT 1`,
      )
      .get() as { id: string } | undefined
    if (row) await publishVideo(row.id)
  } catch {
    /* errors logged inside publishVideo */
  } finally {
    publishing = false
  }
}
