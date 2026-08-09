import path from 'node:path'
import { DEFAULT_CHANNEL } from './channel.js'

export function sectionFromPack(pack: string, heading: string): string {
  const re = new RegExp(`##\\s*${heading}[\\s\\S]*?(?=\\n##\\s|$)`, 'i')
  const m = pack.match(re)
  if (!m) return ''
  return m[0].replace(new RegExp(`^##\\s*${heading}\\s*`, 'i'), '').trim()
}

function cleanNarrationText(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[-*]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/\*\*|__/g, '')
    .replace(/[_*`>#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Build spoken narration (~60–120s) from the publish kit. */
export function buildNarrationScript(opts: {
  title: string
  hook: string
  packMarkdown?: string | null
  maxWords?: number
}): string {
  const maxWords = opts.maxWords ?? 220
  const pack = opts.packMarkdown || ''
  const fromPack =
    sectionFromPack(pack, 'Full voiceover script') ||
    sectionFromPack(pack, 'Voiceover script') ||
    sectionFromPack(pack, 'Hook \\(first 15 seconds.*?\\)') ||
    sectionFromPack(pack, 'Hook')

  const cleaned = cleanNarrationText(fromPack)
  let body = cleaned
  if (!body || body.length < 80) {
    body = [
      opts.hook,
      `This is ${DEFAULT_CHANNEL.handle}.`,
      opts.title,
      'Here is the short version you can use today.',
      'If this helps, hit Subscribe and turn on notifications — Part 2 only goes out to people who follow.',
      'Drop one question in the comments and we will answer it in the next upload.',
    ].join(' ')
  }

  const opener = `Episode title: ${opts.title}. `
  const withCta = /subscribe/i.test(body)
    ? body
    : `${body} Subscribe for Part 2, and turn on the bell so you do not miss it.`

  const words = `${opener}${withCta}`.replace(/\s+/g, ' ').trim().split(' ')
  if (words.length <= maxWords) return words.join(' ')
  return `${words.slice(0, maxWords).join(' ')}... Subscribe for more.`
}

export function captionChunks(script: string, durationSec: number): { start: number; end: number; text: string }[] {
  const words = script.split(/\s+/).filter(Boolean)
  if (!words.length || durationSec <= 0) return []
  const chunkSize = 8
  const chunks: string[] = []
  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize).join(' '))
  }
  const slice = durationSec / chunks.length
  return chunks.map((text, i) => ({
    start: Number((i * slice).toFixed(2)),
    end: Number((Math.min(durationSec, (i + 1) * slice) - 0.05).toFixed(2)),
    text,
  }))
}

export function visualSearchQueries(title: string, hook: string, keywords: string[] = []): string[] {
  const base = [title, hook, ...keywords]
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !['this', 'that', 'with', 'from', 'your', 'have', 'what', 'when', 'subscribe'].includes(w))
  const uniq = [...new Set(base)].slice(0, 6)
  const q1 = uniq.slice(0, 3).join(' ') || 'cinematic b-roll'
  const q2 = uniq.slice(2, 5).join(' ') || 'technology workspace'
  return [q1, q2, 'cinematic city night', 'people working laptop', 'abstract motion lights']
}
