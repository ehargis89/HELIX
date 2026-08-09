export type BenchStyle =
  | 'production'
  | 'lab'
  | 'code'
  | 'qa'
  | 'lean'
  | 'pmo'
  | 'marketing'
  | 'media'
  | 'editing'
  | 'maintenance'
  | 'shipping'
  | 'waste'
  | 'training'
  | 'legal'
  | 'finance'
  | 'security'
  | 'growth'
  | 'desk'

export function Workbench({
  x,
  y,
  color,
  style,
  occupied,
  label,
  hidden,
}: {
  x: number
  y: number
  color: string
  style: BenchStyle
  occupied: boolean
  label: string
  hidden?: boolean
}) {
  return (
    <div
      className={`bench bench--${style} ${occupied ? 'bench--hot' : ''} ${hidden ? 'bench--hidden' : ''}`}
      style={{
        left: `${x}%`,
        top: `${y}%`,
        ['--bench' as string]: color,
      }}
      aria-hidden
    >
      <svg className="bench__svg" viewBox="0 0 120 70" aria-hidden>
        {/* floor shadow */}
        <ellipse cx="60" cy="64" rx="48" ry="5" fill="rgba(0,0,0,0.35)" />
        {/* table top */}
        <rect x="8" y="34" width="104" height="12" rx="2" className="bench__top" />
        {/* legs */}
        <rect x="14" y="46" width="6" height="16" className="bench__leg" />
        <rect x="100" y="46" width="6" height="16" className="bench__leg" />
        {/* monitor / gear by style */}
        {style === 'code' || style === 'security' || style === 'growth' ? (
          <>
            <rect x="28" y="8" width="40" height="26" rx="2" className="bench__screen" />
            <rect x="42" y="30" width="12" height="4" className="bench__leg" />
            <rect x="72" y="12" width="28" height="20" rx="2" className="bench__screen bench__screen--2" />
          </>
        ) : null}
        {style === 'production' ? (
          <>
            <rect x="20" y="14" width="50" height="20" rx="2" className="bench__screen" />
            <rect x="78" y="18" width="22" height="14" rx="2" className="bench__tool" />
            <circle cx="89" cy="25" r="4" fill="rgba(200,164,90,0.7)" />
          </>
        ) : null}
        {style === 'lab' ? (
          <>
            <rect x="24" y="10" width="36" height="24" rx="2" className="bench__screen" />
            <path d="M70 30c0-8 6-14 12-14s12 6 12 14v4H70z" className="bench__tool" />
            <circle cx="82" cy="18" r="5" fill="none" stroke="rgba(158,182,224,0.9)" strokeWidth="2" />
          </>
        ) : null}
        {style === 'qa' ? (
          <>
            <rect x="26" y="12" width="44" height="22" rx="2" className="bench__screen" />
            <path d="M80 16h16v18H80z" className="bench__tool" />
            <path d="M84 24l4 4 8-8" fill="none" stroke="#6dcaa8" strokeWidth="2" />
          </>
        ) : null}
        {style === 'lean' ? (
          <>
            <rect x="22" y="12" width="40" height="22" rx="2" className="bench__screen" />
            <rect x="68" y="14" width="8" height="18" className="bench__tool" />
            <rect x="78" y="20" width="8" height="12" className="bench__tool" />
            <rect x="88" y="17" width="8" height="15" className="bench__tool" />
            <path d="M70 40h24" stroke="rgba(238,243,241,0.4)" strokeWidth="1.2" />
          </>
        ) : null}
        {style === 'pmo' ? (
          <>
            <rect x="20" y="10" width="48" height="24" rx="2" className="bench__screen" />
            <path d="M28 16h32M28 22h24M28 28h28" stroke="rgba(238,243,241,0.45)" strokeWidth="1.2" />
            <rect x="74" y="14" width="22" height="20" rx="2" className="bench__tool" />
            <path d="M78 20h14M78 26h10" stroke="rgba(238,243,241,0.4)" strokeWidth="1.1" />
          </>
        ) : null}
        {style === 'marketing' ? (
          <>
            <rect x="22" y="10" width="44" height="24" rx="2" className="bench__screen" />
            <circle cx="44" cy="22" r="7" fill="none" stroke="rgba(232,154,176,0.85)" strokeWidth="1.6" />
            <rect x="74" y="14" width="22" height="20" rx="2" className="bench__tool" />
            <path d="M78 20h14M78 26h12M78 32h10" stroke="rgba(238,243,241,0.45)" strokeWidth="1.1" />
          </>
        ) : null}
        {style === 'media' ? (
          <>
            <rect x="18" y="8" width="50" height="26" rx="2" className="bench__screen" />
            <rect x="24" y="12" width="16" height="10" rx="1" fill="rgba(47,143,154,0.45)" />
            <path d="M46 14h16M46 19h12M46 24h14" stroke="rgba(238,243,241,0.45)" strokeWidth="1.1" />
            <circle cx="32" cy="28" r="2.2" fill="rgba(109,202,168,0.85)" />
            <rect x="76" y="12" width="22" height="20" rx="2" className="bench__tool" />
            <path d="M80 18h14M80 24h10M80 30h12" stroke="rgba(238,243,241,0.4)" strokeWidth="1.1" />
          </>
        ) : null}
        {style === 'editing' ? (
          <>
            <rect x="18" y="8" width="52" height="26" rx="2" className="bench__screen" />
            <rect x="24" y="12" width="18" height="10" rx="1" fill="rgba(139,90,158,0.45)" />
            <path d="M48 14h16M48 19h12M48 24h14" stroke="rgba(238,243,241,0.45)" strokeWidth="1.1" />
            <rect x="24" y="28" width="8" height="3" fill="rgba(109,202,168,0.8)" />
            <rect x="34" y="28" width="12" height="3" fill="rgba(200,164,90,0.8)" />
            <rect x="48" y="28" width="14" height="3" fill="rgba(224,122,106,0.75)" />
            <rect x="78" y="14" width="20" height="18" rx="2" className="bench__tool" />
          </>
        ) : null}
        {style === 'maintenance' ? (
          <>
            <rect x="22" y="10" width="40" height="24" rx="2" className="bench__screen" />
            <circle cx="42" cy="22" r="7" fill="none" stroke="rgba(196,165,116,0.9)" strokeWidth="1.8" />
            <path d="M42 15v3M42 26v3M35 22h3M46 22h3" stroke="rgba(196,165,116,0.85)" strokeWidth="1.2" />
            <rect x="72" y="12" width="10" height="22" rx="1" className="bench__tool" />
            <rect x="86" y="16" width="10" height="18" rx="1" className="bench__tool" />
            <path d="M74 40h24" stroke="rgba(238,243,241,0.35)" strokeWidth="1.1" />
          </>
        ) : null}
        {style === 'shipping' ? (
          <>
            <rect x="20" y="12" width="40" height="22" rx="2" className="bench__screen" />
            <path d="M28 18h24v10H28z" className="bench__tool" />
            <path d="M32 22h8M32 26h12" stroke="rgba(238,243,241,0.5)" strokeWidth="1.1" />
            <rect x="68" y="14" width="28" height="20" rx="2" className="bench__tool" />
            <path d="M72 20h20M72 26h14M72 32h18" stroke="rgba(238,243,241,0.4)" strokeWidth="1.1" />
            <circle cx="90" cy="18" r="2.2" fill="rgba(109,202,168,0.85)" />
          </>
        ) : null}
        {style === 'waste' ? (
          <>
            <rect x="24" y="12" width="36" height="22" rx="2" className="bench__screen" />
            <path d="M32 16h16l2 14H30z" className="bench__tool" />
            <path d="M30 16h20" stroke="rgba(168,184,146,0.8)" strokeWidth="1.2" />
            <rect x="70" y="14" width="24" height="20" rx="2" className="bench__tool" />
            <path d="M74 20h16M74 26h12M74 32h14" stroke="rgba(238,243,241,0.4)" strokeWidth="1.1" />
          </>
        ) : null}
        {style === 'training' ? (
          <>
            <rect x="20" y="10" width="44" height="24" rx="2" className="bench__screen" />
            <path d="M28 16h28M28 22h22M28 28h24" stroke="rgba(238,243,241,0.45)" strokeWidth="1.1" />
            <circle cx="84" cy="22" r="10" fill="none" stroke="rgba(196,154,108,0.9)" strokeWidth="1.6" />
            <path d="M84 16v6l4 3" stroke="rgba(196,154,108,0.95)" strokeWidth="1.4" fill="none" />
            <rect x="72" y="34" width="24" height="8" rx="1" className="bench__tool" />
          </>
        ) : null}
        {style === 'legal' || style === 'finance' || style === 'desk' ? (
          <>
            <rect x="22" y="12" width="38" height="22" rx="2" className="bench__screen" />
            <path d="M68 14h28v24H68z" className="bench__tool" />
            <path d="M74 22h16M74 28h12M74 34h14" stroke="rgba(238,243,241,0.45)" strokeWidth="1.2" />
          </>
        ) : null}
        {/* keyboard / surface detail */}
        <rect x="30" y="38" width="36" height="5" rx="1" fill="rgba(0,0,0,0.35)" />
        {occupied && (
          <rect x="18" y="10" width="8" height="3" rx="1" fill="#6dcaa8">
            <animate attributeName="opacity" values="0.35;1;0.35" dur="1.4s" repeatCount="indefinite" />
          </rect>
        )}
      </svg>
      <span className="bench__label">{label}</span>
    </div>
  )
}

export function benchStyleFor(department: string, role: string): BenchStyle {
  const r = role.toLowerCase()
  if (department === 'production' || r.includes('production') || r.includes('floor')) return 'production'
  if (department === 'rnd' || r.includes('research')) return 'lab'
  if (department === 'engineering' || department === 'it' || r.includes('engineer') || r.includes('systems'))
    return 'code'
  if (department === 'quality' || r.includes('qa') || r.includes('quality')) return 'qa'
  if (department === 'legal' || r.includes('counsel')) return 'legal'
  if (department === 'finance' || r.includes('cfo') || r.includes('finance')) return 'finance'
  if (department === 'security' || r.includes('security') || r.includes('ciso')) return 'security'
  if (department === 'marketing' || r.includes('marketing')) return 'marketing'
  if (department === 'media' || r.includes('media')) return 'media'
  if (department === 'editing' || r.includes('edit')) return 'editing'
  if (department === 'maintenance' || r.includes('maintenance') || r.includes('maint')) return 'maintenance'
  if (department === 'shipping' || r.includes('shipping') || r.includes('dispatch')) return 'shipping'
  if (department === 'waste' || r.includes('waste') || r.includes('scrap') || r.includes('recycle'))
    return 'waste'
  if (department === 'training' || r.includes('train') || r.includes('coach') || r.includes('academy'))
    return 'training'
  if (department === 'growth') return 'growth'
  if (department === 'lean' || r.includes('lean') || r.includes('5s') || r.includes('kaizen')) return 'lean'
  if (department === 'pmo' || r.includes('project') || r.includes('program')) return 'pmo'
  return 'desk'
}
