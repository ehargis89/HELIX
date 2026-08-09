import OpenAI from 'openai'

const XAI_BASE_URL = 'https://api.x.ai/v1'
const DEFAULT_OPENAI_MODEL = 'gpt-4.1-mini'
const DEFAULT_GROK_MODEL = 'grok-4'

/** API key — prefers OpenAI env, falls back to xAI. */
export function llmApiKey(): string | null {
  const key = process.env.OPENAI_API_KEY || process.env.XAI_API_KEY || process.env.GROK_API_KEY
  return key?.trim() || null
}

/** True when any supported provider key is present. */
export function llmConfigured(): boolean {
  return Boolean(llmApiKey())
}

/**
 * Base URL for the OpenAI-compatible client.
 * Set OPENAI_BASE_URL, or put an xAI key in XAI_API_KEY / GROK_API_KEY to default to Grok.
 */
export function llmBaseUrl(): string | undefined {
  const explicit = process.env.OPENAI_BASE_URL?.trim()
  if (explicit) return explicit.replace(/\/$/, '')
  if (process.env.XAI_API_KEY || process.env.GROK_API_KEY) return XAI_BASE_URL
  // If the only key looks like an xAI key, route to Grok automatically.
  const key = process.env.OPENAI_API_KEY || ''
  if (key.startsWith('xai-')) return XAI_BASE_URL
  return undefined
}

export function llmProvider(): 'grok' | 'openai' | 'custom' | 'none' {
  if (!llmApiKey()) return 'none'
  const base = llmBaseUrl()
  if (!base) return 'openai'
  if (base.includes('api.x.ai')) return 'grok'
  return 'custom'
}

export function llmModel(): string {
  const explicit = process.env.OPENAI_MODEL || process.env.XAI_MODEL || process.env.GROK_MODEL
  if (explicit?.trim()) return explicit.trim()
  return llmProvider() === 'grok' ? DEFAULT_GROK_MODEL : DEFAULT_OPENAI_MODEL
}

export function llmClient(): OpenAI | null {
  const apiKey = llmApiKey()
  if (!apiKey) return null
  const baseURL = llmBaseUrl()
  return new OpenAI(baseURL ? { apiKey, baseURL } : { apiKey })
}

export function llmStatusLabel(): string {
  switch (llmProvider()) {
    case 'grok':
      return `Grok (${llmModel()})`
    case 'openai':
      return `OpenAI (${llmModel()})`
    case 'custom':
      return `Custom LLM (${llmModel()})`
    default:
      return 'not configured'
  }
}
