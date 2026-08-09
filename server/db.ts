import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.resolve(__dirname, '../data')
fs.mkdirSync(dataDir, { recursive: true })

const dbPath = path.join(dataDir, 'helix.sqlite')
export const db = new Database(dbPath)

db.pragma('journal_mode = WAL')

db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    company TEXT,
    brief TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    currency TEXT NOT NULL,
    status TEXT NOT NULL,
    payment_mode TEXT NOT NULL,
    stripe_session_id TEXT,
    stripe_payment_intent TEXT,
    assigned_workers TEXT NOT NULL DEFAULT '[]',
    work_log TEXT NOT NULL DEFAULT '[]',
    deliverable_markdown TEXT,
    deliverable_path TEXT,
    error TEXT,
    created_at TEXT NOT NULL,
    paid_at TEXT,
    started_at TEXT,
    completed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    ts TEXT NOT NULL,
    kind TEXT NOT NULL,
    actor TEXT NOT NULL,
    message TEXT NOT NULL,
    order_id TEXT
  );

  CREATE TABLE IF NOT EXISTS workers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    department TEXT NOT NULL,
    status TEXT NOT NULL,
    current_order_id TEXT,
    focus TEXT NOT NULL,
    jobs_completed INTEGER NOT NULL DEFAULT 0,
    revenue_attributed_cents INTEGER NOT NULL DEFAULT 0,
    last_action TEXT,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS yt_channels (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    handle TEXT NOT NULL,
    niche TEXT NOT NULL,
    positioning TEXT NOT NULL,
    avatar_style TEXT NOT NULL,
    cadence_per_week INTEGER NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    google_account_email TEXT,
    channel_url TEXT
  );

  CREATE TABLE IF NOT EXISTS yt_videos (
    id TEXT PRIMARY KEY,
    channel_id TEXT NOT NULL,
    title TEXT NOT NULL,
    hook TEXT NOT NULL,
    status TEXT NOT NULL,
    episode INTEGER NOT NULL,
    target_length_min INTEGER NOT NULL,
    seo_keywords TEXT NOT NULL DEFAULT '[]',
    assigned_workers TEXT NOT NULL DEFAULT '[]',
    work_log TEXT NOT NULL DEFAULT '[]',
    pack_markdown TEXT,
    pack_path TEXT,
    video_path TEXT,
    youtube_video_id TEXT,
    youtube_url TEXT,
    estimated_views INTEGER NOT NULL DEFAULT 0,
    estimated_revenue_cents INTEGER NOT NULL DEFAULT 0,
    error TEXT,
    created_at TEXT NOT NULL,
    started_at TEXT,
    completed_at TEXT,
    publish_at TEXT,
    published_at TEXT,
    copyright_notice TEXT,
    copyright_cleared_at TEXT,
    media_attributions TEXT
  );

  CREATE TABLE IF NOT EXISTS dist_posts (
    id TEXT PRIMARY KEY,
    platform_id TEXT NOT NULL,
    source_video_id TEXT,
    title TEXT NOT NULL,
    status TEXT NOT NULL,
    assigned_workers TEXT NOT NULL DEFAULT '[]',
    work_log TEXT NOT NULL DEFAULT '[]',
    pack_markdown TEXT,
    pack_path TEXT,
    estimated_views INTEGER NOT NULL DEFAULT 0,
    estimated_revenue_cents INTEGER NOT NULL DEFAULT 0,
    error TEXT,
    created_at TEXT NOT NULL,
    started_at TEXT,
    completed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS research_findings (
    id TEXT PRIMARY KEY,
    channel_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    insight TEXT NOT NULL,
    recommended_titles TEXT NOT NULL DEFAULT '[]',
    demand_score INTEGER NOT NULL DEFAULT 0,
    competition_score INTEGER NOT NULL DEFAULT 0,
    view_potential INTEGER NOT NULL DEFAULT 0,
    sources TEXT NOT NULL DEFAULT '[]',
    researcher_id TEXT,
    researcher_name TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS rnd_developments (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    problem TEXT NOT NULL,
    approach TEXT NOT NULL,
    outcome TEXT NOT NULL,
    next_step TEXT NOT NULL,
    impact_score INTEGER NOT NULL DEFAULT 0,
    developer_id TEXT,
    developer_name TEXT,
    created_at TEXT NOT NULL
  );
`)

// Migrations for existing DBs
const workerCols = db.prepare(`PRAGMA table_info(workers)`).all() as { name: string }[]
const colNames = new Set(workerCols.map((c) => c.name))
if (!colNames.has('last_action')) {
  db.exec(`ALTER TABLE workers ADD COLUMN last_action TEXT`)
}
if (!colNames.has('updated_at')) {
  db.exec(`ALTER TABLE workers ADD COLUMN updated_at TEXT`)
}
if (!colNames.has('base_role')) {
  db.exec(`ALTER TABLE workers ADD COLUMN base_role TEXT`)
}
if (!colNames.has('level')) {
  db.exec(`ALTER TABLE workers ADD COLUMN level INTEGER NOT NULL DEFAULT 0`)
}
if (!colNames.has('promoted_at')) {
  db.exec(`ALTER TABLE workers ADD COLUMN promoted_at TEXT`)
}
// Backfill base_role for existing rows
db.exec(`UPDATE workers SET base_role = role WHERE base_role IS NULL OR base_role = ''`)

const ytChannelCols = db.prepare(`PRAGMA table_info(yt_channels)`).all() as { name: string }[]
const ytColNames = new Set(ytChannelCols.map((c) => c.name))
if (ytColNames.size && !ytColNames.has('google_account_email')) {
  db.exec(`ALTER TABLE yt_channels ADD COLUMN google_account_email TEXT`)
}
if (ytColNames.size && !ytColNames.has('channel_url')) {
  db.exec(`ALTER TABLE yt_channels ADD COLUMN channel_url TEXT`)
}

const ytVideoCols = db.prepare(`PRAGMA table_info(yt_videos)`).all() as { name: string }[]
const ytVideoColNames = new Set(ytVideoCols.map((c) => c.name))
if (ytVideoColNames.size && !ytVideoColNames.has('video_path')) {
  db.exec(`ALTER TABLE yt_videos ADD COLUMN video_path TEXT`)
}
if (ytVideoColNames.size && !ytVideoColNames.has('youtube_video_id')) {
  db.exec(`ALTER TABLE yt_videos ADD COLUMN youtube_video_id TEXT`)
}
if (ytVideoColNames.size && !ytVideoColNames.has('youtube_url')) {
  db.exec(`ALTER TABLE yt_videos ADD COLUMN youtube_url TEXT`)
}
if (ytVideoColNames.size && !ytVideoColNames.has('published_at')) {
  db.exec(`ALTER TABLE yt_videos ADD COLUMN published_at TEXT`)
}
if (ytVideoColNames.size && !ytVideoColNames.has('copyright_notice')) {
  db.exec(`ALTER TABLE yt_videos ADD COLUMN copyright_notice TEXT`)
}
if (ytVideoColNames.size && !ytVideoColNames.has('copyright_cleared_at')) {
  db.exec(`ALTER TABLE yt_videos ADD COLUMN copyright_cleared_at TEXT`)
}
if (ytVideoColNames.size && !ytVideoColNames.has('media_attributions')) {
  db.exec(`ALTER TABLE yt_videos ADD COLUMN media_attributions TEXT`)
}

export type OrderStatus =
  | 'awaiting_payment'
  | 'paid'
  | 'queued'
  | 'in_progress'
  | 'qa_review'
  | 'delivered'
  | 'failed'
  | 'cancelled'

export interface OrderRow {
  id: string
  product_id: string
  customer_email: string
  customer_name: string
  company: string | null
  brief: string
  amount_cents: number
  currency: string
  status: OrderStatus
  payment_mode: 'stripe' | 'stakeholder_seed' | 'invoice'
  stripe_session_id: string | null
  stripe_payment_intent: string | null
  assigned_workers: string
  work_log: string
  deliverable_markdown: string | null
  deliverable_path: string | null
  error: string | null
  created_at: string
  paid_at: string | null
  started_at: string | null
  completed_at: string | null
}

export interface WorkLogEntry {
  ts: string
  workerId: string
  workerName: string
  role: string
  action: string
}

export function addEvent(kind: string, actor: string, message: string, orderId?: string) {
  db.prepare(
    `INSERT INTO events (id, ts, kind, actor, message, order_id)
     VALUES (@id, @ts, @kind, @actor, @message, @order_id)`,
  ).run({
    id: crypto.randomUUID(),
    ts: new Date().toISOString(),
    kind,
    actor,
    message,
    order_id: orderId ?? null,
  })
}

export function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}
