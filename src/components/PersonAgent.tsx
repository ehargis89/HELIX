import type { FloorAgent } from '../lib/api'

type PersonAgentProps = {
  agent: FloorAgent & { facing?: string; skinTone?: string; moving?: boolean }
  selected: boolean
  hidden: boolean
  onSelect: (id: string) => void
}

function idlePrompt(agent: FloorAgent): string {
  const role = agent.role.toLowerCase()
  const dept = agent.department
  if (role.includes('ceo')) return 'Waiting on the next commitment…'
  if (role.includes('cfo') || dept === 'finance') return 'Books clear. Standing by…'
  if (role.includes('counsel') || dept === 'legal') return 'No review in queue…'
  if (role.includes('cyber') || role.includes('ciso') || role.includes('security') || dept === 'security')
    return 'Threat surface quiet…'
  if (role.includes('marketing') || dept === 'marketing') return 'Campaign desk open…'
  if (role.includes('program')) return 'Portfolio steady…'
  if (role.includes('project') || dept === 'pmo') return 'Ready for next job…'
  if (role.includes('lean') || dept === 'lean') return 'Gemba walk queued…'
  if (role.includes('qa') || role.includes('quality') || dept === 'quality') return 'Gate idle…'
  if (role.includes('growth') || dept === 'growth') return 'Hunting the next lead…'
  if (dept === 'editing' || role.includes('edit')) return 'NLE idle — waiting on a cut…'
  if (dept === 'waste' || role.includes('waste')) return 'Bins clear — muda watch…'
  if (dept === 'maintenance' || role.includes('maintenance') || role.includes('maint'))
    return 'Preventive schedule clear…'
  if (role.includes('manufacturing')) return 'Line balanced — standing by…'
  if (dept === 'production' || role.includes('floor') || role.includes('production'))
    return 'Line ready…'
  if (dept === 'engineering' || role.includes('engineer') || role.includes('cto'))
    return 'Systems green…'
  if (dept === 'it') return 'Cluster healthy…'
  if (dept === 'rnd' || role.includes('research')) return 'Lab on standby…'
  if (role.includes('cho') || dept === 'people') return 'Capacity open…'
  return 'Standing by for work…'
}

export function PersonAgent({ agent, selected, hidden, onSelect }: PersonAgentProps) {
  const facing = agent.facing === 'left' ? 'left' : 'right'
  const skin = agent.skinTone || '#e8c4a8'
  const atBench = Boolean(agent.atWorkbench)
  const idleStill =
    agent.status === 'idle' && !agent.currentOrderId && !atBench
  const moving = !atBench && !idleStill && Boolean(agent.moving ?? agent.pulse)
  const prompt = idleStill ? idlePrompt(agent) : null

  return (
    <button
      type="button"
      className={[
        'person',
        `person--${agent.status}`,
        `person--face-${facing}`,
        selected ? 'selected' : '',
        atBench ? 'at-bench' : moving ? 'walking' : 'idle',
        idleStill ? 'still' : '',
        prompt ? 'has-idle-prompt' : '',
        hidden ? 'hidden' : '',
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
      {prompt ? (
        <span className="person__prompt" role="presentation">
          {prompt}
        </span>
      ) : null}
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
        <small>{atBench ? 'at bench' : idleStill ? 'standing by' : agent.status}</small>
      </span>
      {moving && <span className="person__shadow" />}
    </button>
  )
}
