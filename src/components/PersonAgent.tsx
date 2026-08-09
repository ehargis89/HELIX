import type { FloorAgent } from '../lib/api'
import { inferWorkKind, WorkPreview, type WorkKind } from './WorkPreview'

type PersonAgentProps = {
  agent: FloorAgent & { facing?: string; skinTone?: string; moving?: boolean }
  selected: boolean
  hidden: boolean
  onSelect: (id: string) => void
}

export function PersonAgent({ agent, selected, hidden, onSelect }: PersonAgentProps) {
  const facing = agent.facing === 'left' ? 'left' : 'right'
  const skin = agent.skinTone || '#e8c4a8'
  const atBench = Boolean(agent.atWorkbench)
  const moving = !atBench && Boolean(agent.moving ?? agent.pulse)
  const kind = (agent.workKind as WorkKind) ||
    inferWorkKind({
      department: agent.department,
      role: agent.role,
      status: agent.status,
      activity: agent.activity,
      productName: agent.currentOrder?.productName,
    })
  const workTitle =
    agent.workTitle ||
    agent.currentOrder?.productName ||
    (agent.status === 'idle' ? 'Standing by' : agent.activity)

  return (
    <button
      type="button"
      className={[
        'person',
        `person--${agent.status}`,
        `person--face-${facing}`,
        selected ? 'selected' : '',
        atBench ? 'at-bench' : moving ? 'walking' : 'idle',
        hidden ? 'hidden' : '',
        kind !== 'idle' || selected || atBench ? 'has-work' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        left: `${agent.x}%`,
        top: `${agent.y}%`,
        ['--outfit' as string]: agent.color,
        ['--skin' as string]: skin,
      }}
      onClick={() => onSelect(agent.id)}
      title={`${agent.name}: ${agent.activity}${atBench ? ' · at workbench' : ''}`}
    >
      <WorkPreview kind={kind} title={workTitle} accent={agent.color} />
      <svg className="person__svg" viewBox="0 0 40 64" aria-hidden>
        <circle className="person__head" cx="20" cy="10" r="7" />
        <path
          className="person__hair"
          d="M13 10c0-5 3.2-7.5 7-7.5S27 5 27 10c-1.2-2.4-3-3.4-7-3.4S14.4 7.6 13 10z"
        />
        <rect className="person__torso" x="12" y="18" width="16" height="18" rx="4" />
        <g className="person__arm person__arm--l">
          <rect x="7" y="19" width="5" height="14" rx="2.5" />
        </g>
        <g className="person__arm person__arm--r">
          <rect x="28" y="19" width="5" height="14" rx="2.5" />
        </g>
        <g className="person__leg person__leg--l">
          <rect x="13" y="36" width="5" height="18" rx="2.5" />
        </g>
        <g className="person__leg person__leg--r">
          <rect x="22" y="36" width="5" height="18" rx="2.5" />
        </g>
        <rect className="person__shoe" x="12" y="52" width="7" height="3" rx="1.2" />
        <rect className="person__shoe" x="21" y="52" width="7" height="3" rx="1.2" />
      </svg>
      <span className="person__label">
        <strong>{agent.name.split(/[,\s]/)[0]}</strong>
        <small>{atBench ? 'at bench' : agent.status}</small>
      </span>
      {moving && <span className="person__shadow" />}
    </button>
  )
}
