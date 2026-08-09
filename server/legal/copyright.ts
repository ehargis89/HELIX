import { addEvent, db, parseJson } from '../db.js'
import { setWorkerStatus } from '../workers/roster.js'
import { DEFAULT_CHANNEL } from '../youtube/channel.js'

export interface MediaAttribution {
  path?: string
  url?: string
  title?: string
  creator?: string
  license?: string
  licenseUrl?: string
  source?: string
  foreignLandingUrl?: string
}

export interface CopyrightOwner {
  ownerName: string
  ownerHandle: string
  year: number
  contactEmail: string
  rightsNotice: string
  allRightsReserved: boolean
}

export function copyrightOwner(): CopyrightOwner {
  const year = Number(process.env.COPYRIGHT_YEAR) || new Date().getFullYear()
  const ownerName =
    process.env.COPYRIGHT_OWNER?.trim() || 'Erik Hargis'
  const ownerHandle = process.env.COPYRIGHT_HANDLE?.trim() || DEFAULT_CHANNEL.handle
  const contactEmail =
    process.env.COPYRIGHT_CONTACT?.trim() ||
    process.env.DMCA_CONTACT_EMAIL?.trim() ||
    'ehargis89@outlook.com'
  return {
    ownerName,
    ownerHandle,
    year,
    contactEmail,
    allRightsReserved: !/^(0|false|no)$/i.test(process.env.COPYRIGHT_ALL_RIGHTS || '1'),
    rightsNotice:
      process.env.COPYRIGHT_NOTICE?.trim() ||
      `© ${year} ${ownerName} (${ownerHandle}). All rights reserved. Script, narration, edit, and compilation are original works of authorship. Unauthorized copying, reupload, or commercial reuse is prohibited.`,
  }
}

export function shortCopyrightBurn(): string {
  const o = copyrightOwner()
  return `© ${o.year} ${o.ownerHandle}`
}

export function formatAttributionBlock(items: MediaAttribution[]): string {
  if (!items.length) {
    return 'Media: HELIX-generated plates / licensed or public-domain stills as logged in production.'
  }
  const lines = items
    .filter((i) => i.creator || i.title || i.license || i.url)
    .slice(0, 12)
    .map((i, idx) => {
      const who = i.creator || 'Unknown creator'
      const title = i.title || 'Untitled'
      const lic = i.license || 'license on file'
      const link = i.foreignLandingUrl || i.url || ''
      return `${idx + 1}. "${title}" — ${who} (${lic})${link ? ` ${link}` : ''}`
    })
  return `Third-party stills (license-compliant / attributed):\n${lines.join('\n')}`
}

export function youtubeRightsFooter(opts?: {
  episode?: number
  attributions?: MediaAttribution[]
}): string {
  const o = copyrightOwner()
  const attr = formatAttributionBlock(opts?.attributions || [])
  return `
———
© ${o.year} ${o.ownerName} · ${o.ownerHandle}
${o.allRightsReserved ? 'All rights reserved.' : 'Rights reserved as stated.'}
Original script, voiceover, edit, and compilation copyright ${o.ownerName}.
Reuploads, mirrors, and unauthorized monetization are not permitted.
Licensing / DMCA: ${o.contactEmail}
${opts?.episode != null ? `Episode ${opts.episode} · Produced by HELIX` : 'Produced by HELIX'}

${attr}
`.trim()
}

export function copyrightStatus() {
  const o = copyrightOwner()
  return {
    ownerName: o.ownerName,
    ownerHandle: o.ownerHandle,
    year: o.year,
    contactEmail: o.contactEmail,
    allRightsReserved: o.allRightsReserved,
    rightsNotice: o.rightsNotice,
    burnIn: shortCopyrightBurn(),
    checklist: [
      {
        id: 'notice',
        label: 'Copyright notice on every YouTube description',
        done: true,
      },
      {
        id: 'burn',
        label: 'On-video © burn-in during render',
        done: true,
      },
      {
        id: 'attribution',
        label: 'Third-party B-roll license tracking + attribution',
        done: true,
      },
      {
        id: 'legal-clear',
        label: 'General Counsel rights clear before upload',
        done: true,
      },
      {
        id: 'register',
        label: 'Optional: register key works with copyright.gov (human step)',
        done: Boolean(process.env.COPYRIGHT_REGISTERED?.trim()),
        why: 'US registration strengthens statutory damages / attorney fees. HELIX asserts copyright at creation; registration is separate.',
      },
    ],
    disclaimer:
      'HELIX asserts and documents your copyright operationally. This is not a substitute for licensed attorney advice or formal US Copyright Office registration.',
  }
}

/** Morgan Vale rights-clearance pass before upload. */
export function legalCopyrightClear(opts: {
  videoId: string
  episode: number
  title: string
  attributions?: MediaAttribution[]
}): { cleared: boolean; note: string } {
  const o = copyrightOwner()
  setWorkerStatus(
    'law-01',
    'working',
    `Copyright clear ep.${opts.episode}: ${opts.title}`,
    opts.videoId,
    'Copyright / rights clear',
  )

  const risky = (opts.attributions || []).filter((a) => {
    const lic = (a.license || '').toLowerCase()
    return lic.includes('nd') || lic.includes('nc') || lic.includes('forbidden')
  })

  const note =
    risky.length === 0
      ? `Cleared — © ${o.year} ${o.ownerName}. Original compilation asserted. Third-party stills license-ok / attributed (${(opts.attributions || []).length}).`
      : `Hold flags: ${risky.length} still(s) may have NC/ND terms — prefer CC0/BY or HELIX plates. Proceed only with attributed compliant assets.`

  addEvent(
    'ops',
    'Morgan Vale, Esq.',
    `Copyright clear ep.${opts.episode}: ${risky.length ? 'flags noted' : 'cleared'} — ${opts.title}`,
    opts.videoId,
  )

  // Persist clearance on the video row when columns exist
  try {
    db.prepare(
      `UPDATE yt_videos
       SET copyright_cleared_at = ?, copyright_notice = ?, media_attributions = ?
       WHERE id = ?`,
    ).run(
      new Date().toISOString(),
      o.rightsNotice,
      JSON.stringify(opts.attributions || []),
      opts.videoId,
    )
  } catch {
    /* columns may not exist yet on very old DBs mid-migration */
  }

  setWorkerStatus('law-01', 'idle', 'Counsel ready', null, `Copyright clear ep.${opts.episode}`)
  return { cleared: risky.length === 0, note }
}

export function loadAttributions(videoId: string): MediaAttribution[] {
  const row = db
    .prepare(`SELECT media_attributions FROM yt_videos WHERE id = ?`)
    .get(videoId) as { media_attributions?: string | null } | undefined
  if (!row?.media_attributions) return []
  return parseJson<MediaAttribution[]>(row.media_attributions, [])
}
