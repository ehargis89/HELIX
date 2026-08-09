import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type LaunchStatus, type OpsSummary } from '../lib/api'

export function Ops() {
  const [data, setData] = useState<OpsSummary | null>(null)
  const [launch, setLaunch] = useState<LaunchStatus | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  async function refresh() {
    const [ops, status] = await Promise.all([
      api<OpsSummary>('/api/ops/summary'),
      api<LaunchStatus>('/api/launch-status'),
    ])
    setData(ops)
    setLaunch(status)
  }

  useEffect(() => {
    void refresh()
    const id = window.setInterval(() => void refresh(), 4000)
    return () => window.clearInterval(id)
  }, [])

  async function seedDemo(productId: string) {
    setBusy(productId)
    setMsg(null)
    try {
      const res = await api<{ orderId: string }>('/api/ops/seed-demo-order', {
        method: 'POST',
        body: JSON.stringify({ productId }),
      })
      setMsg(`Seeded paid order ${res.orderId.slice(0, 8)} — floor is fulfilling.`)
      await refresh()
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Seed failed')
    } finally {
      setBusy(null)
    }
  }

  async function markPaid(orderId: string) {
    setBusy(orderId)
    try {
      await api(`/api/ops/mark-paid/${orderId}`, { method: 'POST' })
      await refresh()
    } finally {
      setBusy(null)
    }
  }

  async function retry(orderId: string) {
    setBusy(orderId)
    try {
      await api(`/api/ops/retry/${orderId}`, { method: 'POST' })
      await refresh()
    } finally {
      setBusy(null)
    }
  }

  if (!data) return <div className="page">Loading ops…</div>
  const m = data.metrics

  return (
    <div className="page ops">
      <header className="ops-hero">
        <div>
          <p className="eyebrow">Stakeholder console · {data.stakeholder}</p>
          <h1>HELIX Ops</h1>
          <p className="lede">Real orders, real revenue attribution, live bot floor.</p>
        </div>
        <div className="ops-actions">
          <Link className="btn" to="/youtube">
            YouTube
          </Link>
          <Link className="btn" to="/floor">
            Live floor
          </Link>
          <Link className="btn" to="/">
            Storefront
          </Link>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy !== null}
            onClick={() => void seedDemo('content-sprint')}
          >
            Seed content sprint
          </button>
        </div>
      </header>

      {msg && <p className="banner">{msg}</p>}

      <section className="metrics">
        <Metric label="Revenue paid" value={m.revenuePaidDisplay} />
        <Metric label="Revenue delivered" value={m.revenueDeliveredDisplay} />
        <Metric label="Orders" value={String(m.ordersTotal)} />
        <Metric label="In flight" value={String(m.inFlight)} />
        <Metric label="Awaiting pay" value={String(m.awaitingPayment)} />
        <Metric label="Delivered" value={String(m.delivered)} />
        <Metric label="Bots" value={String(m.headcount)} />
        <Metric
          label="Rails"
          value={`${data.stripeConfigured ? 'Stripe' : 'Invoice'} · ${data.llmLabel || (data.openaiConfigured ? 'AI on' : 'AI off')}`}
        />
      </section>

      {launch && (
        <section className="panel">
          <header className="panel-head">
            <h2>Go-live checklist</h2>
            <span>Complete these to take outside money on autopilot</span>
          </header>
          <ul className="checklist">
            {launch.checklist.map((c) => (
              <li key={c.id} className={c.done ? 'done' : ''}>
                <strong>
                  {c.done ? 'Done' : 'Needed'} · {c.label}
                </strong>
                <span>{c.why}</span>
              </li>
            ))}
          </ul>
          <p className="fineprint">
            Copy <code>.env.example</code> to <code>.env</code>, add Stripe + Grok/OpenAI keys, restart
            the server. Until Stripe is set, use invoice checkout or seed paid orders here.
          </p>
        </section>
      )}

      <section className="panel">
        <header className="panel-head">
          <h2>Income streams</h2>
          <span>Seed any line to watch bots earn on that SKU</span>
        </header>
        <div className="stream-grid">
          {data.byProduct.map((p) => (
            <article key={p.id} className="stream">
              <h3>{p.name}</h3>
              <p className="price">{p.priceDisplay}</p>
              <p>
                {p.delivered} delivered · {p.orders} orders · {p.revenueDisplay}
              </p>
              <button
                type="button"
                className="btn"
                disabled={busy !== null}
                onClick={() => void seedDemo(p.id)}
              >
                Seed paid order
              </button>
            </article>
          ))}
        </div>
      </section>

      <div className="ops-split">
        <section className="panel">
          <header className="panel-head">
            <h2>Orders</h2>
          </header>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Product</th>
                  <th>Customer</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td>{new Date(o.createdAt).toLocaleString()}</td>
                    <td>{o.productName}</td>
                    <td>
                      {o.customerName}
                      <br />
                      <span className="muted">{o.customerEmail}</span>
                    </td>
                    <td>{o.amountDisplay}</td>
                    <td>
                      <span className={`status status-${o.status}`}>
                        {o.status.replaceAll('_', ' ')}
                      </span>
                    </td>
                    <td className="row-actions">
                      <Link to={`/order/${o.id}`}>Open</Link>
                      {o.status === 'awaiting_payment' && (
                        <button type="button" onClick={() => void markPaid(o.id)}>
                          Mark paid
                        </button>
                      )}
                      {o.status === 'failed' && (
                        <button type="button" onClick={() => void retry(o.id)}>
                          Retry
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <header className="panel-head">
            <h2>Bot floor</h2>
          </header>
          <ul className="worker-list">
            {data.workers.map((w) => (
              <li key={w.id}>
                <div>
                  <strong>
                    {w.name} · {w.role}
                  </strong>
                  <span>
                    {w.department} · {w.focus}
                  </span>
                </div>
                <div className="worker-meta">
                  <span className={`status status-${w.status}`}>{w.status}</span>
                  <span>
                    {w.jobsCompleted} jobs · ${(w.revenueAttributedCents / 100).toFixed(0)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="panel">
        <header className="panel-head">
          <h2>Company feed</h2>
        </header>
        <ul className="feed">
          {data.events.map((e) => (
            <li key={e.id}>
              <strong>{e.actor}</strong>
              <span>{e.message}</span>
              <time>{new Date(e.ts).toLocaleString()}</time>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
