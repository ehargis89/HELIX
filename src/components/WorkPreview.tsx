export type WorkKind =
  | 'content'
  | 'youtube'
  | 'social'
  | 'legal'
  | 'code'
  | 'security'
  | 'finance'
  | 'research'
  | 'qa'
  | 'lean'
  | 'pmo'
  | 'marketing'
  | 'media'
  | 'edit'
  | 'maintenance'
  | 'shipping'
  | 'waste'
  | 'training'
  | 'meeting'
  | 'idle'

const TITLES: Record<WorkKind, string> = {
  content: 'Drafting article',
  youtube: 'Video pack',
  social: 'Social cut',
  legal: 'Legal review',
  code: 'Improving code',
  security: 'Security scan',
  finance: 'Cash model',
  research: 'Research brief',
  qa: 'QA checklist',
  lean: 'Lean / 5S',
  pmo: 'Delivery plan',
  marketing: 'Campaign creative',
  media: 'Media run-of-show',
  edit: 'Timeline edit',
  maintenance: 'Line preflight',
  shipping: 'Dispatch pack',
  waste: 'Waste sweep',
  training: 'Coaching session',
  meeting: 'Team sync',
  idle: 'Standby desk',
}

export function WorkPreview({
  kind,
  title,
  accent,
  compact = false,
}: {
  kind: WorkKind
  title?: string
  accent: string
  compact?: boolean
}) {
  const label = title || TITLES[kind]
  return (
    <span
      className={`work-preview work-preview--${kind} ${compact ? 'work-preview--compact' : ''}`}
      style={{ ['--wp' as string]: accent }}
    >
      <svg className="work-preview__art" viewBox="0 0 96 64" aria-hidden>
        <defs>
          <linearGradient id={`g-${kind}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.85" />
            <stop offset="100%" stopColor="#0d1418" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="94" height="62" rx="6" fill={`url(#g-${kind})`} stroke="rgba(255,255,255,0.18)" />
        {kind === 'content' && <ContentArt />}
        {kind === 'youtube' && <YoutubeArt />}
        {kind === 'social' && <SocialArt />}
        {kind === 'legal' && <LegalArt />}
        {kind === 'code' && <CodeArt />}
        {kind === 'security' && <SecurityArt />}
        {kind === 'finance' && <FinanceArt />}
        {kind === 'research' && <ResearchArt />}
        {kind === 'qa' && <QaArt />}
        {kind === 'lean' && <LeanArt />}
        {kind === 'pmo' && <PmoArt />}
        {kind === 'marketing' && <MarketingArt />}
        {kind === 'media' && <MediaArt />}
        {kind === 'edit' && <EditArt />}
        {kind === 'maintenance' && <MaintenanceArt />}
        {kind === 'shipping' && <ShippingArt />}
        {kind === 'waste' && <WasteArt />}
        {kind === 'training' && <TrainingArt />}
        {kind === 'meeting' && <MeetingArt />}
        {kind === 'idle' && <IdleArt />}
      </svg>
      <span className="work-preview__caption">{label}</span>
    </span>
  )
}

function ContentArt() {
  return (
    <g fill="none" stroke="#eef3f1" strokeWidth="1.4">
      <rect x="18" y="12" width="40" height="40" rx="3" fill="rgba(255,255,255,0.08)" />
      <path d="M24 22h28M24 28h24M24 34h26M24 40h18" />
      <circle cx="70" cy="22" r="8" fill="rgba(200,164,90,0.35)" stroke="#c8a45a" />
      <path d="M66 22h8M70 18v8" stroke="#c8a45a" />
    </g>
  )
}

function YoutubeArt() {
  return (
    <g>
      <rect x="14" y="14" width="68" height="36" rx="5" fill="rgba(0,0,0,0.35)" stroke="#eef3f1" strokeWidth="1.2" />
      <polygon points="42,24 42,40 56,32" fill="#e07a6a" />
      <rect x="20" y="44" width="20" height="3" rx="1" fill="rgba(255,255,255,0.35)" />
      <rect x="44" y="44" width="30" height="3" rx="1" fill="rgba(255,255,255,0.2)" />
    </g>
  )
}

function SocialArt() {
  return (
    <g>
      <rect x="34" y="8" width="28" height="48" rx="6" fill="rgba(0,0,0,0.4)" stroke="#eef3f1" strokeWidth="1.2" />
      <rect x="38" y="14" width="20" height="32" rx="2" fill="rgba(61,139,122,0.45)" />
      <circle cx="48" cy="50" r="2" fill="#eef3f1" />
      <path d="M16 20c8 4 12 4 20 0" stroke="#c8a45a" strokeWidth="1.4" fill="none" />
      <path d="M60 28c8 4 12 4 20 0" stroke="#7eb0d0" strokeWidth="1.4" fill="none" />
    </g>
  )
}

function LegalArt() {
  return (
    <g fill="none" stroke="#eef3f1" strokeWidth="1.3">
      <path d="M24 14h30l8 8v28H24z" fill="rgba(255,255,255,0.08)" />
      <path d="M54 14v8h8" />
      <path d="M30 30h28M30 36h24M30 42h20" />
      <path d="M68 40l6 10H62z" fill="#c8a45a" stroke="#c8a45a" />
    </g>
  )
}

function CodeArt() {
  return (
    <g fill="none" stroke="#9ec9ff" strokeWidth="1.4">
      <rect x="12" y="12" width="72" height="40" rx="4" fill="rgba(0,0,0,0.35)" stroke="#eef3f1" />
      <path d="M28 26l-8 6 8 6M48 26l8 6-8 6M36 24l6 20" />
    </g>
  )
}

function SecurityArt() {
  return (
    <g>
      <path
        d="M48 10l22 8v14c0 14-10 22-22 26C36 54 26 46 26 32V18z"
        fill="rgba(212,93,76,0.35)"
        stroke="#e07a6a"
        strokeWidth="1.4"
      />
      <path d="M40 32l6 6 12-14" fill="none" stroke="#eef3f1" strokeWidth="2" />
    </g>
  )
}

function FinanceArt() {
  return (
    <g fill="none" stroke="#6dcaa8" strokeWidth="1.5">
      <rect x="12" y="12" width="72" height="40" rx="4" fill="rgba(0,0,0,0.3)" stroke="#eef3f1" />
      <path d="M22 42V30M34 42V24M46 42V28M58 42V18M70 42V26" />
      <path d="M20 20c12 2 20 10 28 8s16-12 28-10" stroke="#c8a45a" />
    </g>
  )
}

function ResearchArt() {
  return (
    <g fill="none" stroke="#9eb6e0" strokeWidth="1.4">
      <circle cx="40" cy="26" r="12" fill="rgba(91,127,214,0.25)" />
      <path d="M48 34l14 16" strokeWidth="3" strokeLinecap="round" />
      <path d="M20 48h24" stroke="#eef3f1" />
      <circle cx="34" cy="24" r="2" fill="#eef3f1" stroke="none" />
    </g>
  )
}

function QaArt() {
  return (
    <g>
      <rect x="18" y="12" width="60" height="40" rx="4" fill="rgba(0,0,0,0.3)" stroke="#eef3f1" strokeWidth="1.2" />
      <path d="M28 24h8l4 8 12-16" fill="none" stroke="#6dcaa8" strokeWidth="2.2" />
      <path d="M28 40h36M28 46h24" stroke="rgba(255,255,255,0.35)" strokeWidth="1.3" />
    </g>
  )
}

function LeanArt() {
  return (
    <g>
      <rect x="14" y="12" width="68" height="40" rx="4" fill="rgba(0,0,0,0.3)" stroke="#a8c49a" strokeWidth="1.2" />
      <path d="M22 20h12v28H22zM38 28h12v20H38zM54 24h12v24H54z" fill="rgba(122,158,106,0.35)" stroke="#7a9e6a" />
      <path d="M22 48h52" stroke="#eef3f1" strokeWidth="1.2" />
      <circle cx="72" cy="18" r="5" fill="none" stroke="#c8a45a" strokeWidth="1.4" />
      <path d="M70 18h4M72 16v4" stroke="#c8a45a" strokeWidth="1.2" />
    </g>
  )
}

function PmoArt() {
  return (
    <g>
      <rect x="14" y="12" width="68" height="40" rx="4" fill="rgba(0,0,0,0.3)" stroke="#9eb6c4" strokeWidth="1.2" />
      <path d="M22 22h52M22 32h52M22 42h36" stroke="rgba(238,243,241,0.35)" strokeWidth="1.2" />
      <rect x="22" y="18" width="18" height="8" rx="1" fill="rgba(107,143,158,0.55)" stroke="#6b8f9e" />
      <rect x="44" y="28" width="22" height="8" rx="1" fill="rgba(200,164,90,0.4)" stroke="#c8a45a" />
      <rect x="28" y="38" width="14" height="8" rx="1" fill="rgba(109,202,168,0.4)" stroke="#6dcaa8" />
    </g>
  )
}

function MarketingArt() {
  return (
    <g>
      <rect x="14" y="12" width="68" height="40" rx="4" fill="rgba(0,0,0,0.3)" stroke="#e89ab0" strokeWidth="1.2" />
      <circle cx="34" cy="30" r="12" fill="rgba(196,90,122,0.35)" stroke="#c45a7a" />
      <path d="M48 18h26v28H48z" fill="rgba(255,255,255,0.06)" stroke="#eef3f1" strokeWidth="1.1" />
      <path d="M54 26h14M54 32h10M54 38h16" stroke="rgba(238,243,241,0.5)" strokeWidth="1.2" />
      <path d="M28 30h12" stroke="#eef3f1" strokeWidth="1.4" />
    </g>
  )
}

function MediaArt() {
  return (
    <g>
      <rect x="12" y="12" width="72" height="40" rx="4" fill="rgba(0,0,0,0.3)" stroke="#6dcaa8" strokeWidth="1.2" />
      <rect x="18" y="18" width="30" height="18" rx="2" fill="rgba(47,143,154,0.4)" stroke="#2f8f9a" />
      <path d="M28 24l8 5-8 5z" fill="#eef3f1" />
      <path d="M54 20h22M54 26h16M54 32h20" stroke="rgba(238,243,241,0.5)" strokeWidth="1.2" />
      <rect x="18" y="42" width="12" height="5" fill="rgba(109,202,168,0.75)" />
      <rect x="32" y="42" width="16" height="5" fill="rgba(200,164,90,0.7)" />
      <rect x="50" y="42" width="14" height="5" fill="rgba(47,143,154,0.75)" />
      <rect x="66" y="42" width="12" height="5" fill="rgba(224,122,106,0.7)" />
    </g>
  )
}

function EditArt() {
  return (
    <g>
      <rect x="12" y="14" width="72" height="36" rx="4" fill="rgba(0,0,0,0.35)" stroke="#c9a0d8" strokeWidth="1.2" />
      <rect x="18" y="20" width="28" height="16" rx="2" fill="rgba(139,90,158,0.45)" stroke="#8b5a9e" />
      <path d="M52 22h24M52 28h18M52 34h22" stroke="rgba(238,243,241,0.5)" strokeWidth="1.2" />
      <rect x="18" y="40" width="10" height="5" fill="rgba(109,202,168,0.7)" />
      <rect x="30" y="40" width="14" height="5" fill="rgba(200,164,90,0.7)" />
      <rect x="46" y="40" width="20" height="5" fill="rgba(139,90,158,0.7)" />
      <rect x="68" y="40" width="10" height="5" fill="rgba(224,122,106,0.7)" />
    </g>
  )
}

function MaintenanceArt() {
  return (
    <g>
      <rect x="14" y="12" width="68" height="40" rx="4" fill="rgba(0,0,0,0.3)" stroke="#c4a574" strokeWidth="1.2" />
      <circle cx="36" cy="30" r="11" fill="none" stroke="#9a7a4a" strokeWidth="2.2" />
      <path d="M36 19v4M36 37v4M25 30h4M43 30h4M28 22l3 3M41 35l3 3M28 38l3-3M41 25l3-3" stroke="#c4a574" strokeWidth="1.4" />
      <path d="M52 22h22M52 30h18M52 38h20" stroke="rgba(238,243,241,0.45)" strokeWidth="1.2" />
    </g>
  )
}

function ShippingArt() {
  return (
    <g>
      <rect x="14" y="12" width="68" height="40" rx="4" fill="rgba(0,0,0,0.3)" stroke="#7eb0d0" strokeWidth="1.2" />
      <path d="M26 22h28v22H26z" fill="rgba(92,143,173,0.4)" stroke="#5c8fad" strokeWidth="1.3" />
      <path d="M30 28h20M30 34h16M30 40h12" stroke="rgba(238,243,241,0.5)" strokeWidth="1.1" />
      <path d="M58 20h18l6 10v14H58z" fill="rgba(255,255,255,0.06)" stroke="#eef3f1" strokeWidth="1.1" />
      <circle cx="64" cy="40" r="3" fill="none" stroke="#6dcaa8" strokeWidth="1.2" />
      <circle cx="76" cy="40" r="3" fill="none" stroke="#6dcaa8" strokeWidth="1.2" />
    </g>
  )
}

function WasteArt() {
  return (
    <g>
      <rect x="14" y="12" width="68" height="40" rx="4" fill="rgba(0,0,0,0.3)" stroke="#a8b892" strokeWidth="1.2" />
      <path d="M30 20h20l3 24H27z" fill="rgba(107,122,82,0.45)" stroke="#6b7a52" strokeWidth="1.3" />
      <path d="M28 20h24M36 16h8" stroke="#a8b892" strokeWidth="1.4" />
      <path d="M58 22h18v24H58z" fill="rgba(255,255,255,0.05)" stroke="#eef3f1" strokeWidth="1.1" />
      <path d="M62 28h10M62 34h8M62 40h12" stroke="rgba(238,243,241,0.45)" strokeWidth="1.1" />
    </g>
  )
}

function TrainingArt() {
  return (
    <g>
      <rect x="14" y="12" width="68" height="40" rx="4" fill="rgba(0,0,0,0.3)" stroke="#c49a6c" strokeWidth="1.2" />
      <circle cx="34" cy="28" r="10" fill="rgba(154,107,74,0.4)" stroke="#9a6b4a" strokeWidth="1.3" />
      <circle cx="34" cy="24" r="3.5" fill="rgba(238,243,241,0.25)" stroke="#eef3f1" strokeWidth="1.1" />
      <path d="M26 36c2-5 6-7 8-7s6 2 8 7" fill="none" stroke="#eef3f1" strokeWidth="1.2" />
      <path d="M52 20h22M52 28h18M52 36h20" stroke="rgba(238,243,241,0.5)" strokeWidth="1.2" />
      <circle cx="70" cy="44" r="5" fill="none" stroke="#c8a45a" strokeWidth="1.3" />
      <path d="M70 41v3l2 1.5" stroke="#c8a45a" strokeWidth="1.2" fill="none" />
    </g>
  )
}

function MeetingArt() {
  return (
    <g fill="rgba(255,255,255,0.12)" stroke="#eef3f1" strokeWidth="1.2">
      <circle cx="30" cy="24" r="7" />
      <circle cx="48" cy="20" r="7" />
      <circle cx="66" cy="24" r="7" />
      <path d="M18 48c2-10 8-14 12-14s10 4 12 10M42 48c1-8 6-12 12-12s11 5 12 12M58 48c1-7 5-10 10-10" fill="none" />
    </g>
  )
}

function IdleArt() {
  return (
    <g fill="none" stroke="rgba(238,243,241,0.55)" strokeWidth="1.2">
      <rect x="20" y="18" width="56" height="30" rx="3" fill="rgba(255,255,255,0.05)" />
      <path d="M28 28h40M28 34h28M28 40h32" />
      <circle cx="78" cy="14" r="5" stroke="#8a9a94" />
    </g>
  )
}

export function inferWorkKind(input: {
  department: string
  role: string
  status: string
  activity: string
  productName?: string | null
}): WorkKind {
  const hay = `${input.activity} ${input.role} ${input.productName || ''} ${input.department}`.toLowerCase()
  if (input.status === 'meeting') return 'meeting'
  if (hay.includes('youtube') || hay.includes('yt ') || hay.includes('video') || hay.includes('vo brief'))
    return 'youtube'
  if (
    hay.includes('tiktok') ||
    hay.includes('reel') ||
    hay.includes('social') ||
    hay.includes('shorts') ||
    hay.includes('distribute') ||
    hay.includes('syndicat')
  )
    return 'social'
  if (hay.includes('counsel') || hay.includes('legal') || hay.includes('compliance')) return 'legal'
  if (
    hay.includes('security') ||
    hay.includes('pii') ||
    hay.includes('scrub') ||
    hay.includes('ciso') ||
    hay.includes('cyber') ||
    hay.includes('threat')
  )
    return 'security'
  if (hay.includes('qa') || hay.includes('quality') || hay.includes('inspect')) return 'qa'
  if (
    hay.includes('training') ||
    hay.includes('coach') ||
    hay.includes('drill') ||
    hay.includes('academy') ||
    hay.includes('curriculum') ||
    input.department === 'training'
  )
    return 'training'
  if (
    hay.includes('lean') ||
    hay.includes('5s') ||
    hay.includes('kaizen') ||
    hay.includes('muda') ||
    hay.includes('gemba') ||
    hay.includes('standard work')
  )
    return 'lean'
  if (
    hay.includes('project manager') ||
    hay.includes('program manager') ||
    hay.includes('portfolio') ||
    hay.includes('timeline') ||
    hay.includes('blocker') ||
    hay.includes('kickoff') ||
    hay.includes('pmo')
  )
    return 'pmo'
  if (
    hay.includes('marketing') ||
    hay.includes('campaign') ||
    hay.includes('messaging') ||
    hay.includes('positioning') ||
    hay.includes('brand')
  )
    return 'marketing'
  if (
    hay.includes('media agent') ||
    hay.includes('media kit') ||
    hay.includes('run-of-show') ||
    hay.includes('platform cut') ||
    hay.includes('media desk') ||
    input.department === 'media'
  )
    return 'media'
  if (
    hay.includes('edit') ||
    hay.includes('b-roll') ||
    hay.includes('cutdown') ||
    hay.includes('caption burn') ||
    hay.includes('nle') ||
    hay.includes('assembly cut')
  )
    return 'edit'
  if (
    hay.includes('maintenance') ||
    hay.includes('preflight') ||
    hay.includes('preventive') ||
    hay.includes('station pm') ||
    hay.includes('tooling check')
  )
    return 'maintenance'
  if (
    hay.includes('shipping') ||
    hay.includes('dispatch') ||
    hay.includes('manifest') ||
    hay.includes('labeling') ||
    hay.includes('last mile')
  )
    return 'shipping'
  if (
    hay.includes('waste') ||
    hay.includes('scrap') ||
    hay.includes('purge') ||
    hay.includes('recycle') ||
    hay.includes('compost') ||
    (hay.includes('muda') && hay.includes('sweep'))
  )
    return 'waste'
  if (hay.includes('research') || hay.includes('r&d') || hay.includes('hypothesis')) return 'research'
  if (hay.includes('finance') || hay.includes('cash') || hay.includes('cfo') || hay.includes('ledger'))
    return 'finance'
  if (
    hay.includes('engineer') ||
    hay.includes('api') ||
    hay.includes('code') ||
    hay.includes('sandbox') ||
    hay.includes('cluster')
  )
    return 'code'
  if (
    hay.includes('content') ||
    hay.includes('article') ||
    hay.includes('draft') ||
    hay.includes('production') ||
    hay.includes('sprint')
  )
    return 'content'
  if (input.status === 'idle') return 'idle'
  if (input.department === 'production' || input.department === 'growth') return 'content'
  if (input.department === 'engineering' || input.department === 'it') return 'code'
  if (input.department === 'security') return 'security'
  if (input.department === 'legal') return 'legal'
  if (input.department === 'quality') return 'qa'
  if (input.department === 'lean') return 'lean'
  if (input.department === 'pmo') return 'pmo'
  if (input.department === 'marketing') return 'marketing'
  if (input.department === 'media') return 'media'
  if (input.department === 'editing') return 'edit'
  if (input.department === 'maintenance') return 'maintenance'
  if (input.department === 'shipping') return 'shipping'
  if (input.department === 'waste') return 'waste'
  if (input.department === 'training') return 'training'
  if (input.department === 'rnd') return 'research'
  if (input.department === 'finance') return 'finance'
  return 'idle'
}
