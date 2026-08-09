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
        <p className="eyebrow">HELIX Content Floor · Stakeholder Erik</p>
        <h1>HELIX</h1>
        <p className="lede">
          We start simple: paid content packs bots write and QA. Publish this week — expand the
          company from there.
        </p>
        <div className="hero-actions">
          <Link className="btn btn-primary" to="/shop/content-sprint">
            Order $249 sprint
          </Link>
          <Link className="btn" to="/floor">
            Live floor
          </Link>
          <Link className="btn" to="/ops">
            Ops
          </Link>
        </div>
        {launch && (
          <p className="launch-pill">
            Cards: {launch.canAcceptCards ? 'Stripe live' : 'Invoice mode — add Stripe to charge cards'} ·
            Fulfillment:{' '}
            {launch.canFullyAutomateFulfillment ? 'OpenAI automated' : 'Scaffold mode — add OpenAI key'}
          </p>
        )}
      </section>

      <section id="products" className="products">
        <header className="section-head">
          <h2>Content offers (live now)</h2>
          <p>
            Best first product: an <strong>Authority Content Sprint</strong> — one pillar piece plus
            social posts. Easier to sell than a vague “blog package,” faster cash than leads or legal.
          </p>
        </header>
        <div className="product-grid content-grid">
          {products.map((p, i) => (
            <article key={p.id} className={`product-card ${p.featured ? 'featured' : ''}`}>
              <span className="idx">{p.featured ? 'LIVE' : `0${i + 1}`}</span>
              <h3>{p.name}</h3>
              <p className="tagline">{p.tagline}</p>
              <p className="problem">{p.problem}</p>
              <p className="price">{p.priceDisplay}</p>
              <p className="meta">
                {p.turnaroundHours}h turnaround · {p.incomeModel}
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
            <h2>Next income streams (queued)</h2>
            <p>Staff will open these after content is selling consistently.</p>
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

      <section className="how">
        <header className="section-head">
          <h2>How a content order runs</h2>
          <p>Customer pays → Production + QA bots draft → you (or the client) publish.</p>
        </header>
        <ol className="steps">
          <li>
            <strong>Brief</strong>
            <span>Audience, offer, voice, and topic constraints.</span>
          </li>
          <li>
            <strong>Produce</strong>
            <span>Floor Lead and writers draft the pack on the live floor.</span>
          </li>
          <li>
            <strong>QA</strong>
            <span>Quality bots check fluff, fake claims, and structure.</span>
          </li>
          <li>
            <strong>Deliver</strong>
            <span>Markdown pack on the order page — ready to paste into CMS.</span>
          </li>
        </ol>
      </section>
    </div>
  )
}
