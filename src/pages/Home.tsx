import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type LaunchStatus, type Product } from '../lib/api'

interface ProductsResponse {
  focus: string
  products: Product[]
  pipeline: { id: string; name: string; tagline: string; priceDisplay: string }[]
}

export function Home() {
  const [data, setData] = useState<ProductsResponse | null>(null)
  const [launch, setLaunch] = useState<LaunchStatus | null>(null)

  useEffect(() => {
    void api<ProductsResponse>('/api/products').then(setData)
    void api<LaunchStatus>('/api/launch-status').then(setLaunch)
  }, [])

  const products = data?.products ?? []
  const pipeline = data?.pipeline ?? []

  return (
    <div className="page home">
      <section className="hero-real">
        <p className="eyebrow">HELIX · Stakeholder Erik</p>
        <h1>HELIX</h1>
        <p className="lede">
          Flagship venture: <strong>@ssportsfreak18</strong> — Erik’s YouTube channel, with faceless
          sports kits syndicated to every platform that pays (YouTube, TikTok, Reels, Shorts, X,
          Spotlight, LinkedIn, newsletter). Bots cut native kits; you own the upside.
        </p>
        <div className="hero-actions">
          <Link className="btn btn-primary" to="/distribute">
            Paying platforms
          </Link>
          <Link className="btn" to="/youtube">
            YouTube engine
          </Link>
          <Link className="btn" to="/floor">
            Live floor
          </Link>
        </div>
        {launch && (
          <p className="launch-pill">
            Cards: {launch.canAcceptCards ? 'Stripe live' : 'Invoice mode'} · Fulfillment:{' '}
            {launch.canFullyAutomateFulfillment ? 'AI drafting on' : 'Add Grok/OpenAI key for full scripts'}
          </p>
        )}
      </section>

      <section className="panel yt-home-callout">
        <header className="panel-head">
          <h2>Don’t leave money on one app</h2>
        </header>
        <p className="muted">
          Creator funds are unstable. We stack native pay + affiliates + HELIX product CTAs across
          every network that can cash out. Produce on YouTube, syndicate everywhere else.
        </p>
        <div className="hero-actions">
          <Link className="btn btn-primary" to="/distribute">
            Open distribution desk
          </Link>
          <Link className="btn" to="/youtube">
            Queue YouTube episodes
          </Link>
        </div>
      </section>

      <section id="products" className="products">
        <header className="section-head">
          <h2>Content products (cash now)</h2>
          <p>Sell these while the channel compounds. The YT kit is what clients buy; @ssportsfreak18 is what we run.</p>
        </header>
        <div className="product-grid content-grid">
          {products.map((p) => (
            <article key={p.id} className={`product-card ${p.featured ? 'featured' : ''}`}>
              <span className="idx">LIVE</span>
              <h3>{p.name}</h3>
              <p className="tagline">{p.tagline}</p>
              <p className="problem">{p.problem}</p>
              <p className="price">{p.priceDisplay}</p>
              <p className="meta">
                {p.turnaroundHours}h · {p.incomeModel}
              </p>
              <Link className="btn btn-primary" to={`/shop/${p.id}`}>
                Order now
              </Link>
            </article>
          ))}
        </div>
      </section>

      {pipeline.length > 0 && (
        <section className="pipeline">
          <header className="section-head">
            <h2>Queued after content + YouTube</h2>
          </header>
          <ul className="pipeline-list">
            {pipeline.map((p) => (
              <li key={p.id}>
                <strong>{p.name}</strong>
                <span>{p.tagline}</span>
                <em>{p.priceDisplay}</em>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
