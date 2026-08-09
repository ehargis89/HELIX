import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api'

interface OrderView {
  id: string
  status: string
  productName?: string
  customerName: string
  customerEmail: string
  company: string | null
  amountDisplay: string
  brief: string
  paymentMode: string
  workLog: { ts: string; workerName: string; role: string; action: string }[]
  deliverableMarkdown: string | null
  error: string | null
  createdAt: string
  paidAt: string | null
  completedAt: string | null
}

export function Order() {
  const { orderId } = useParams()
  const [order, setOrder] = useState<OrderView | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    async function load() {
      try {
        const data = await api<{ order: OrderView }>(`/api/orders/${orderId}`)
        if (alive) setOrder(data.order)
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : 'Failed to load')
      }
    }
    void load()
    const id = window.setInterval(load, 3000)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [orderId])

  if (error) {
    return (
      <div className="page">
        <p className="error">{error}</p>
        <Link to="/">Home</Link>
      </div>
    )
  }

  if (!order) return <div className="page">Loading order…</div>

  return (
    <div className="page order">
      <Link className="back" to="/">
        ← HELIX
      </Link>
      <header className="order-head">
        <div>
          <p className="eyebrow">Order {order.id.slice(0, 8)}</p>
          <h1>{order.productName}</h1>
          <p>
            {order.customerName}
            {order.company ? ` · ${order.company}` : ''} · {order.amountDisplay}
          </p>
        </div>
        <span className={`status status-${order.status}`}>{order.status.replaceAll('_', ' ')}</span>
      </header>

      <div className="order-grid">
        <section className="panel">
          <h2>Floor activity</h2>
          {order.workLog.length === 0 ? (
            <p className="muted">Waiting for payment / assignment…</p>
          ) : (
            <ul className="worklog">
              {order.workLog.map((w, i) => (
                <li key={`${w.ts}-${i}`}>
                  <strong>
                    {w.workerName} · {w.role}
                  </strong>
                  <span>{w.action}</span>
                  <time>{new Date(w.ts).toLocaleString()}</time>
                </li>
              ))}
            </ul>
          )}
          {order.error && <p className="error">{order.error}</p>}
        </section>

        <section className="panel">
          <h2>Deliverable</h2>
          {order.deliverableMarkdown ? (
            <pre className="deliverable">{order.deliverableMarkdown}</pre>
          ) : (
            <p className="muted">
              Bots have not finished packaging yet. This page refreshes automatically.
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
