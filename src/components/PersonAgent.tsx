import type { FloorAgent } from '../lib/api'

type PersonAgentProps = {
  agent: FloorAgent & { facing?: string; skinTone?: string; moving?: boolean }
  selected: boolean
  hidden: boolean
  onSelect: (id: string) => void
}

type Mood = NonNullable<FloorAgent['mood']>

function idlePrompt(agent: FloorAgent): string {
  const role = agent.role.toLowerCase()
  const dept = agent.department
  if (role.includes('ceo')) return 'Waiting on the next commitment…'
  if (role.includes('cfo') || dept === 'finance') return 'Books clear. Standing by…'
  if (role.includes('counsel') || dept === 'legal') return 'No review in queue…'
  if (role.includes('cyber') || role.includes('ciso') || role.includes('security') || dept === 'security')
    return 'Threat surface quiet…'
  if (role.includes('marketing') || dept === 'marketing') return 'Campaign desk open…'
  if (role.includes('media') || dept === 'media') return 'Media desk clear — waiting on a brief…'
  if (role.includes('program')) return 'Portfolio steady…'
  if (role.includes('project') || dept === 'pmo') return 'Ready for next job…'
  if (role.includes('lean') || dept === 'lean') return 'Kaizen ready — next bottleneck…'
  if (role.includes('qa') || role.includes('quality') || dept === 'quality') return 'Gate idle…'
  if (role.includes('growth') || dept === 'growth') return 'Hunting the next lead…'
  if (dept === 'editing' || role.includes('edit')) return 'NLE idle — waiting on a cut…'
  if (dept === 'shipping' || role.includes('shipping')) return 'Dock clear — ready to dispatch…'
  if (dept === 'waste' || role.includes('waste')) return 'Bins clear — muda watch…'
  if (dept === 'maintenance' || role.includes('maintenance') || role.includes('maint'))
    return 'Preventive schedule clear…'
  if (role.includes('manufacturing')) return 'Line balanced — standing by…'
  if (dept === 'production' || role.includes('floor') || role.includes('production'))
    return 'Line ready…'
  if (
    agent.id === 'eng-03' ||
    (role.includes('software engineer') && agent.focus.toLowerCase().includes('code'))
  )
    return 'Refactor backlog clear — standing by…'
  if (dept === 'engineering' || role.includes('engineer') || role.includes('cto'))
    return 'Systems green…'
  if (dept === 'it') return 'Cluster healthy…'
  if (dept === 'rnd' || role.includes('research')) return 'Lab on standby…'
  if (role.includes('cho') || dept === 'people') return 'Capacity open…'
  if (dept === 'training' || role.includes('train') || role.includes('coach'))
    return role.includes('lead') || agent.id === 'train-01'
      ? 'Academy open — next cohort…'
      : 'Drills stocked — waiting on enroll…'
  return 'Standing by for work…'
}

function browPaths(mood: Mood): { left: string; right: string } {
  switch (mood) {
    case 'tense':
      return {
        left: 'M15.2 7.6 L18.4 8.6',
        right: 'M21.6 8.6 L24.8 7.6',
      }
    case 'focused':
      return {
        left: 'M15.4 7.9 L18.5 8.4',
        right: 'M21.5 8.4 L24.6 7.9',
      }
    case 'curious':
      return {
        left: 'M15.3 8.2 L18.5 7.6',
        right: 'M21.5 7.4 L24.7 7.9',
      }
    case 'tired':
      return {
        left: 'M15.2 8.6 Q16.8 9.4 18.5 8.8',
        right: 'M21.5 8.8 Q23.2 9.4 24.8 8.6',
      }
    case 'happy':
    case 'proud':
      return {
        left: 'M15.3 8.1 L18.5 7.5',
        right: 'M21.5 7.5 L24.7 8.1',
      }
    default:
      return {
        left: 'M15.4 8 L18.5 7.9',
        right: 'M21.5 7.9 L24.6 8',
      }
  }
}

function mouthPath(mood: Mood): string {
  switch (mood) {
    case 'happy':
      return 'M16.4 12.6c1.3 1.6 5.9 1.6 7.2 0'
    case 'proud':
      return 'M16.2 12.4c1.5 2 6.1 2 7.6 0'
    case 'tense':
      return 'M16.6 13.4c1.2-1.3 5.6-1.3 6.8 0'
    case 'focused':
      return 'M17.2 13.1h5.6'
    case 'curious':
      return 'M19.2 12.4c.9 0 1.5.7 1.5 1.2s-.6 1.1-1.5 1.1-1.5-.6-1.5-1.1.6-1.2 1.5-1.2z'
    case 'tired':
      return 'M17 13.3c1.1.35 3.9.35 5 0'
    default:
      return 'M17.1 12.9c1.1.7 3.7.7 4.8 0'
  }
}

function eyeRadii(mood: Mood): { rx: number; ry: number } {
  if (mood === 'tired') return { rx: 1.05, ry: 0.55 }
  if (mood === 'curious') return { rx: 1.15, ry: 1.2 }
  if (mood === 'focused') return { rx: 0.95, ry: 1.05 }
  if (mood === 'tense') return { rx: 1.05, ry: 0.85 }
  return { rx: 1, ry: 1 }
}

export function PersonAgent({ agent, selected, hidden, onSelect }: PersonAgentProps) {
  const facing = agent.facing === 'left' ? 'left' : 'right'
  const skin = agent.skinTone || '#e8c4a8'
  const mood: Mood = agent.mood || 'calm'
  const atBench = Boolean(agent.atWorkbench)
  const idleStill = agent.status === 'idle' && !agent.currentOrderId && !atBench
  const moving = !atBench && !idleStill && Boolean(agent.moving ?? agent.pulse)
  const prompt = idleStill ? idlePrompt(agent) : null
  const brows = browPaths(mood)
  const eyes = eyeRadii(mood)

  return (
    <button
      type="button"
      className={[
        'person',
        `person--${agent.status}`,
        `person--face-${facing}`,
        `person--mood-${mood}`,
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
      title={`${agent.name}: ${mood} · ${agent.activity}${atBench ? ' · at workbench' : ''}`}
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
        <g className="person__face">
          <ellipse
            className="person__eye person__eye--l"
            cx="17.2"
            cy="10.1"
            rx={eyes.rx}
            ry={eyes.ry}
          />
          <ellipse
            className="person__eye person__eye--r"
            cx="22.8"
            cy="10.1"
            rx={eyes.rx}
            ry={eyes.ry}
          />
          <path className="person__brow person__brow--l" d={brows.left} />
          <path className="person__brow person__brow--r" d={brows.right} />
          <path className="person__mouth" d={mouthPath(mood)} />
        </g>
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
        <strong>
          {agent.name.split(/[,\s]/)[0]}
          {(agent.level ?? 0) > 0 ? ` · L${agent.level}` : ''}
        </strong>
        <small>{(agent.level ?? 0) > 0 ? `${mood} · promoted` : mood}</small>
      </span>
      {moving && <span className="person__shadow" />}
    </button>
  )
}
