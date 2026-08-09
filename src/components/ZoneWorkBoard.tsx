import type { FloorAgent } from '../lib/api'
import { inferWorkKind, WorkPreview, type WorkKind } from './WorkPreview'

function resolveWork(agent: FloorAgent): { kind: WorkKind; title: string } {
  const kind =
    (agent.workKind as WorkKind) ||
    inferWorkKind({
      department: agent.department,
      role: agent.role,
      status: agent.status,
      activity: agent.activity,
      productName: agent.currentOrder?.productName,
    })
  const title =
    agent.workTitle ||
    agent.currentOrder?.productName ||
    (agent.status === 'idle' ? 'Standing by' : agent.activity)
  return { kind, title }
}

/** Pick up to 2 notable work items for a department zone board. */
export function pickZoneWork(
  agents: FloorAgent[],
  selectedId: string | null,
): FloorAgent[] {
  const ranked = [...agents].sort((a, b) => {
    const score = (x: FloorAgent) => {
      let s = 0
      if (x.id === selectedId) s += 8
      if (x.pulse) s += 4
      if (x.status !== 'idle') s += 3
      if (x.currentOrder) s += 2
      if (x.atWorkbench) s += 1
      return s
    }
    return score(b) - score(a)
  })
  const withWork = ranked.filter((a) => a.status !== 'idle' || a.pulse || a.currentOrder)
  const picks = (withWork.length ? withWork : ranked.slice(0, 1)).slice(0, 2)
  return picks
}

export function ZoneWorkBoard({
  agents,
  color,
  selectedId,
  hidden,
  onSelect,
}: {
  agents: FloorAgent[]
  color: string
  selectedId: string | null
  hidden?: boolean
  onSelect: (id: string) => void
}) {
  const picks = pickZoneWork(agents, selectedId)
  if (!picks.length || hidden) return null

  return (
    <div className="zone-board" aria-hidden={false}>
      {picks.map((agent) => {
        const { kind, title } = resolveWork(agent)
        if (kind === 'idle' && agent.status === 'idle' && !agent.currentOrder) return null
        return (
          <button
            key={agent.id}
            type="button"
            className={`zone-board__tile ${selectedId === agent.id ? 'is-selected' : ''} ${agent.pulse ? 'is-live' : ''}`}
            style={{ ['--wp' as string]: color }}
            onClick={(e) => {
              e.stopPropagation()
              onSelect(agent.id)
            }}
            title={`${agent.name}: ${title}`}
          >
            <WorkPreview kind={kind} title={title} accent={color} compact />
            <span className="zone-board__who">{agent.name.split(/[,\s]/)[0]}</span>
          </button>
        )
      })}
    </div>
  )
}
