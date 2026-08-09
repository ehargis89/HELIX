import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const audioDir = path.resolve(__dirname, '../../data/youtube/audio')
fs.mkdirSync(audioDir, { recursive: true })

export type TtsProvider = 'openai' | 'elevenlabs' | 'edge' | 'none'

export function ttsStatus(): { provider: TtsProvider; voice: string } {
  if (process.env.ELEVENLABS_API_KEY?.trim()) {
    return {
      provider: 'elevenlabs',
      voice: process.env.ELEVENLABS_VOICE_ID?.trim() || 'Rachel',
    }
  }
  if (process.env.OPENAI_API_KEY?.trim() && !process.env.OPENAI_API_KEY.includes('xai')) {
    return {
      provider: 'openai',
      voice: process.env.YT_TTS_VOICE?.trim() || 'alloy',
    }
  }
  return {
    provider: 'edge',
    voice: process.env.YT_TTS_VOICE?.trim() || 'en-US-ChristopherNeural',
  }
}

async function probeDuration(filePath: string): Promise<number> {
  const { stdout } = await execFileAsync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
    { timeout: 30_000 },
  )
  const n = Number(stdout.trim())
  return Number.isFinite(n) && n > 0 ? n : 30
}

async function synthesizeEdge(text: string, outPath: string, voice: string) {
  const py = `
import asyncio, edge_tts, sys
text = sys.argv[1]
voice = sys.argv[2]
out = sys.argv[3]
async def main():
    communicate = edge_tts.Communicate(text, voice)
    await communicate.save(out)
asyncio.run(main())
`
  await execFileAsync('python3', ['-c', py, text, voice, outPath], {
    timeout: 180_000,
    maxBuffer: 4 * 1024 * 1024,
  })
}

async function synthesizeOpenAI(text: string, outPath: string, voice: string) {
  const key = process.env.OPENAI_API_KEY!.trim()
  const res = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.OPENAI_TTS_MODEL?.trim() || 'gpt-4o-mini-tts',
      voice,
      input: text,
      format: 'mp3',
    }),
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`OpenAI TTS failed: ${res.status} ${err.slice(0, 200)}`)
  }
  const buf = Buffer.from(await res.arrayBuffer())
  fs.writeFileSync(outPath, buf)
}

async function synthesizeElevenLabs(text: string, outPath: string, voiceId: string) {
  const key = process.env.ELEVENLABS_API_KEY!.trim()
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
    method: 'POST',
    headers: {
      'xi-api-key': key,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text,
      model_id: process.env.ELEVENLABS_MODEL?.trim() || 'eleven_multilingual_v2',
    }),
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`ElevenLabs TTS failed: ${res.status} ${err.slice(0, 200)}`)
  }
  fs.writeFileSync(outPath, Buffer.from(await res.arrayBuffer()))
}

export async function synthesizeNarration(opts: {
  videoId: string
  text: string
}): Promise<{ audioPath: string; durationSec: number; provider: TtsProvider; voice: string }> {
  const status = ttsStatus()
  const outPath = path.join(audioDir, `${opts.videoId}.mp3`)
  const text = opts.text.slice(0, 4500)

  try {
    if (status.provider === 'elevenlabs') {
      await synthesizeElevenLabs(text, outPath, status.voice)
    } else if (status.provider === 'openai') {
      await synthesizeOpenAI(text, outPath, status.voice)
    } else {
      await synthesizeEdge(text, outPath, status.voice)
    }
  } catch (err) {
    // Always fall back to Edge neural voice so publish still ships with narration.
    if (status.provider !== 'edge') {
      await synthesizeEdge(text, outPath, 'en-US-ChristopherNeural')
      const durationSec = await probeDuration(outPath)
      return {
        audioPath: outPath,
        durationSec,
        provider: 'edge',
        voice: 'en-US-ChristopherNeural',
      }
    }
    throw err
  }

  if (!fs.existsSync(outPath) || fs.statSync(outPath).size < 500) {
    throw new Error('TTS produced empty audio')
  }
  const durationSec = await probeDuration(outPath)
  return { audioPath: outPath, durationSec, provider: status.provider, voice: status.voice }
}
