import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api, type Product } from '../lib/api'

export function Shop() {
  const { productId } = useParams()
  const [params] = useSearchParams()
  const [product, setProduct] = useState<Product | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{
    mode: string
    orderId: string
    checkoutUrl?: string
    orderUrl?: string
    message?: string
    amount?: string
  } | null>(null)

  useEffect(() => {
    void api<{ products: Product[] }>('/api/products?all=1').then((d) => {
      setProduct(d.products.find((p) => p.id === productId) ?? null)
    })
  }, [productId])

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const fd = new FormData(e.currentTarget)
    try {
      const data = await api<{
        mode: string
        orderId: string
        checkoutUrl?: string
        orderUrl?: string
        message?: string
        amount?: string
      }>('/api/checkout', {
        method: 'POST',
        body: JSON.stringify({
          productId,
          customerName: fd.get('customerName'),
          customerEmail: fd.get('customerEmail'),
          company: fd.get('company'),
          brief: fd.get('brief'),
        }),
      })
      setResult(data)
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed')
    } finally {
      setBusy(false)
    }
  }

  if (!product) {
    return (
      <div className="page">
        <p>Loading product…</p>
        <Link to="/">Back</Link>
      </div>
    )
  }

  return (
    <div className="page shop">
      <Link className="back" to="/">
        ← All products
      </Link>
      {params.get('cancelled') && (
        <p className="banner warn">Checkout cancelled. You can try again below.</p>
      )}
      <div className="shop-grid">
        <section>
          <p className="eyebrow">{product.sku}</p>
          <h1>{product.name}</h1>
          <p className="lede">{product.tagline}</p>
          <p className="price">{product.priceDisplay}</p>
          <dl className="facts">
            <div>
              <dt>Problem</dt>
              <dd>{product.problem}</dd>
            </div>
            <div>
              <dt>You receive</dt>
              <dd>{product.deliverable}</dd>
            </div>
            <div>
              <dt>Turnaround</dt>
              <dd>{product.turnaroundHours} hours after payment</dd>
            </div>
            <div>
              <dt>Floor bots</dt>
              <dd>{product.workerRoles.join(' · ')}</dd>
            </div>
          </dl>
        </section>

        <section className="checkout-panel">
          <h2>Place order</h2>
          {result && result.mode === 'invoice' ? (
            <div className="success-box">
              <p>
                <strong>Order created</strong> ({result.amount})
              </p>
              <p>{result.message}</p>
              <Link className="btn btn-primary" to={`/order/${result.orderId}`}>
                View order
              </Link>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="form">
              <label>
                Name
                <input name="customerName" required placeholder="Your name" />
              </label>
              <label>
                Work email
                <input name="customerEmail" type="email" required placeholder="you@company.com" />
              </label>
              <label>
                Company
                <input name="company" placeholder="Company name" />
              </label>
              <label>
                Brief for the bots
                <textarea
                  name="brief"
                  required
                  minLength={20}
                  rows={7}
                  placeholder={
                    product.category === 'content' || product.id.startsWith('content')
                      ? 'Who is the reader? What do you sell? Tone (e.g. direct, expert)? Topic or keyword? Any must-mention offers/links? Words to avoid?'
                      : 'ICP, market, brand voice, constraints, links, what success looks like…'
                  }
                />
              </label>
              {error && <p className="error">{error}</p>}
              <button className="btn btn-primary" type="submit" disabled={busy}>
                {busy ? 'Starting checkout…' : `Pay ${product.priceDisplay}`}
              </button>
              <p className="fineprint">
                With Stripe configured, this opens card checkout. Without Stripe, HELIX creates an
                invoice order the stakeholder can mark paid to run the floor.
              </p>
            </form>
          )}
        </section>
      </div>
    </div>
  )
}
