import { addEvent, db } from '../db.js'
import { runAudienceResearch, runMarketResearch } from '../marketing/research.js'
import { runRndDevelopment } from '../rnd/develop.js'
import { DEFAULT_CHANNEL } from '../youtube/channel.js'
import { queueBatch, queueVideo } from '../youtube/pipeline.js'
import { setWorkerStatus } from './roster.js'
import { runTrainingSessions } from './training.js'

interface IdleBot {
  id: string
  name: string
  role: string
  department: string
  jobsCompleted: number
}

type MicroTask = {
  focus: string
  lastAction: string
  event: string
  holdMs: number
}

const GROWTH_TASKS: MicroTask[] = [
  {
    focus: `Subscribe funnel audit for ${DEFAULT_CHANNEL.handle}`,
    lastAction: 'Mapped first-30s Subscribe asks',
    event: 'Audited subscribe conversion beats on recent kits',
    holdMs: 7000,
  },
  {
    focus: 'Audience return-visit research',
    lastAction: 'Listed binge/series hooks for next slate',
    event: 'Researched series hooks that earn return viewers',
    holdMs: 6500,
  },
  {
    focus: 'Comment-prompt lab',
    lastAction: 'Drafted community prompts that invite replies',
    event: 'Wrote comment prompts to turn lurkers into subscribers',
    holdMs: 6000,
  },
]

const MEDIA_TASKS: MicroTask[] = [
  {
    focus: 'Thumbnail A/B sketches for Subscribe CTR',
    lastAction: 'Sketched 3 thumb overlays with Subscribe cue',
    event: 'Tested thumbnail treatments aimed at follows',
    holdMs: 7500,
  },
  {
    focus: 'End-screen layout for Part 2 / Subscribe',
    lastAction: 'Locked end-screen Subscribe + next-video slots',
    event: 'Refined end screens for subscriber conversion',
    holdMs: 7000,
  },
  {
    focus: 'Shorts bridge cuts to long-form',
    lastAction: 'Outlined Shorts → long-form subscribe bridges',
    event: 'Planned Shorts bridges that grow the list',
    holdMs: 6500,
  },
]

const MARKETING_TASKS: MicroTask[] = [
  {
    focus: 'Audience demand research for max-view topics',
    lastAction: 'Filed audience research for the editorial board',
    event: 'Researched what the public wants to watch for max views',
    holdMs: 9000,
  },
  {
    focus: 'Market research — demand vs saturation',
    lastAction: 'Filed market research brief',
    event: 'Mapped market demand vs saturation for upload opportunities',
    holdMs: 9000,
  },
  {
    focus: 'Subscribe CTA copy without sounding spammy',
    lastAction: 'Rewrote pinned Subscribe asks',
    event: 'Improved Subscribe CTA language for pinned comments',
    holdMs: 6000,
  },
]

const EDIT_TASKS: MicroTask[] = [
  {
    focus: 'Retention cut patterns for first 15s',
    lastAction: 'Logged pattern-interrupt checklist',
    event: 'Documented retention cuts that protect early watch time',
    holdMs: 7000,
  },
  {
    focus: 'Lower-third Subscribe reminder pack',
    lastAction: 'Built on-screen Subscribe reminder kit',
    event: 'Prepared lower-thirds that remind viewers to Subscribe',
    holdMs: 6500,
  },
]

const PROD_TASKS: MicroTask[] = [
  {
    focus: 'VO cold-open bank for subscribe hooks',
    lastAction: 'Drafted 5 cold opens that earn a follow',
    event: 'Stocked cold-open lines for subscribe-first scripts',
    holdMs: 7000,
  },
  {
    focus: 'B-roll shot list for faceless series',
    lastAction: 'Expanded reusable B-roll list',
    event: 'Expanded B-roll list for faster pack turnaround',
    holdMs: 6000,
  },
]

const RND_TASKS: MicroTask[] = [
  {
    focus: 'Develop next video format prototype',
    lastAction: 'Filed format development brief',
    event: 'Researched and developed a new video format for the floor',
    holdMs: 9000,
  },
  {
    focus: 'Improve narrated render pipeline',
    lastAction: 'Filed pipeline development note',
    event: 'Developed a production-pipeline improvement',
    holdMs: 9000,
  },
  {
    focus: 'Prototype AI host / tooling spike',
    lastAction: 'Filed R&D prototype brief',
    event: 'Ran an R&D prototype spike for better videos',
    holdMs: 9000,
  },
]

const DEFAULT_TASKS: MicroTask[] = [
  {
    focus: `Support ${DEFAULT_CHANNEL.handle} subscribe push`,
    lastAction: 'Cleared a support task for the YouTube floor',
    event: 'Helped the YouTube subscribe growth push',
    holdMs: 5500,
  },
]

/** Cap queued+ready kits so idle feeding doesn't spam the channel. */
const MAX_YT_PIPELINE = 8
const YT_FEED_COOLDOWN_MS = 12 * 60 * 1000

let lastYtFeedAt = 0
const held = new Set<string>()

function listIdleBots(limit = 8): IdleBot[] {
  return db
    .prepare(
      `SELECT id, name, role, department, jobs_completed as jobsCompleted
       FROM workers
       WHERE status = 'idle'
         AND current_order_id IS NULL
         AND COALESCE(base_role, role) NOT IN ('CEO')
       ORDER BY
         CASE department
           WHEN 'growth' THEN 0
           WHEN 'media' THEN 1
           WHEN 'marketing' THEN 2
           WHEN 'rnd' THEN 3
           WHEN 'editing' THEN 4
           WHEN 'production' THEN 5
           WHEN 'training' THEN 6
           ELSE 9
         END,
         jobs_completed ASC
       LIMIT ?`,
    )
    .all(limit) as IdleBot[]
}

function ytBacklog() {
  const row = db
    .prepare(
      `SELECT
         SUM(CASE WHEN status IN ('queued','failed') THEN 1 ELSE 0 END) as queued,
         SUM(CASE WHEN status IN ('scripting','voice_brief','visual_brief','editing','qa') THEN 1 ELSE 0 END) as inflight,
         SUM(CASE WHEN status = 'ready' THEN 1 ELSE 0 END) as ready
       FROM yt_videos WHERE channel_id = ?`,
    )
    .get(DEFAULT_CHANNEL.id) as { queued: number; inflight: number; ready: number }
  return {
    queued: Number(row?.queued || 0),
    inflight: Number(row?.inflight || 0),
    ready: Number(row?.ready || 0),
  }
}

function pickTask(bot: IdleBot): MicroTask {
  const pool =
    bot.department === 'growth' || bot.id.startsWith('growth')
      ? GROWTH_TASKS
      : bot.department === 'media'
        ? MEDIA_TASKS
        : bot.department === 'marketing'
          ? MARKETING_TASKS
          : bot.department === 'editing'
            ? EDIT_TASKS
            : bot.department === 'production'
              ? PROD_TASKS
              : bot.department === 'rnd'
                ? RND_TASKS
                : DEFAULT_TASKS
  const salt = bot.jobsCompleted + bot.id.length + Math.floor(Date.now() / 60000)
  return pool[salt % pool.length]!
}

function assignMicroTask(bot: IdleBot): boolean {
  if (held.has(bot.id)) return false

  // Marketing idle work: real audience / market research for max views.
  if (bot.department === 'marketing' || bot.id === 'mkt-01') {
    held.add(bot.id)
    const doAudience = Math.floor(Date.now() / 60000) % 2 === 0
    void (async () => {
      try {
        if (doAudience) {
          await runAudienceResearch({ researcherId: bot.id, researcherName: bot.name })
        } else {
          await runMarketResearch({ researcherId: bot.id, researcherName: bot.name })
        }
      } catch (err) {
        addEvent(
          'ops',
          bot.name,
          `Marketing research idle job failed (${err instanceof Error ? err.message : String(err)})`,
        )
        setWorkerStatus(bot.id, 'idle', 'Campaign studio ready', null, 'Research recovery')
      } finally {
        held.delete(bot.id)
      }
    })()
    return true
  }

  // R&D idle work: research & develop formats / pipelines / prototypes.
  if (bot.department === 'rnd') {
    held.add(bot.id)
    void (async () => {
      try {
        await runRndDevelopment({ developerId: bot.id, developerName: bot.name })
      } catch (err) {
        addEvent(
          'ops',
          bot.name,
          `R&D development idle job failed (${err instanceof Error ? err.message : String(err)})`,
        )
        setWorkerStatus(bot.id, 'idle', 'R&D lab ready', null, 'Development recovery')
      } finally {
        held.delete(bot.id)
      }
    })()
    return true
  }

  const task = pickTask(bot)
  held.add(bot.id)
  setWorkerStatus(bot.id, 'working', task.focus, null, task.lastAction)
  addEvent('work', bot.name, `${task.event} · idle fill for ${DEFAULT_CHANNEL.handle}`)

  setTimeout(() => {
    try {
      // Only clear if they weren't claimed by a real order mid-task
      const row = db
        .prepare(`SELECT status, current_order_id as oid FROM workers WHERE id = ?`)
        .get(bot.id) as { status: string; oid: string | null } | undefined
      if (row && row.status === 'working' && !row.oid) {
        setWorkerStatus(
          bot.id,
          'idle',
          `Ready — last: ${task.lastAction}`,
          null,
          task.lastAction,
        )
      }
    } finally {
      held.delete(bot.id)
    }
  }, task.holdMs)

  return true
}

/**
 * Keep the floor moving when paid/YT queues are quiet.
 * Priority: feed subscribe-growth YouTube slate, then give idle bots useful desk work.
 */
export async function pumpIdleWork() {
  const idle = listIdleBots(12).filter((b) => !held.has(b.id))
  if (!idle.length) return { assigned: 0, queuedVideos: 0 }

  let queuedVideos = 0
  const backlog = ytBacklog()
  const pipeline = backlog.queued + backlog.inflight + backlog.ready
  const growthOrMediaIdle = idle.some(
    (b) => b.department === 'growth' || b.department === 'media',
  )
  const cooledDown = Date.now() - lastYtFeedAt > YT_FEED_COOLDOWN_MS

  // 1) Keep a small YouTube backlog for subscribe growth when the team is idle
  if (pipeline < MAX_YT_PIPELINE && backlog.queued + backlog.inflight === 0 && growthOrMediaIdle && cooledDown) {
    try {
      const ids = await queueBatch(1)
      queuedVideos = ids.length
      lastYtFeedAt = Date.now()
      addEvent(
        'growth',
        'Growth Lead',
        `Idle dispatcher queued ${ids.length} subscribe-growth episode(s) for ${DEFAULT_CHANNEL.handle}`,
      )
    } catch (err) {
      queueVideo({
        title: `Why viewers bounce before Subscribe — fix for ${DEFAULT_CHANNEL.handle}`,
      })
      queuedVideos = 1
      lastYtFeedAt = Date.now()
      addEvent(
        'ops',
        'Growth Lead',
        `Idle dispatcher fallback queue (${err instanceof Error ? err.message : String(err)})`,
      )
    }
  }

  // 2) Occasional coaching when trainers are idle and the line already has work
  const trainersIdle = idle.filter((b) => b.department === 'training')
  if (trainersIdle.length && backlog.queued + backlog.inflight > 0 && Math.random() < 0.25) {
    try {
      runTrainingSessions({
        orderId: `idle-train-${Date.now().toString(36)}`,
        productName: `${DEFAULT_CHANNEL.handle} subscribe push`,
        shareCents: 40,
        maxSessions: 1,
      })
    } catch {
      // non-fatal
    }
  }

  // 3) Desk micro-tasks so idle faces get moving work
  const stillIdle = listIdleBots(8).filter((b) => !held.has(b.id))
  let assigned = 0
  for (const bot of stillIdle) {
    if (assigned >= 4) break
    if (bot.role === 'CHO' && assigned >= 2) continue
    if (assignMicroTask(bot)) assigned += 1
  }

  return { assigned, queuedVideos }
}

let pumping = false

export async function runIdleWorkPump() {
  if (pumping) return
  pumping = true
  try {
    await pumpIdleWork()
  } finally {
    pumping = false
  }
}
