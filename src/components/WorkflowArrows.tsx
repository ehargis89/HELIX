import type { FloorFlow } from '../lib/api'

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
              <path d="M0,0 L10,5 L0,10 Z" fill={f.active ? f.color : 'rgba(200,210,205,0.4)'} />
            </marker>
          ))}
        </defs>
        {flows.map((f, i) => {
          const bend = f.kind === 'support' ? 0.22 + (i % 3) * 0.03 : 0.12 + (i % 2) * 0.04
          const d = curvePath(f.x1, f.y1, f.x2, f.y2, bend)
          return (
            <g
              key={f.id}
              className={`flow-edge flow-edge--${f.kind} ${f.active ? 'flow-edge--active' : ''}`}
              style={{ ['--flow' as string]: f.color }}
            >
              <path className="flow-edge__glow" d={d} fill="none" />
              <path
                className="flow-edge__line"
                d={d}
                fill="none"
                markerEnd={`url(#arrow-${f.id})`}
              />
            </g>
          )
        })}
      </svg>
      {flows
        .filter((f) => f.active)
        .map((f, i) => {
          const bend = f.kind === 'support' ? 0.16 + (i % 3) * 0.02 : 0.08 + (i % 2) * 0.03
          const mid = labelPoint(f.x1, f.y1, f.x2, f.y2, bend)
          return (
            <span
              key={`lbl-${f.id}`}
              className={`flow-label flow-label--${f.kind} flow-label--active`}
              style={{
                left: `${mid.x}%`,
                top: `${mid.y}%`,
                ['--flow' as string]: f.color,
              }}
            >
              {f.label}
            </span>
          )
        })}
    </div>
  )
}
