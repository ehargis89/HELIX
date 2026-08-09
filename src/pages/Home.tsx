import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type LaunchStatus, type Product } from '../lib/api'

export function Home() {
  const [products, setProducts] = useState<Product[]>([])
  const [launch, setLaunch] = useState<LaunchStatus | null>(null)

  useEffect(() => {
    void api<{ products: Product[] }>('/api/products').then((d) => setProducts(d.products))
    void api<LaunchStatus>('/api/launch-status').then(setLaunch)
  }, [])

  return (
    <div className="page home">
      <section className="hero-real">
        <p className="eyebrow">Sole stakeholder · Erik</p>
        <h1>HELIX</h1>
        <p className="lede">
          A real AI-operated company. Customers pay. Bots fulfill. Revenue hits the books.
        </p>
        <div className="hero-actions">
          <a className="btn btn-primary" href="#products">
            Buy a product
          </a>
          <Link className="btn" to="/floor">
            Live floor
          </Link>
          <Link className="btn" to="/ops">
            Stakeholder ops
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
          <h2>Five products that take money</h2>
          <p>Staff-selected income streams. Each one is a paid SKU with bot fulfillment.</p>
        </header>
        <div className="product-grid">
          {products.map((p, i) => (
            <article key={p.id} className="product-card">
              <span className="idx">0{i + 1}</span>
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

      <section className="how">
        <header className="section-head">
          <h2>How money moves</h2>
          <p>No simulated ticks. Paid orders enter the floor queue and bots produce deliverables.</p>
        </header>
        <ol className="steps">
          <li>
            <strong>Checkout</strong>
            <span>Customer pays via Stripe (or invoice until keys are set).</span>
          </li>
          <li>
            <strong>Assign</strong>
            <span>Growth, Production, R&D, Engineering, and QA bots claim the job.</span>
          </li>
          <li>
            <strong>Deliver</strong>
            <span>Markdown pack is written, QA’d, and posted to the order page.</span>
          </li>
          <li>
            <strong>Book</strong>
            <span>Revenue shows on the stakeholder ops board with worker attribution.</span>
          </li>
        </ol>
      </section>
    </div>
  )
}
