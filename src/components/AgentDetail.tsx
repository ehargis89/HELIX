import { DEPARTMENTS } from '../company/departments'
import type { Agent } from '../company/types'

interface Props {
  agent: Agent | null
}

export function AgentDetail({ agent }: Props) {
  if (!agent) {
    return (
      <section className="panel detail">
        <header className="panel__head">
          <h2>Selected Bot</h2>
        </header>
        <p className="detail__empty">Click any bot on the floor to inspect work, mood, and reporting line.</p>
      </section>
    )
  }

  const dept = DEPARTMENTS.find((d) => d.id === agent.department)

  return (
    <section className="panel detail">
      <header className="panel__head">
        <h2>{agent.name}</h2>
        <span className={`status status--${agent.status}`}>{agent.status}</span>
      </header>
      <dl className="detail__grid">
        <div>
          <dt>Role</dt>
          <dd>{agent.role}</dd>
        </div>
        <div>
          <dt>Department</dt>
          <dd style={{ color: dept?.color }}>{dept?.name}</dd>
        </div>
        <div>
          <dt>Focus</dt>
          <dd>{agent.focus}</dd>
        </div>
        <div>
          <dt>Efficiency</dt>
          <dd>{(agent.efficiency * 100).toFixed(0)}%</dd>
        </div>
        <div>
          <dt>Mood</dt>
          <dd>{(agent.mood * 100).toFixed(0)}%</dd>
        </div>
        <div>
          <dt>Output / tick</dt>
          <dd>{agent.outputPerTick}</dd>
        </div>
        <div>
          <dt>Reports to</dt>
          <dd>{agent.reportsTo ?? 'Board / Stakeholder'}</dd>
        </div>
        <div>
          <dt>Origin</dt>
          <dd>{agent.hiredByStaff ? 'Staff-hired' : 'Founding roster'}</dd>
        </div>
      </dl>
    </section>
  )
}
