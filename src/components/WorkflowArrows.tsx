import type { FloorFlow } from '../lib/api'

type PacketKind = 'doc' | 'coin' | 'shield' | 'check' | 'box' | 'spark' | 'signal' | 'clip'

/** Quadratic control point offset perpendicular to the chord. */
function curvePath(x1: number, y1: number, x2: number, y2: number, bend = 0.18): string {
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy) || 1
  const cx = mx - (dy / len) * len * bend
  const cy = my + (dx / len) * len * bend
  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`
}

function labelPoint(x1: number, y1: number, x2: number, y2: number, bend = 0.18) {
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy) || 1
  return {
    x: mx - (dy / len) * len * bend * 0.55,
    y: my + (dx / len) * len * bend * 0.55,
  }
}

function bendFor(flow: FloorFlow, index: number): number {
  return flow.kind === 'support' ? 0.16 + (index % 3) * 0.02 : 0.1 + (index % 2) * 0.03
}

function packetKind(flow: FloorFlow): PacketKind {
  const id = flow.id
  if (id === 'cash' || id === 'fund' || id === 'win') return 'coin'
  if (id === 'scrub' || id === 'kaizen' || id === 'legal-qa') return 'shield'
  if (id === 'muda' || id === 'scrub-waste' || id === 'recycle') return 'box'
  if (id === 'qa' || id === 'pm-gate' || id === 'clear') return 'check'
  if (
    id === 'ship' ||
    id === 'pack' ||
    id === 'pack-dock' ||
    id === 'dispatch' ||
    id === 'last-mile' ||
    id === 'plan' ||
    id === 'staff'
  )
    return 'box'
  if (id === 'creative' || id === 'demand' || id === 'portfolio' || id === 'research') return 'spark'
  if (
    id === 'cut' ||
    id === 'assembly' ||
    id === 'thumb-cut' ||
    id === 'shorts' ||
    id === 'media-brief' ||
    id === 'media-cut' ||
    id === 'media-thumb' ||
    id === 'syndicate' ||
    id === 'media-ship'
  )
    return 'spark'
  if (
    id === 'provision' ||
    id === 'tooling' ||
    id === 'playbook' ||
    id === 'standard' ||
    id === 'preflight' ||
    id === 'line-ready' ||
    id === 'edit-pm' ||
    id === 'pm-loop'
  )
    return 'signal'
  if (id === 'counsel' || id === 'intake') return 'clip'
  return 'doc'
}

function PacketGlyph({ kind }: { kind: PacketKind }) {
  switch (kind) {
    case 'coin':
      return (
        <g>
          <circle r="1.35" fill="currentColor" opacity="0.95" />
          <text textAnchor="middle" dominantBaseline="central" fontSize="1.35" fill="#0a1014" fontWeight="700">
            $
          </text>
        </g>
      )
    case 'shield':
      return (
        <g>
          <path d="M0-1.5 L1.3-0.9 V0.3 C1.3 1.1 0.6 1.6 0 1.85 C-0.6 1.6 -1.3 1.1 -1.3 0.3 V-0.9 Z" fill="currentColor" />
          <path d="M-0.45 0.05 L-0.1 0.4 L0.55-0.4" fill="none" stroke="#0a1014" strokeWidth="0.28" />
        </g>
      )
    case 'check':
      return (
        <g>
          <rect x="-1.3" y="-1.3" width="2.6" height="2.6" rx="0.45" fill="currentColor" />
          <path d="M-0.7 0.05 L-0.2 0.55 L0.85-0.65" fill="none" stroke="#0a1014" strokeWidth="0.35" />
        </g>
      )
    case 'box':
      return (
        <g>
          <path d="M-1.4-0.2 L0-1.1 L1.4-0.2 L1.4 1 L0 1.85 L-1.4 1 Z" fill="currentColor" />
          <path d="M-1.4-0.2 L0 0.65 L1.4-0.2 M0 0.65 V1.85" fill="none" stroke="#0a1014" strokeWidth="0.22" opacity="0.55" />
        </g>
      )
    case 'spark':
      return (
        <g>
          <circle r="1.35" fill="currentColor" />
          <path d="M0-0.85 L0.25-0.15 L0.95 0 L0.25 0.15 L0 0.85 L-0.25 0.15 L-0.95 0 L-0.25-0.15 Z" fill="#0a1014" />
        </g>
      )
    case 'signal':
      return (
        <g>
          <circle r="1.35" fill="currentColor" />
          <path
            d="M-0.7 0.35 C-0.35-0.15 0.35-0.15 0.7 0.35 M-0.4 0.55 C-0.15 0.2 0.15 0.2 0.4 0.55"
            fill="none"
            stroke="#0a1014"
            strokeWidth="0.28"
          />
          <circle cx="0" cy="0.75" r="0.18" fill="#0a1014" />
        </g>
      )
    case 'clip':
      return (
        <g>
          <rect x="-1.1" y="-1.4" width="2.2" height="2.8" rx="0.25" fill="currentColor" />
          <path d="M-0.55-0.7 H0.55 M-0.55-0.15 H0.55 M-0.55 0.4 H0.25" stroke="#0a1014" strokeWidth="0.25" />
        </g>
      )
    default:
      return (
        <g>
          <rect x="-1.15" y="-1.4" width="2.3" height="2.8" rx="0.3" fill="currentColor" />
          <path d="M-0.55-0.55 H0.55 M-0.55 0 H0.55 M-0.55 0.55 H0.25" stroke="#0a1014" strokeWidth="0.25" />
        </g>
      )
  }
}

function FlowPacket({
  pathId,
  kind,
  color,
  active,
  delaySec,
  durationSec,
}: {
  pathId: string
  kind: PacketKind
  color: string
  active: boolean
  delaySec: number
  durationSec: number
}) {
  return (
    <g
      className={`flow-packet ${active ? 'flow-packet--active' : 'flow-packet--idle'}`}
      style={{ color, ['--packet-delay' as string]: `${delaySec}s` }}
    >
      <g>
        <PacketGlyph kind={kind} />
        <animateMotion
          dur={`${durationSec}s`}
          begin={`${delaySec}s`}
          repeatCount="indefinite"
          rotate="auto"
        >
          <mpath href={`#${pathId}`} />
        </animateMotion>
      </g>
    </g>
  )
}

export function WorkflowArrows({
  flows,
  dimmed,
}: {
  flows: FloorFlow[]
  dimmed?: boolean
}) {
  if (!flows.length) return null

  return (
    <div className={`workflow-layer ${dimmed ? 'workflow-layer--dim' : ''}`} aria-hidden>
      <svg className="workflow-arrows" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          {flows.map((f) => (
            <marker
              key={`m-${f.id}`}
              id={`arrow-${f.id}`}
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto"
              markerUnits="strokeWidth"
            >
              <path
                d="M0,0 L10,5 L0,10 Z"
                fill={
                  f.bottleneck ? '#e07a3a' : f.active ? f.color : 'rgba(200,210,205,0.4)'
                }
              />
            </marker>
          ))}
        </defs>
        {flows.map((f, i) => {
          const bend = bendFor(f, i)
          const d = curvePath(f.x1, f.y1, f.x2, f.y2, bend)
          const pathId = `flow-path-${f.id}`
          const kind = packetKind(f)
          const dur = f.kind === 'main' ? 2.4 : 3.2
          const bottleneck = Boolean(f.bottleneck)
          return (
            <g
              key={f.id}
              className={[
                'flow-edge',
                `flow-edge--${f.kind}`,
                f.active ? 'flow-edge--active' : '',
                bottleneck ? 'flow-edge--bottleneck' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{ ['--flow' as string]: bottleneck ? '#e07a3a' : f.color }}
            >
              <path id={pathId} className="flow-edge__track" d={d} fill="none" />
              <path className="flow-edge__glow" d={d} fill="none" />
              <path
                className="flow-edge__line"
                d={d}
                fill="none"
                markerEnd={`url(#arrow-${f.id})`}
              />
              {f.active ? (
                <>
                  <FlowPacket
                    pathId={pathId}
                    kind={kind}
                    color={f.color}
                    active
                    delaySec={(i % 5) * 0.35}
                    durationSec={dur}
                  />
                  <FlowPacket
                    pathId={pathId}
                    kind={kind}
                    color={f.color}
                    active
                    delaySec={(i % 5) * 0.35 + dur / 2}
                    durationSec={dur}
                  />
                </>
              ) : null}
            </g>
          )
        })}
      </svg>
      {flows
        .filter((f) => f.active || f.bottleneck)
        .map((f) => {
          const bend = bendFor(f, flows.findIndex((x) => x.id === f.id))
          const mid = labelPoint(f.x1, f.y1, f.x2, f.y2, bend)
          return (
            <span
              key={`lbl-${f.id}`}
              className={[
                'flow-label',
                `flow-label--${f.kind}`,
                f.active ? 'flow-label--active' : '',
                f.bottleneck ? 'flow-label--bottleneck' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{
                left: `${mid.x}%`,
                top: `${mid.y}%`,
                ['--flow' as string]: f.bottleneck ? '#e07a3a' : f.color,
              }}
            >
              {f.bottleneck ? `Stuck · ${f.label}` : f.label}
            </span>
          )
        })}
    </div>
  )
}
