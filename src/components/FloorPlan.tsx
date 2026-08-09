import { DEPARTMENTS } from '../company/departments'
import type { Agent, DepartmentId } from '../company/types'

const ZONE: Record<DepartmentId, { x: number; y: number; w: number; h: number }> = {
  executive: { x: 2, y: 4, w: 36, h: 28 },
  finance: { x: 2, y: 34, w: 16, h: 18 },
  production: { x: 2, y: 54, w: 36, h: 24 },
  people: { x: 2, y: 80, w: 20, h: 16 },
  rnd: { x: 40, y: 40, w: 24, h: 28 },
  engineering: { x: 30, y: 70, w: 34, h: 26 },
  quality: { x: 64, y: 42, w: 20, h: 26 },
  security: { x: 66, y: 4, w: 32, h: 34 },
  growth: { x: 86, y: 40, w: 12, h: 28 },
  it: { x: 72, y: 72, w: 26, h: 24 },
}

interface Props {
  agents: Agent[]
  selectedId: string | null
  onSelect: (id: string) => void
  filterDept: DepartmentId | 'all'
}

export function FloorPlan({ agents, selectedId, onSelect, filterDept }: Props) {
  return (
    <div className="floor" aria-label="Company floor plan">
      <div className="floor__grid" />
      {DEPARTMENTS.map((dept) => {
        const z = ZONE[dept.id]
        const dimmed = filterDept !== 'all' && filterDept !== dept.id
        return (
          <div
            key={dept.id}
            className={`zone ${dimmed ? 'zone--dim' : ''}`}
            style={{
              left: `${z.x}%`,
              top: `${z.y}%`,
              width: `${z.w}%`,
              height: `${z.h}%`,
              ['--zone' as string]: dept.color,
            }}
          >
            <span className="zone__label">{dept.name}</span>
          </div>
        )
      })}
      {agents.map((agent) => {
        const hidden = filterDept !== 'all' && agent.department !== filterDept
        const deptColor = DEPARTMENTS.find((d) => d.id === agent.department)?.color ?? '#999'
        return (
          <button
            key={agent.id}
            type="button"
            className={`bot ${selectedId === agent.id ? 'bot--selected' : ''} ${hidden ? 'bot--hidden' : ''} bot--${agent.status}`}
            style={{
              left: `${agent.x}%`,
              top: `${agent.y}%`,
              ['--bot' as string]: deptColor,
            }}
            onClick={() => onSelect(agent.id)}
            title={`${agent.name} · ${agent.role}`}
          >
            <span className="bot__pulse" />
            <span className="bot__initial">{agent.name.slice(0, 1)}</span>
            <span className="bot__tip">
              <strong>{agent.name}</strong>
              <em>{agent.role}</em>
              <small>{agent.focus}</small>
            </span>
          </button>
        )
      })}
    </div>
  )
}
