import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PersonAgent } from '../components/PersonAgent'
import { Workbench, type BenchStyle } from '../components/Workbench'
import { WorkflowArrows } from '../components/WorkflowArrows'
import { ZoneWorkBoard } from '../components/ZoneWorkBoard'
import { api, type FloorAgent, type FloorSnapshot } from '../lib/api'

export function Floor() {
  const [snap, setSnap] = useState<FloorSnapshot | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [filterDept, setFilterDept] = useState<string | 'all'>('all')
  const [live, setLive] = useState(false)

  useEffect(() => {
    let es: EventSource | null = null
    let poll: number | undefined

    const apply = (data: FloorSnapshot) => {
      setSnap(data)
      setSelectedId((prev) => prev ?? data.agents.find((a) => a.pulse)?.id ?? data.agents[0]?.id ?? null)
    }

    void api<FloorSnapshot>('/api/ops/floor').then(apply).catch(() => undefined)

    try {
      es = new EventSource('/api/ops/floor/stream')
      es.onopen = () => setLive(true)
      es.onmessage = (ev) => {
        try {
          apply(JSON.parse(ev.data) as FloorSnapshot)
          setLive(true)
        } catch {
          /* ignore malformed frames */
        }
      }
      es.onerror = () => {
        setLive(false)
        es?.close()
        es = null
        poll = window.setInterval(() => {
          void api<FloorSnapshot>('/api/ops/floor').then(apply)
        }, 1000)
      }
    } catch {
      poll = window.setInterval(() => {
        void api<FloorSnapshot>('/api/ops/floor').then(apply)
      }, 1000)
    }

    return () => {
      es?.close()
      if (poll) window.clearInterval(poll)
    }
  }, [])

  const selected = useMemo(
    () => snap?.agents.find((a) => a.id === selectedId) ?? null,
    [snap, selectedId],
  )

  async function runJob(productId: string) {
    await api('/api/ops/seed-demo-order', {
      method: 'POST',
      body: JSON.stringify({ productId }),
    })
  }

  if (!snap) {
    return <div className="page">Connecting to live floor…</div>
  }

  return (
    <div className="floor-page">
      <header className="floor-top">
        <div>
          <p className="eyebrow">
            Live campus · {snap.stakeholder}
            <span className={`live-dot ${live ? 'on' : ''}`}>{live ? 'SSE live' : 'Polling'}</span>
          </p>
          <h1>HELIX Floor</h1>
          <p className="lede">
            Each department box holds its people, benches, and work tile. Arrows show the pipeline.
          </p>
        </div>
        <div className="floor-top__actions">
          <Link className="btn" to="/distribute">
            Platforms
          </Link>
          <Link className="btn" to="/youtube">
            YouTube
          </Link>
          <Link className="btn" to="/ops">
            Ops
          </Link>
          <Link className="btn" to="/">
            Storefront
          </Link>
          <button type="button" className="btn btn-primary" onClick={() => void runJob('content-sprint')}>
            Run content job
          </button>
        </div>
      </header>

      <section className="floor-metrics">
        <div className="metric">
          <span>Headcount</span>
          <strong>{snap.metrics.headcount}</strong>
        </div>
        <div className="metric">
          <span>Active now</span>
          <strong>{snap.metrics.activeAgents}</strong>
        </div>
        <div className="metric">
          <span>Jobs in flight</span>
          <strong>{snap.metrics.inFlightOrders}</strong>
        </div>
        <div className="metric">
          <span>Workbenches</span>
          <strong>{snap.metrics.workbenches ?? snap.benches?.length ?? 0}</strong>
        </div>
        <div className="metric">
          <span>Live hops</span>
          <strong>{snap.metrics.activeFlows ?? snap.flows?.filter((f) => f.active).length ?? 0}</strong>
        </div>
        <div
          className={`metric ${
            (snap.metrics.criticalBottlenecks ?? 0) > 0
              ? 'metric--critical'
              : (snap.metrics.bottlenecks ?? 0) > 0
                ? 'metric--warning'
                : ''
          }`}
        >
          <span>Bottlenecks</span>
          <strong>{snap.metrics.bottlenecks ?? snap.bottlenecks?.length ?? 0}</strong>
        </div>
        <div className={`metric ${(snap.metrics.leanSpeedGainPct ?? 0) > 0 ? 'metric--lean' : ''}`}>
          <span>Lean speed</span>
          <strong>+{snap.metrics.leanSpeedGainPct ?? snap.lean?.speedGainPct ?? 0}%</strong>
        </div>
        <div
          className={`metric ${(snap.metrics.promotedHeadcount ?? 0) > 0 ? 'metric--promo' : ''}`}
        >
          <span>Promoted</span>
          <strong>{snap.metrics.promotedHeadcount ?? 0}</strong>
        </div>
        <div
          className={`metric ${(snap.metrics.trainingSessions ?? 0) > 0 ? 'metric--train' : ''}`}
        >
          <span>Trained</span>
          <strong>{snap.metrics.trainingSessions ?? snap.training?.recent?.length ?? 0}</strong>
        </div>
        <div className="metric">
          <span>Updated</span>
          <strong>{new Date(snap.ts).toLocaleTimeString()}</strong>
        </div>
      </section>

      <section className="dept-chips">
        <button
          type="button"
          className={`chip ${filterDept === 'all' ? 'chip-on' : ''}`}
          onClick={() => setFilterDept('all')}
        >
          All <em>{snap.agents.length}</em>
        </button>
        {snap.departments.map((d) => (
          <button
            key={d.id}
            type="button"
            className={[
              'chip',
              filterDept === d.id ? 'chip-on' : '',
              d.bottleneck ? `chip--bottleneck chip--bottleneck-${d.bottleneckSeverity || 'warning'}` : '',
            ]
              .filter(Boolean)
              .join(' ')}
            style={{ ['--zone' as string]: d.color }}
            onClick={() => setFilterDept(d.id)}
            title={d.bottleneckReason || undefined}
          >
            {d.bottleneck ? 'Hot · ' : ''}
            {d.name} <em>{d.active}/{d.headcount}</em>
          </button>
        ))}
      </section>

      <div className="floor-layout">
        <div className="campus-wrap">
          <div className="campus" aria-label="Digital company campus">
            <div className="campus__grid" />
            <WorkflowArrows
              flows={snap.flows ?? []}
              dimmed={filterDept !== 'all'}
            />
            {snap.departments.map((d) => {
              const zoneAgents = snap.agents.filter((a) => a.department === d.id)
              const zoneBenches = (snap.benches ?? []).filter((b) => b.department === d.id)
              const dim = filterDept !== 'all' && filterDept !== d.id
              return (
                <div
                  key={d.id}
                  className={[
                    'campus-zone',
                    dim ? 'dim' : '',
                    d.bottleneck ? `campus-zone--bottleneck campus-zone--bottleneck-${d.bottleneckSeverity || 'warning'}` : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={{
                    left: `${d.x}%`,
                    top: `${d.y}%`,
                    width: `${d.w}%`,
                    height: `${d.h}%`,
                    ['--zone' as string]: d.color,
                  }}
                  title={d.bottleneckReason || undefined}
                >
                  <div className="campus-zone__chrome">
                    <div className="campus-zone__heading">
                      <span className="campus-zone__title">
                        {d.name}
                        {d.active > 0 ? ` · ${d.active}` : ''}
                      </span>
                      {d.bottleneck ? (
                        <span
                          className={`campus-zone__bn campus-zone__bn--${d.bottleneckSeverity || 'warning'}`}
                        >
                          Bottleneck
                        </span>
                      ) : null}
                    </div>
                    <ZoneWorkBoard
                      agents={zoneAgents}
                      color={d.color}
                      selectedId={selectedId}
                      hidden={dim}
                      onSelect={setSelectedId}
                    />
                  </div>
                  <div className="campus-zone__stage">
                    {zoneBenches.map((bench) => (
                      <Workbench
                        key={bench.id}
                        x={bench.x}
                        y={bench.y}
                        color={bench.color}
                        style={(bench.style as BenchStyle) || 'desk'}
                        occupied={bench.occupied}
                        label={bench.label}
                        hidden={dim}
                      />
                    ))}
                    {zoneAgents.map((agent) => (
                      <PersonAgent
                        key={agent.id}
                        agent={agent}
                        selected={selectedId === agent.id}
                        hidden={dim}
                        onSelect={setSelectedId}
                      />
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <aside className="floor-side">
          <AgentPanel agent={selected} />

          <section className="panel lean-panel">
            <header className="panel-head">
              <h2>Lean & 5S</h2>
              <span>L{snap.lean?.level ?? 0}</span>
            </header>
            {!snap.lean || snap.lean.level === 0 ? (
              <p className="muted">Sora will kaizen the bottleneck stage on the next live job.</p>
            ) : (
              <dl className="detail-grid">
                <div>
                  <dt>Line speed</dt>
                  <dd>+{snap.lean.speedGainPct}%</dd>
                </div>
                <div>
                  <dt>Target</dt>
                  <dd style={{ textTransform: 'capitalize' }}>{snap.lean.lastTargetDept || '—'}</dd>
                </div>
                <div>
                  <dt>Stage wait</dt>
                  <dd>{snap.lean.stageMs}ms</dd>
                </div>
                <div>
                  <dt>QA wait</dt>
                  <dd>{snap.lean.qaMs}ms</dd>
                </div>
                <div>
                  <dt>Last 5S</dt>
                  <dd>{snap.lean.lastFiveS?.split('—')[0]?.trim() || '—'}</dd>
                </div>
                <div>
                  <dt>Last muda cut</dt>
                  <dd>{snap.lean.lastMudaCut?.split(':')[0] || '—'}</dd>
                </div>
              </dl>
            )}
          </section>

          <section className="panel promo-panel">
            <header className="panel-head">
              <h2>Promotions</h2>
              <span>{snap.promotions?.recent?.length ?? 0}</span>
            </header>
            {!snap.promotions?.recent?.length && !snap.promotions?.topPerformers?.length ? (
              <p className="muted">CHO will offer promotions to top performers after deliveries.</p>
            ) : (
              <>
                {snap.promotions?.recent?.length ? (
                  <ul className="promo-list">
                    {snap.promotions.recent.slice(0, 4).map((p) => (
                      <li key={p.id}>
                        <strong>
                          {p.workerName} → {p.toRole}
                        </strong>
                        <span>{p.reason}</span>
                        <em>Bonus ${(p.bonusCents / 100).toFixed(0)}</em>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <ul className="promo-list">
                    {snap.promotions?.topPerformers?.slice(0, 4).map((p) => (
                      <li key={p.id}>
                        <strong>
                          {p.name}
                          {p.eligible ? ' · eligible' : ''}
                        </strong>
                        <span>
                          {p.role} · score {p.score}
                          {p.nextTitle ? ` · next: ${p.nextTitle}` : ''}
                        </span>
                        <em>
                          {p.jobsCompleted} jobs · {p.revenueDisplay}
                        </em>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>

          <section className="panel train-panel">
            <header className="panel-head">
              <h2>Training</h2>
              <span>{snap.training?.recent?.length ?? 0}</span>
            </header>
            {!snap.training?.recent?.length && !snap.training?.cohort?.length ? (
              <p className="muted">Academy coaches the floor after each delivery.</p>
            ) : (
              <>
                {snap.training?.recent?.length ? (
                  <ul className="promo-list">
                    {snap.training.recent.slice(0, 4).map((s) => (
                      <li key={s.id}>
                        <strong>
                          {s.trainerName} → {s.traineeName}
                        </strong>
                        <span>{s.drill.split('—')[0]?.trim() || s.drill}</span>
                        <em style={{ textTransform: 'capitalize' }}>{s.department}</em>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <ul className="promo-list">
                    {snap.training?.cohort?.slice(0, 4).map((c) => (
                      <li key={c.id}>
                        <strong>{c.name}</strong>
                        <span>
                          {c.role} · {c.reason}
                        </span>
                        <em>
                          {c.jobsCompleted} jobs · L{c.level}
                        </em>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>

          <section className="panel bottleneck-panel">
            <header className="panel-head">
              <h2>Bottlenecks</h2>
              <span>{snap.bottlenecks?.length ?? 0}</span>
            </header>
            {!snap.bottlenecks?.length ? (
              <p className="muted">No stage pressure — capacity looks clear.</p>
            ) : (
              <ul className="bottleneck-list">
                {snap.bottlenecks.map((b) => (
                  <li key={b.id} className={`bottleneck-list__item bottleneck-list__item--${b.severity}`}>
                    <button type="button" onClick={() => setFilterDept(b.departmentId)}>
                      <strong>
                        {b.severity === 'critical' ? 'Critical' : 'Watch'} · {b.departmentName}
                      </strong>
                      <span>{b.reason}</span>
                      <em>
                        Queue {b.queue} · Util {Math.round(b.utilization * 100)}%
                      </em>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel">
            <header className="panel-head">
              <h2>In-flight work</h2>
              <span>{snap.inFlight.length} orders</span>
            </header>
            {snap.inFlight.length === 0 ? (
              <p className="muted">No paid jobs running. Click “Run live job” to watch the floor move.</p>
            ) : (
              <ul className="inflight-list">
                {snap.inFlight.map((job) => (
                  <li key={job.id}>
                    <strong>
                      {job.productName} · {job.amountDisplay}
                    </strong>
                    <span>
                      {job.customerName} · {job.status.replaceAll('_', ' ')}
                    </span>
                    {job.recentActions.map((a, i) => (
                      <em key={`${a.ts}-${i}`}>
                        {a.workerName}: {a.action}
                      </em>
                    ))}
                    <Link to={`/order/${job.id}`}>Open order</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel feed-panel">
            <header className="panel-head">
              <h2>Live feed</h2>
            </header>
            <ul className="feed">
              {snap.events.slice(0, 24).map((e) => (
                <li key={e.id}>
                  <strong>{e.actor}</strong>
                  <span>{e.message}</span>
                  <time>{new Date(e.ts).toLocaleTimeString()}</time>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      <section className="panel agent-roster-panel">
        <header className="panel-head">
          <h2>All agents</h2>
          <span>Click any row to focus on the campus</span>
        </header>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Agent</th>
                <th>Role</th>
                <th>Lvl</th>
                <th>Dept</th>
                <th>Status</th>
                <th>Doing now</th>
                <th>Order</th>
                <th>Jobs</th>
              </tr>
            </thead>
            <tbody>
              {snap.agents
                .filter((a) => filterDept === 'all' || a.department === filterDept)
                .map((a) => (
                  <tr
                    key={a.id}
                    className={[
                      selectedId === a.id ? 'is-selected' : '',
                      a.promoted ? 'is-promoted' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => setSelectedId(a.id)}
                  >
                    <td>{a.name}</td>
                    <td>{a.role}</td>
                    <td>{a.level ?? 0}</td>
                    <td style={{ color: a.color }}>{a.departmentName}</td>
                    <td>
                      <span className={`status status-${a.status}`}>{a.status}</span>
                    </td>
                    <td>{a.activity}</td>
                    <td>
                      {a.currentOrder ? (
                        <Link to={`/order/${a.currentOrder.id}`} onClick={(e) => e.stopPropagation()}>
                          {a.currentOrder.productName}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{a.jobsCompleted}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

function AgentPanel({ agent }: { agent: FloorAgent | null }) {
  if (!agent) {
    return (
      <section className="panel">
        <header className="panel-head">
          <h2>Selected agent</h2>
        </header>
        <p className="muted">Select any bot on the campus.</p>
      </section>
    )
  }

  return (
    <section className="panel agent-detail">
      <header className="panel-head">
        <h2>{agent.name}</h2>
        <span className={`status status-${agent.status}`}>{agent.status}</span>
      </header>
      <dl className="detail-grid">
        <div>
          <dt>Role</dt>
          <dd>{agent.role}</dd>
        </div>
        <div>
          <dt>Level</dt>
          <dd>
            L{agent.level ?? 0}
            {agent.promoted ? ' · promoted' : ''}
          </dd>
        </div>
        <div>
          <dt>Department</dt>
          <dd style={{ color: agent.color }}>{agent.departmentName}</dd>
        </div>
        <div>
          <dt>Station</dt>
          <dd>
            {agent.needsWorkbench
              ? agent.atWorkbench
                ? `At ${agent.benchStyle || 'desk'} workbench`
                : `${agent.benchStyle || 'desk'} workbench (away)`
              : 'Open floor'}
          </dd>
        </div>
        <div>
          <dt>Mood</dt>
          <dd style={{ textTransform: 'capitalize' }}>{agent.mood || 'calm'}</dd>
        </div>
        <div>
          <dt>Doing now</dt>
          <dd>{agent.activity}</dd>
        </div>
        <div>
          <dt>Focus</dt>
          <dd>{agent.focus}</dd>
        </div>
        <div>
          <dt>Last action</dt>
          <dd>{agent.lastAction || '—'}</dd>
        </div>
        <div>
          <dt>Updated</dt>
          <dd>{agent.updatedAt ? new Date(agent.updatedAt).toLocaleTimeString() : '—'}</dd>
        </div>
        <div>
          <dt>Jobs / attributed</dt>
          <dd>
            {agent.jobsCompleted} · {agent.revenueDisplay}
          </dd>
        </div>
        <div>
          <dt>Current order</dt>
          <dd>
            {agent.currentOrder ? (
              <>
                {agent.currentOrder.productName} for {agent.currentOrder.customerName} (
                {agent.currentOrder.amountDisplay})
              </>
            ) : (
              'None'
            )}
          </dd>
        </div>
      </dl>
    </section>
  )
}
