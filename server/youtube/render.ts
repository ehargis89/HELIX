import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import type { MediaAttribution } from '../legal/copyright.js'
import { shortCopyrightBurn } from '../legal/copyright.js'
import { DEFAULT_CHANNEL } from './channel.js'
import { buildNarrationScript, captionChunks, visualSearchQueries } from './script.js'
import { synthesizeNarration, ttsStatus } from './tts.js'
import { ensurePresenterStill, gatherBroll } from './visuals.js'

const execFileAsync = promisify(execFile)
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const mediaDir = path.resolve(__dirname, '../../data/youtube/media')
fs.mkdirSync(mediaDir, { recursive: true })

const FONT =
  process.env.YT_RENDER_FONT?.trim() ||
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

function escapeAss(text: string) {
  return text.replace(/\\/g, '\\\\').replace(/\{/g, '\\{').replace(/\}/g, '\\}')
}

function toAssTime(sec: number) {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = Math.floor(sec % 60)
  const cs = Math.floor((sec % 1) * 100)
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

function writeAssCaptions(
  filePath: string,
  chunks: { start: number; end: number; text: string }[],
  title: string,
) {
  const header = `[Script Info]
Title: ${title}
ScriptType: v4.00+
PlayResX: 1280
PlayResY: 720

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,DejaVu Sans,36,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,2,1,2,40,40,48,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`
  const events = chunks
    .filter((c) => c.end > c.start)
    .map((c) => `Dialogue: 0,${toAssTime(c.start)},${toAssTime(c.end)},Default,,0,0,0,,${escapeAss(c.text)}`)
    .join('\n')
  fs.writeFileSync(filePath, `${header}${events}\n`, 'utf8')
}

export interface RenderInput {
  videoId: string
  episode: number
  title: string
  hook: string
  packMarkdown?: string | null
  keywords?: string[]
}

export interface RenderResult {
  videoPath: string
  durationSec: number
  ttsProvider: string
  ttsVoice: string
  brollCount: number
  usedPresenter: boolean
  attributions: MediaAttribution[]
  copyrightBurn: string
}

/**
 * Narrated episode render:
 * - neural TTS voiceover
 * - stock/Openverse B-roll with Ken Burns
 * - burned-in captions
 * - AI host PiP (still portrait; talking-head APIs optional later)
 */
export async function renderFacelessVideo(input: RenderInput): Promise<string> {
  const result = await renderEpisodeVideo(input)
  return result.videoPath
}

export async function renderEpisodeVideo(input: RenderInput): Promise<RenderResult> {
  if (!fs.existsSync(FONT)) {
    throw new Error(`Render font missing at ${FONT} — set YT_RENDER_FONT`)
  }

  const workDir = path.join(mediaDir, input.videoId)
  fs.mkdirSync(workDir, { recursive: true })
  const outPath = path.join(mediaDir, `${input.videoId}.mp4`)

  const script = buildNarrationScript({
    title: input.title,
    hook: input.hook,
    packMarkdown: input.packMarkdown,
  })
  const narration = await synthesizeNarration({ videoId: input.videoId, text: script })
  const duration = Math.min(Math.max(narration.durationSec + 0.35, 20), 180)

  const queries = visualSearchQueries(input.title, input.hook, input.keywords || [])
  const stills = await gatherBroll({ videoId: input.videoId, queries, count: 6 })
  const presenter = await ensurePresenterStill()
  const usePresenter = !/^(0|false|no)$/i.test(process.env.YT_AI_PRESENTER || '1')
  const copyrightBurn = shortCopyrightBurn().replace(/:/g, '\\:').replace(/'/g, "\\'")
  const attributions: MediaAttribution[] = [
    ...stills.map((s) => s.attribution),
    ...(usePresenter ? [presenter.attribution] : []),
  ]

  // Build per-still Ken Burns clips, then concat.
  const clipPaths: string[] = []
  const per = duration / stills.length
  for (let i = 0; i < stills.length; i++) {
    const clip = path.join(workDir, `clip-${i}.mp4`)
    const frames = Math.max(Math.round(per * 30), 45)
    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-loop',
        '1',
        '-i',
        stills[i]!.path,
        '-vf',
        `scale=1400:788:force_original_aspect_ratio=increase,crop=1400:788,zoompan=z='min(zoom+0.0008,1.18)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1280x720:fps=30,format=yuv420p`,
        '-t',
        String(per),
        '-an',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        clip,
      ],
      { timeout: 120_000, maxBuffer: 8 * 1024 * 1024 },
    )
    clipPaths.push(clip)
  }

  const listFile = path.join(workDir, 'concat.txt')
  fs.writeFileSync(listFile, clipPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'))
  const silentVideo = path.join(workDir, 'visuals.mp4')
  await execFileAsync(
    'ffmpeg',
    ['-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', silentVideo],
    { timeout: 120_000 },
  )

  const assPath = path.join(workDir, 'captions.ass')
  writeAssCaptions(assPath, captionChunks(script, duration), input.title)

  const titleEsc = input.title.replace(/:/g, '\\:').replace(/'/g, "\\'").slice(0, 70)
  const handleEsc = DEFAULT_CHANNEL.handle.replace(/:/g, '\\:')

  const filterParts = [
    `[0:v]ass='${assPath.replace(/\\/g, '/').replace(/:/g, '\\:')}'[cap]`,
    `[cap]drawtext=fontfile='${FONT}':text='${handleEsc}':fontsize=22:fontcolor=white@0.85:x=36:y=28:box=1:boxcolor=black@0.35:boxborderw=8[brand]`,
  ]
  let last = 'brand'
  if (usePresenter) {
    filterParts.push(
      `[1:v]scale=220:220,format=yuva420p,fade=t=in:st=0:d=0.6:alpha=1[pip]`,
      `[${last}][pip]overlay=W-w-28:H-h-110:format=auto[withpip]`,
    )
    last = 'withpip'
  }
  filterParts.push(
    `[${last}]drawtext=fontfile='${FONT}':text='${titleEsc}':fontsize=28:fontcolor=white:x=36:y=h-78:box=1:boxcolor=black@0.45:boxborderw=10[titled]`,
    `[titled]drawtext=fontfile='${FONT}':text='${copyrightBurn}':fontsize=18:fontcolor=white@0.75:x=36:y=h-36:box=1:boxcolor=black@0.4:boxborderw=6[vout]`,
  )

  const args = [
    '-y',
    '-i',
    silentVideo,
    ...(usePresenter ? ['-i', presenter.path] : []),
    '-i',
    narration.audioPath,
    '-filter_complex',
    filterParts.join(';'),
    '-map',
    '[vout]',
    '-map',
    usePresenter ? '2:a:0' : '1:a:0',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-shortest',
    '-movflags',
    '+faststart',
    outPath,
  ]

  await execFileAsync('ffmpeg', args, {
    timeout: 300_000,
    maxBuffer: 16 * 1024 * 1024,
  })

  if (!fs.existsSync(outPath) || fs.statSync(outPath).size < 5000) {
    throw new Error('ffmpeg produced an empty narrated video')
  }

  return {
    videoPath: outPath,
    durationSec: duration,
    ttsProvider: narration.provider,
    ttsVoice: narration.voice,
    brollCount: stills.length,
    usedPresenter: usePresenter,
    attributions,
    copyrightBurn: shortCopyrightBurn(),
  }
}

export function mediaPathFor(videoId: string) {
  return path.join(mediaDir, `${videoId}.mp4`)
}

export function renderCapabilityStatus() {
  const tts = ttsStatus()
  return {
    ttsProvider: tts.provider,
    ttsVoice: tts.voice,
    aiPresenter: !/^(0|false|no)$/i.test(process.env.YT_AI_PRESENTER || '1'),
    pexelsConfigured: Boolean(process.env.PEXELS_API_KEY?.trim()),
    elevenLabsConfigured: Boolean(process.env.ELEVENLABS_API_KEY?.trim()),
    openaiTtsConfigured: Boolean(
      process.env.OPENAI_API_KEY?.trim() && !process.env.OPENAI_API_KEY.includes('xai'),
    ),
  }
}
