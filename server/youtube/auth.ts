import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { google } from 'googleapis'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const tokenPath = path.resolve(__dirname, '../../data/youtube/oauth-tokens.json')

const SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly',
]

export type YoutubePrivacy = 'private' | 'unlisted' | 'public'

interface StoredTokens {
  refresh_token?: string
  access_token?: string
  expiry_date?: number
  token_type?: string
  scope?: string
  connected_at?: string
  channel_title?: string
  channel_id?: string
}

function ensureTokenDir() {
  fs.mkdirSync(path.dirname(tokenPath), { recursive: true })
}

export function youtubeClientConfigured() {
  return Boolean(process.env.YOUTUBE_CLIENT_ID?.trim() && process.env.YOUTUBE_CLIENT_SECRET?.trim())
}

export function youtubeRedirectUri() {
  // Prefer the Vite/public URL so browser OAuth callbacks hit the same origin
  // Erik already has open (port-forwarded 5173), which proxies /api → 8787.
  if (process.env.YOUTUBE_REDIRECT_URI?.trim()) {
    return process.env.YOUTUBE_REDIRECT_URI.trim()
  }
  const publicUrl = (process.env.PUBLIC_URL || 'http://127.0.0.1:5173').replace(/\/$/, '')
  return `${publicUrl}/api/youtube/oauth/callback`
}

export function youtubePrivacy(): YoutubePrivacy {
  const raw = (process.env.YOUTUBE_PRIVACY || 'unlisted').toLowerCase()
  if (raw === 'public' || raw === 'private' || raw === 'unlisted') return raw
  return 'unlisted'
}

export function youtubeAutoPublish() {
  return /^(1|true|yes)$/i.test(process.env.YOUTUBE_AUTO_PUBLISH || '')
}

function loadTokens(): StoredTokens {
  if (fs.existsSync(tokenPath)) {
    try {
      return JSON.parse(fs.readFileSync(tokenPath, 'utf8')) as StoredTokens
    } catch {
      /* fall through */
    }
  }
  const refresh = process.env.YOUTUBE_REFRESH_TOKEN?.trim()
  if (refresh) return { refresh_token: refresh }
  return {}
}

export function saveTokens(tokens: StoredTokens) {
  ensureTokenDir()
  const prev = loadTokens()
  const next = {
    ...prev,
    ...tokens,
    connected_at: tokens.connected_at || prev.connected_at || new Date().toISOString(),
  }
  fs.writeFileSync(tokenPath, JSON.stringify(next, null, 2), 'utf8')
}

export function clearTokens() {
  if (fs.existsSync(tokenPath)) fs.unlinkSync(tokenPath)
}

export function youtubeConnected() {
  const t = loadTokens()
  return Boolean(t.refresh_token || t.access_token)
}

export function createOAuthClient() {
  if (!youtubeClientConfigured()) {
    throw new Error('Set YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET in .env')
  }
  return new google.auth.OAuth2(
    process.env.YOUTUBE_CLIENT_ID!.trim(),
    process.env.YOUTUBE_CLIENT_SECRET!.trim(),
    youtubeRedirectUri(),
  )
}

export function getAuthUrl(state?: string) {
  const client = createOAuthClient()
  return client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: SCOPES,
    state: state || 'helix',
  })
}

export async function exchangeCode(code: string) {
  const client = createOAuthClient()
  const { tokens } = await client.getToken(code)
  client.setCredentials(tokens)
  saveTokens({
    refresh_token: tokens.refresh_token || loadTokens().refresh_token,
    access_token: tokens.access_token || undefined,
    expiry_date: tokens.expiry_date || undefined,
    token_type: tokens.token_type || undefined,
    scope: tokens.scope || undefined,
    connected_at: new Date().toISOString(),
  })

  try {
    const youtube = google.youtube({ version: 'v3', auth: client })
    const me = await youtube.channels.list({ part: ['snippet'], mine: true })
    const ch = me.data.items?.[0]
    if (ch) {
      saveTokens({
        channel_id: ch.id || undefined,
        channel_title: ch.snippet?.title || undefined,
      })
    }
  } catch {
    /* channel lookup is best-effort */
  }

  return loadTokens()
}

export async function getAuthedYoutube() {
  if (!youtubeConnected()) {
    throw new Error('YouTube not connected — open Connect Google on /youtube')
  }
  const client = createOAuthClient()
  const stored = loadTokens()
  client.setCredentials({
    refresh_token: stored.refresh_token,
    access_token: stored.access_token,
    expiry_date: stored.expiry_date,
    token_type: stored.token_type,
    scope: stored.scope,
  })
  client.on('tokens', (tokens) => {
    saveTokens({
      access_token: tokens.access_token || undefined,
      expiry_date: tokens.expiry_date || undefined,
      refresh_token: tokens.refresh_token || stored.refresh_token,
      token_type: tokens.token_type || stored.token_type,
      scope: tokens.scope || stored.scope,
    })
  })
  return google.youtube({ version: 'v3', auth: client })
}

export function oauthStatus() {
  const tokens = loadTokens()
  return {
    clientConfigured: youtubeClientConfigured(),
    connected: youtubeConnected(),
    autoPublish: youtubeAutoPublish(),
    privacy: youtubePrivacy(),
    redirectUri: youtubeRedirectUri(),
    channelTitle: tokens.channel_title || null,
    channelId: tokens.channel_id || null,
    connectedAt: tokens.connected_at || null,
    scopes: SCOPES,
  }
}
