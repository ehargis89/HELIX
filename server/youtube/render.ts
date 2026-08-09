import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { DEFAULT_CHANNEL } from './channel.js'

const execFileAsync = promisify(execFile)
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const mediaDir = path.resolve(__dirname, '../../data/youtube/media')
fs.mkdirSync(mediaDir, { recursive: true })

const FONT =
  process.env.YT_RENDER_FONT?.trim() ||
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

function escapeDrawtext(text: string) {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'")
    .replace(/%/g, '\\%')
    .replace(/\n/g, ' ')
    .slice(0, 180)
}

function wrapLines(text: string, maxLen = 42, maxLines = 4): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (next.length > maxLen && cur) {
      lines.push(cur)
      cur = w
      if (lines.length >= maxLines) break
    } else {
      cur = next
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur)
  return lines.length ? lines : [' ']
}

function drawLines(
  lines: string[],
  opts: { start: number; end: number; fontsize: number; y0: number; gap?: number },
) {
  const gap = opts.gap ?? Math.round(opts.fontsize * 1.35)
  return lines
    .map((line, i) => {
      const y = opts.y0 + i * gap
      const t = escapeDrawtext(line)
      return (
        `drawtext=fontfile='${FONT}':text='${t}':fontsize=${opts.fontsize}:fontcolor=white:` +
        `x=(w-text_w)/2:y=${y}:enable='between(t\\,${opts.start}\\,${opts.end})':` +
        `box=1:boxcolor=black@0.45:boxborderw=18`
      )
    })
    .join(',')
}

export interface RenderInput {
  videoId: string
  episode: number
  title: string
  hook: string
  durationSec?: number
}

export async function renderFacelessVideo(input: RenderInput): Promise<string> {
  if (!fs.existsSync(FONT)) {
    throw new Error(`Render font missing at ${FONT} — set YT_RENDER_FONT`)
  }

  const duration = Math.min(Math.max(input.durationSec ?? 42, 24), 90)
  const outPath = path.join(mediaDir, `${input.videoId}.mp4`)
  const handle = DEFAULT_CHANNEL.handle
  const titleLines = wrapLines(input.title, 40, 3)
  const hookLines = wrapLines(input.hook, 44, 4)
  const ctaLines = wrapLines(`Subscribe · ${handle}`, 40, 2)
  const epLine = `Episode ${input.episode}`

  const filters = [
    drawLines([epLine], { start: 0, end: 7.5, fontsize: 36, y0: 160 }),
    drawLines(titleLines, { start: 0, end: 7.5, fontsize: 48, y0: 240 }),
    drawLines(hookLines, { start: 7.5, end: 26, fontsize: 40, y0: 200 }),
    drawLines(['Hit Subscribe for Part 2'], {
      start: 26,
      end: duration - 0.2,
      fontsize: 42,
      y0: 220,
    }),
    drawLines(ctaLines, {
      start: 26,
      end: duration - 0.2,
      fontsize: 36,
      y0: 320,
    }),
  ]
    .filter(Boolean)
    .join(',')

  // Silent faceless slate — on-screen text until TTS is wired.
  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `color=c=0x0b1220:s=1280x720:d=${duration}:r=30`,
      '-f',
      'lavfi',
      '-i',
      `anullsrc=channel_layout=stereo:sample_rate=44100`,
      '-vf',
      filters,
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-shortest',
      '-movflags',
      '+faststart',
      outPath,
    ],
    { timeout: 120_000, maxBuffer: 8 * 1024 * 1024 },
  )

  if (!fs.existsSync(outPath) || fs.statSync(outPath).size < 1000) {
    throw new Error('ffmpeg produced an empty video')
  }
  return outPath
}

export function mediaPathFor(videoId: string) {
  return path.join(mediaDir, `${videoId}.mp4`)
}
