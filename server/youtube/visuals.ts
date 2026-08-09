import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import type { MediaAttribution } from '../legal/copyright.js'

const execFileAsync = promisify(execFile)
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const assetsDir = path.resolve(__dirname, '../../data/youtube/assets')
const brollDir = path.resolve(__dirname, '../../data/youtube/broll')
fs.mkdirSync(assetsDir, { recursive: true })
fs.mkdirSync(brollDir, { recursive: true })

export interface BrollStill {
  path: string
  attribution: MediaAttribution
}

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

interface OpenverseHit {
  url?: string
  title?: string
  creator?: string
  license?: string
  license_url?: string
  foreign_landing_url?: string
  attribution?: string
}

async function searchOpenverse(query: string, count: number): Promise<OpenverseHit[]> {
  const url =
    `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}` +
    `&page_size=${Math.min(count, 8)}&license=cc0,pdm,by,by-sa&size=large`
  const res = await fetch(url, {
    headers: { 'User-Agent': 'HELIX/1.0 (YouTube production)' },
  })
  if (!res.ok) return []
  const data = (await res.json()) as { results?: OpenverseHit[] }
  return (data.results || []).filter((r) => r.url)
}

async function searchPexels(query: string, count: number): Promise<OpenverseHit[]> {
  const key = process.env.PEXELS_API_KEY?.trim()
  if (!key) return []
  const res = await fetch(
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${count}&orientation=landscape`,
    { headers: { Authorization: key } },
  )
  if (!res.ok) return []
  const data = (await res.json()) as {
    photos?: {
      url?: string
      photographer?: string
      photographer_url?: string
      src?: { large2x?: string; large?: string }
      alt?: string
    }[]
  }
  return (data.photos || [])
    .map((p) => ({
      url: p.src?.large2x || p.src?.large,
      title: p.alt || 'Pexels photo',
      creator: p.photographer,
      license: 'Pexels License',
      license_url: 'https://www.pexels.com/license/',
      foreign_landing_url: p.url || p.photographer_url,
    }))
    .filter((u) => u.url)
}

/** Procedural fallback plate when stock search fails — HELIX-owned. */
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
}): Promise<BrollStill[]> {
  const want = opts.count ?? 6
  const dir = path.join(brollDir, opts.videoId)
  fs.mkdirSync(dir, { recursive: true })
  const hits: OpenverseHit[] = []

  for (const q of opts.queries) {
    if (hits.length >= want) break
    const fromPexels = await searchPexels(q, 4)
    const fromOpenverse = fromPexels.length ? [] : await searchOpenverse(q, 4)
    for (const h of [...fromPexels, ...fromOpenverse]) {
      if (hits.length >= want) break
      if (h.url && !hits.some((x) => x.url === h.url)) hits.push(h)
    }
  }

  const stills: BrollStill[] = []
  for (let i = 0; i < want; i++) {
    const dest = path.join(dir, `still-${String(i + 1).padStart(2, '0')}.jpg`)
    const hit = hits[i]
    try {
      if (hit?.url) {
        await downloadFile(hit.url, dest)
        const norm = dest.replace(/\.jpg$/i, '.norm.jpg')
        await execFileAsync(
          'ffmpeg',
          ['-y', '-i', dest, '-vf', 'scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720', norm],
          { timeout: 60_000 },
        )
        fs.renameSync(norm, dest)
        stills.push({
          path: dest,
          attribution: {
            path: dest,
            url: hit.url,
            title: hit.title,
            creator: hit.creator,
            license: hit.license,
            licenseUrl: hit.license_url,
            source: hit.license?.toLowerCase().includes('pexels') ? 'pexels' : 'openverse',
            foreignLandingUrl: hit.foreign_landing_url,
          },
        })
      } else {
        await makeFallbackPlate(dest, i)
        stills.push({
          path: dest,
          attribution: {
            path: dest,
            title: 'HELIX generative plate',
            creator: 'HELIX',
            license: 'All rights reserved (HELIX original)',
            source: 'helix',
          },
        })
      }
    } catch {
      await makeFallbackPlate(dest, i)
      stills.push({
        path: dest,
        attribution: {
          path: dest,
          title: 'HELIX generative plate',
          creator: 'HELIX',
          license: 'All rights reserved (HELIX original)',
          source: 'helix',
        },
      })
    }
  }

  fs.writeFileSync(
    path.join(dir, 'attributions.json'),
    JSON.stringify(
      stills.map((s) => s.attribution),
      null,
      2,
    ),
    'utf8',
  )
  return stills
}

/** AI presenter still — Openverse portrait, or generated plate with label. */
export async function ensurePresenterStill(): Promise<{
  path: string
  attribution: MediaAttribution
}> {
  const dest = path.join(assetsDir, 'ai-presenter.jpg')
  const metaPath = path.join(assetsDir, 'ai-presenter.attribution.json')
  if (fs.existsSync(dest) && fs.statSync(dest).size > 5000) {
    let attribution: MediaAttribution = {
      path: dest,
      title: 'AI host still',
      creator: 'HELIX',
      license: 'All rights reserved (HELIX original)',
      source: 'helix',
    }
    if (fs.existsSync(metaPath)) {
      try {
        attribution = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as MediaAttribution
      } catch {
        /* keep default */
      }
    }
    return { path: dest, attribution }
  }

  const hits = await searchOpenverse('professional portrait person face cinematic', 4)
  for (const hit of hits) {
    if (!hit.url) continue
    try {
      const tmp = `${dest}.tmp`
      await downloadFile(hit.url, tmp)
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
      if (fs.existsSync(dest)) {
        const attribution: MediaAttribution = {
          path: dest,
          url: hit.url,
          title: hit.title || 'AI host still',
          creator: hit.creator,
          license: hit.license,
          licenseUrl: hit.license_url,
          source: 'openverse',
          foreignLandingUrl: hit.foreign_landing_url,
        }
        fs.writeFileSync(metaPath, JSON.stringify(attribution, null, 2), 'utf8')
        return { path: dest, attribution }
      }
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
  const attribution: MediaAttribution = {
    path: dest,
    title: 'AI host still',
    creator: 'HELIX',
    license: 'All rights reserved (HELIX original)',
    source: 'helix',
  }
  fs.writeFileSync(metaPath, JSON.stringify(attribution, null, 2), 'utf8')
  return { path: dest, attribution }
}
