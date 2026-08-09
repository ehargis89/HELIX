import { useMemo, useState } from 'react'
import { ActivityFeed } from './components/ActivityFeed'
import { AgentDetail } from './components/AgentDetail'
import { AutomationBoard } from './components/AutomationBoard'
import { FloorPlan } from './components/FloorPlan'
import { DEPARTMENTS } from './company/departments'
import type { DepartmentId } from './company/types'
import { useCompanySim } from './hooks/useCompanySim'
import './App.css'

function App() {
  const { state, toggleRunning, injectCapital, requestHireSurge } = useCompanySim()
  const [selectedId, setSelectedId] = useState<string | null>('ceo-01')
  const [filterDept, setFilterDept] = useState<DepartmentId | 'all'>('all')

  const selected = useMemo(
    () => state.agents.find((a) => a.id === selectedId) ?? null,
    [state.agents, selectedId],
  )

  const byDept = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of state.agents) {
      map.set(a.department, (map.get(a.department) ?? 0) + 1)
    }
    return map
  }, [state.agents])

  const net = state.revenueRate - state.burnRate

  return (
    <div className="app">
      <div className="atmosphere" aria-hidden />

      <header className="hero">
        <div className="hero__brand">
          <p className="hero__eyebrow">Sole stakeholder · Erik</p>
          <h1>HELIX</h1>
          <p className="hero__tag">
            An autonomous company of bots. Watch the floor, fund the bets, let staff hire the rest.
          </p>
        </div>
        <div className="hero__controls">
          <button type="button" className="btn btn--primary" onClick={toggleRunning}>
            {state.running ? 'Pause Ops' : 'Resume Ops'}
          </button>
          <button type="button" className="btn" onClick={() => injectCapital(25000)}>
            Inject $25k
          </button>
          <button type="button" className="btn" onClick={requestHireSurge}>
            Authorize Hiring Surge
          </button>
        </div>
      </header>

      <section className="metrics" aria-label="Company metrics">
        <Metric label="Cash" value={`$${Math.round(state.cash).toLocaleString()}`} />
        <Metric
          label="Net / tick"
          value={`${net >= 0 ? '+' : ''}$${Math.round(net)}`}
          tone={net >= 0 ? 'good' : 'bad'}
        />
        <Metric label="Headcount" value={String(state.agents.length)} />
        <Metric label="Backlog" value={state.backlog.toFixed(0)} />
        <Metric label="Quality" value={`${state.qualityScore.toFixed(0)}%`} />
        <Metric label="Security" value={`${state.securityPosture.toFixed(0)}%`} />
        <Metric label="Ideas" value={state.ideasPipeline.toFixed(0)} />
        <Metric label="Tick" value={`#${state.tick}`} />
      </section>

      <section className="org-strip" aria-label="Departments">
        <button
          type="button"
          className={`chip ${filterDept === 'all' ? 'chip--on' : ''}`}
          onClick={() => setFilterDept('all')}
        >
          All floors <em>{state.agents.length}</em>
        </button>
        {DEPARTMENTS.map((d) => (
          <button
            key={d.id}
            type="button"
            className={`chip ${filterDept === d.id ? 'chip--on' : ''}`}
            style={{ ['--zone' as string]: d.color }}
            onClick={() => setFilterDept(d.id)}
            title={d.brief}
          >
            {d.name} <em>{byDept.get(d.id) ?? 0}</em>
          </button>
        ))}
      </section>

      <div className="workspace">
        <div className="workspace__floor">
          <div className="floor-wrap">
            <div className="floor-wrap__label">
              <h2>Production Campus</h2>
              <p>Live positions update as bots work, meet, hire, and clear quality gates.</p>
            </div>
            <FloorPlan
              agents={state.agents}
              selectedId={selectedId}
              onSelect={setSelectedId}
              filterDept={filterDept}
            />
          </div>
        </div>
        <aside className="workspace__side">
          <AgentDetail agent={selected} />
          <ActivityFeed events={state.events} />
        </aside>
      </div>

      <AutomationBoard areas={state.automations} />

      <section className="panel roster">
        <header className="panel__head">
          <h2>Full Roster</h2>
          <span>Founding + staff-hired AI workers</span>
        </header>
        <div className="roster__table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Dept</th>
                <th>Status</th>
                <th>Focus</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {state.agents.map((a) => (
                <tr
                  key={a.id}
                  className={selectedId === a.id ? 'is-selected' : ''}
                  onClick={() => setSelectedId(a.id)}
                >
                  <td>{a.name}</td>
                  <td>{a.role}</td>
                  <td>{a.department}</td>
                  <td>
                    <span className={`status status--${a.status}`}>{a.status}</span>
                  </td>
                  <td>{a.focus}</td>
                  <td>{a.hiredByStaff ? 'Staff' : 'Founding'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <footer className="footer">
        <p>
          HELIX Ops · Stakeholder dashboard · Staff (CEO / CHO / department leads) determine
          additional AI hires as load rises.
        </p>
      </footer>
    </div>
  )
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone?: 'good' | 'bad'
}) {
  return (
    <div className={`metric ${tone ? `metric--${tone}` : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

export default App
