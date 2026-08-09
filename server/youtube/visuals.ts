import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const assetsDir = path.resolve(__dirname, '../../data/youtube/assets')
const brollDir = path.resolve(__dirname, '../../data/youtube/broll')
fs.mkdirSync(assetsDir, { recursive: true })
fs.mkdirSync(brollDir, { recursive: true })

async function downloadFile(url: string, dest: string) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'HELIX/1.0 (YouTube production; contact=ehargis89@outlook.com)' },
    redirect: 'follow',
  })
  if (!res.ok) throw new Error(`Download failed ${res.status} for ${url}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length < 1000) throw new Error('Downloaded file too small')
  fs.writeFileSync(dest, buf)
}

async function searchOpenverse(query: string, count: number): Promise<string[]> {
  const url =
    `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}` +
    `&page_size=${Math.min(count, 8)}&license=cc0,pdm,by,by-sa&size=large`
  const res = await fetch(url, {
    headers: { 'User-Agent': 'HELIX/1.0 (YouTube production)' },
  })
  if (!res.ok) return []
  const data = (await res.json()) as { results?: { url?: string }[] }
  return (data.results || []).map((r) => r.url).filter((u): u is string => Boolean(u))
}

async function searchPexels(query: string, count: number): Promise<string[]> {
  const key = process.env.PEXELS_API_KEY?.trim()
  if (!key) return []
  const res = await fetch(
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${count}&orientation=landscape`,
    { headers: { Authorization: key } },
  )
  if (!res.ok) return []
  const data = (await res.json()) as {
    photos?: { src?: { large2x?: string; large?: string } }[]
  }
  return (data.photos || [])
    .map((p) => p.src?.large2x || p.src?.large)
    .filter((u): u is string => Boolean(u))
}

/** Procedural fallback plate when stock search fails. */
async function makeFallbackPlate(dest: string, seed: number) {
  const colors = ['0x0b1220', '0x12263a', '0x1a1030', '0x102818', '0x2a1510', '0x101828']
  const c = colors[seed % colors.length]
  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `color=c=${c}:s=1280x720:d=1`,
      '-frames:v',
      '1',
      dest,
    ],
    { timeout: 30_000 },
  )
}

export async function gatherBroll(opts: {
  videoId: string
  queries: string[]
  count?: number
}): Promise<string[]> {
  const want = opts.count ?? 6
  const dir = path.join(brollDir, opts.videoId)
  fs.mkdirSync(dir, { recursive: true })
  const urls: string[] = []

  for (const q of opts.queries) {
    if (urls.length >= want) break
    const fromPexels = await searchPexels(q, 4)
    const fromOpenverse = fromPexels.length ? [] : await searchOpenverse(q, 4)
    for (const u of [...fromPexels, ...fromOpenverse]) {
      if (urls.length >= want) break
      if (!urls.includes(u)) urls.push(u)
    }
  }

  const paths: string[] = []
  for (let i = 0; i < want; i++) {
    const dest = path.join(dir, `still-${String(i + 1).padStart(2, '0')}.jpg`)
    try {
      if (urls[i]) {
        await downloadFile(urls[i], dest)
        // Normalize to jpg via ffmpeg in case of webp/png
        const norm = dest.replace(/\.jpg$/i, '.norm.jpg')
        await execFileAsync(
          'ffmpeg',
          ['-y', '-i', dest, '-vf', 'scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720', norm],
          { timeout: 60_000 },
        )
        fs.renameSync(norm, dest)
        paths.push(dest)
      } else {
        await makeFallbackPlate(dest, i)
        paths.push(dest)
      }
    } catch {
      await makeFallbackPlate(dest, i)
      paths.push(dest)
    }
  }
  return paths
}

/** AI presenter still — Openverse portrait, or generated plate with label. */
export async function ensurePresenterStill(): Promise<string> {
  const dest = path.join(assetsDir, 'ai-presenter.jpg')
  if (fs.existsSync(dest) && fs.statSync(dest).size > 5000) return dest

  const urls = await searchOpenverse('professional portrait person face cinematic', 4)
  for (const u of urls) {
    try {
      const tmp = `${dest}.tmp`
      await downloadFile(u, tmp)
      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-i',
          tmp,
          '-vf',
          "scale=480:480:force_original_aspect_ratio=increase,crop=480:480,drawbox=x=0:y=ih-70:w=iw:h=70:color=black@0.55:t=fill,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='AI HOST':fontsize=28:fontcolor=white:x=(w-text_w)/2:y=h-52",
          dest,
        ],
        { timeout: 60_000 },
      )
      fs.rmSync(tmp, { force: true })
      if (fs.existsSync(dest)) return dest
    } catch {
      /* try next */
    }
  }

  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=0x1b2435:s=480x480:d=1',
      '-vf',
      "drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='AI HOST':fontsize=42:fontcolor=white:x=(w-text_w)/2:y=(h-text_h)/2",
      '-frames:v',
      '1',
      dest,
    ],
    { timeout: 30_000 },
  )
  return dest
}
