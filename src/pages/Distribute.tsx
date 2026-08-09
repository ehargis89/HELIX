import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'

interface PlatformRow {
  id: string
  name: string
  handleSuggestion: string
  paysHow: string
  facelessFit: string
  format: string
  posts: number
  ready: number
  inFlight: number
  notes: string[]
}

interface MillionRow {
  platformId: string
  name: string
  totalDisplay: string
  nativeDisplay: string
  affiliateDisplay: string
  productDisplay: string
  otherDisplay: string
  otherLabel: string
  viewsPerYear: number
}

interface Dash {
  brand: string
  metrics: {
    posts: number
    ready: number
    inFlight: number
    estimatedRevenueCents: number
  }
  byPlatform: PlatformRow[]
  posts: {
    id: string
    platformId: string
    title: string
    status: string
    estimatedViews: number
    estimatedRevenueCents: number
    packMarkdown?: string | null
  }[]
  readyVideos: { id: string; title: string; episode: number }[]
  millionPath: {
    rows: MillionRow[]
    totalDisplay: string
    naiveTotalDisplay?: string
    hitsMillion: boolean
    millionGapDisplay: string
    thesis: string[]
  }
  openaiConfigured: boolean
  llmConfigured?: boolean
  llmLabel?: string
}

function money(cents: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(cents / 100)
}

export function Distribute() {
  const [dash, setDash] = useState<Dash | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  async function refresh() {
    const data = await api<Dash>('/api/distribute/dashboard')
    setDash(data)
    setSelectedId((prev) => prev ?? data.posts[0]?.id ?? null)
  }

  useEffect(() => {
    void refresh()
    const id = window.setInterval(() => void refresh(), 2000)
    return () => window.clearInterval(id)
  }, [])

  const selected = useMemo(
    () => dash?.posts.find((p) => p.id === selectedId) ?? null,
    [dash, selectedId],
  )

  async function syndicateLatest() {
    setBusy(true)
    setMsg(null)
    try {
      const res = await api<{ queued: string[]; videoId: string }>(
        '/api/distribute/syndicate-latest',
        { method: 'POST', body: '{}' },
      )
      setMsg(`Queued ${res.queued.length} native packs from latest ready episode.`)
      await refresh()
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Syndicate failed')
    } finally {
      setBusy(false)
    }
  }

  async function queuePlatform(platformId: string) {
    setBusy(true)
    try {
      await api('/api/distribute/queue', {
        method: 'POST',
        body: JSON.stringify({ platformId }),
      })
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  if (!dash) return <div className="page">Loading distribution desk…</div>

  return (
    <div className="page dist-page">
      <header className="yt-hero">
        <div>
          <p className="eyebrow">{dash.brand} · every platform that pays</p>
          <h1>Distribution Desk</h1>
          <p className="lede">
            One faceless master story → native kits for TikTok, Reels, Shorts, X, Spotlight,
            LinkedIn, and newsletter. Stack creator pay + affiliates + HELIX products.
          </p>
        </div>
        <div className="yt-hero__actions">
          <Link className="btn" to="/youtube">
            YouTube engine
          </Link>
          <Link className="btn" to="/floor">
            Live floor
          </Link>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => void syndicateLatest()}
          >
            Syndicate latest episode
          </button>
        </div>
      </header>

      {msg && <p className="banner">{msg}</p>}

      <section className="metrics yt-metrics">
        <div className="metric">
          <span>Packs</span>
          <strong>{dash.metrics.posts}</strong>
        </div>
        <div className="metric">
          <span>Ready</span>
          <strong>{dash.metrics.ready}</strong>
        </div>
        <div className="metric">
          <span>In flight</span>
          <strong>{dash.metrics.inFlight}</strong>
        </div>
        <div className="metric">
          <span>Est. stack $</span>
          <strong>{money(dash.metrics.estimatedRevenueCents)}</strong>
        </div>
        <div className="metric">
          <span>At-scale total</span>
          <strong>{dash.millionPath.totalDisplay}</strong>
        </div>
        <div className="metric">
          <span>$1M model</span>
          <strong>{dash.millionPath.hitsMillion ? 'Clears' : dash.millionPath.millionGapDisplay}</strong>
        </div>
      </section>

      <section className="panel million-panel">
        <header className="panel-head">
          <h2>Paying platforms (at-scale yearly model)</h2>
          <span className={dash.millionPath.hitsMillion ? 'ok' : ''}>
            Conservative {dash.millionPath.totalDisplay}
            {dash.millionPath.naiveTotalDisplay
              ? ` · naive sum ${dash.millionPath.naiveTotalDisplay}`
              : ''}
          </span>
        </header>
        <ul className="thesis">
          {dash.millionPath.thesis.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Platform</th>
                <th>Native pay</th>
                <th>Affiliates</th>
                <th>HELIX product</th>
                <th>Other</th>
                <th>Yearly</th>
              </tr>
            </thead>
            <tbody>
              {dash.millionPath.rows.map((r) => (
                <tr key={r.platformId}>
                  <td>{r.name}</td>
                  <td>{r.nativeDisplay}</td>
                  <td>{r.affiliateDisplay}</td>
                  <td>{r.productDisplay}</td>
                  <td>
                    {r.otherDisplay}
                    {r.otherLabel !== '—' ? ` (${r.otherLabel})` : ''}
                  </td>
                  <td>
                    <strong>{r.totalDisplay}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="platform-grid">
        {dash.byPlatform.map((p) => (
          <article key={p.id} className="platform-card">
            <div className="platform-card__top">
              <h3>{p.name}</h3>
              <span className={`fit fit-${p.facelessFit}`}>{p.facelessFit}</span>
            </div>
            <p className="tagline">{p.paysHow}</p>
            <p className="meta">
              {p.handleSuggestion} · {p.format}
            </p>
            <p className="meta">
              {p.ready} ready · {p.inFlight} live · {p.posts} total
            </p>
            <button
              type="button"
              className="btn"
              disabled={busy || p.id === 'youtube'}
              onClick={() => void queuePlatform(p.id)}
            >
              {p.id === 'youtube' ? 'Use YouTube engine' : 'Queue native pack'}
            </button>
          </article>
        ))}
      </section>

      <div className="yt-split">
        <section className="panel">
          <header className="panel-head">
            <h2>Native pack queue</h2>
            <span>
              {dash.llmLabel
                ? dash.llmLabel
                : dash.openaiConfigured
                  ? 'AI on'
                  : 'Scaffold mode — add XAI_API_KEY'}
            </span>
          </header>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Platform</th>
                  <th>Title</th>
                  <th>Status</th>
                  <th>Est. $</th>
                </tr>
              </thead>
              <tbody>
                {dash.posts.map((p) => (
                  <tr
                    key={p.id}
                    className={selectedId === p.id ? 'is-selected' : ''}
                    onClick={() => setSelectedId(p.id)}
                  >
                    <td>{p.platformId.replaceAll('_', ' ')}</td>
                    <td>{p.title}</td>
                    <td>
                      <span className={`status status-${p.status}`}>{p.status}</span>
                    </td>
                    <td>
                      {p.estimatedRevenueCents ? money(p.estimatedRevenueCents) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <header className="panel-head">
            <h2>Publish kit</h2>
            {selected && (
              <span className={`status status-${selected.status}`}>{selected.status}</span>
            )}
          </header>
          {selected?.packMarkdown ? (
            <pre className="deliverable">{selected.packMarkdown}</pre>
          ) : (
            <p className="muted">
              {selected
                ? `Bots producing ${selected.platformId.replaceAll('_', ' ')} pack…`
                : 'Syndicate an episode or queue a platform pack.'}
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
