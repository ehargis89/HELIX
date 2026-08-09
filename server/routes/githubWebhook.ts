import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Request, Response } from 'express'
import { addEvent } from '../db.js'

/**
 * GitHub webhook receiver.
 * In GitHub → Settings → Webhooks, set Payload URL to:
 *   https://YOUR_PUBLIC_DOMAIN/api/webhooks/github
 * Content type: application/json
 * Secret: same value as GITHUB_WEBHOOK_SECRET in .env (optional but recommended)
 */
export function handleGithubWebhook(req: Request, res: Response) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET
  const raw = Buffer.isBuffer(req.body)
    ? req.body
    : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}))

  if (secret) {
    const sig = String(req.headers['x-hub-signature-256'] || '')
    const expected = `sha256=${createHmac('sha256', secret).update(raw).digest('hex')}`
    const a = Buffer.from(sig)
    const b = Buffer.from(expected)
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      res.status(401).send('Invalid signature')
      return
    }
  }

  let payload: Record<string, unknown> = {}
  try {
    payload = JSON.parse(raw.toString('utf8')) as Record<string, unknown>
  } catch {
    res.status(400).send('Invalid JSON')
    return
  }

  const event = String(req.headers['x-github-event'] || 'unknown')
  const repo =
    (payload.repository as { full_name?: string } | undefined)?.full_name || 'unknown-repo'
  const sender =
    (payload.sender as { login?: string } | undefined)?.login ||
    (payload.pusher as { name?: string } | undefined)?.name ||
    'github'

  addEvent('ops', `GitHub/${sender}`, `${event} on ${repo}`)
  res.status(200).json({ ok: true, received: event, repo })
}
