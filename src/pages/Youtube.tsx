import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'

interface MillionPath {
  assumptions: {
    videosPerWeek: number
    avgViewsPerVideo: number
    rpmDollars: number
    affiliatePerViewDollars: number
    productConversionRate: number
    productAovDollars: number
    sponsorMonthlyDollars: number
    videosPerYear: number
    viewsPerYear: number
  }
  yearly: {
    adsDisplay: string
    affiliateDisplay: string
    productDisplay: string
    sponsorDisplay: string
    totalDisplay: string
    hitsMillion: boolean
    millionGapDisplay: string
  }
  milestones: { name: string; target: string; monthlyBurnFocus: string }[]
  whyThisNiche: string[]
}

interface YtVideo {
  id: string
  title: string
  hook: string
  status: string
  episode: number
  estimatedViews: number
  estimatedRevenueCents: number
  packMarkdown?: string | null
  publishAt?: string | null
  publishedAt?: string | null
  completedAt?: string | null
  youtubeVideoId?: string | null
  youtubeUrl?: string | null
  videoPath?: string | null
  error?: string | null
}

interface OauthStatus {
  clientConfigured: boolean
  connected: boolean
  autoPublish: boolean
  privacy: string
  redirectUri: string
  channelTitle: string | null
  channelCustomUrl?: string | null
  channelId: string | null
  connectedAt: string | null
  expectedHandle?: string
  channelMatchesExpected?: boolean
  channelWarning?: string | null
}

interface Dash {
  channel: {
    name: string
    handle: string
    niche: string
    positioning: string
    avatarStyle: string
    cadencePerWeek: number
    status: string
    googleAccountEmail?: string
    channelUrl?: string
  } | null
  metrics: {
    episodes: number
    ready: number
    published?: number
    inFlight: number
    estimatedViews: number
    estimatedRevenueCents: number
  }
  videos: YtVideo[]
  millionPath: MillionPath
  topicBank: string[]
  openaiConfigured: boolean
  llmConfigured?: boolean
  llmLabel?: string
  oauth?: OauthStatus
  render?: {
    ttsProvider: string
    ttsVoice: string
    aiPresenter: boolean
    pexelsConfigured: boolean
    elevenLabsConfigured: boolean
    openaiTtsConfigured: boolean
  }
  subscriberPlan?: {
    phase: string
    headline: string
    why: string
    targets: { nearTerm: number[]; yppSubs: number; yppWatchHours: number }
    playbook: string[]
  }
  research?: {
    summary: {
      total: number
      audience: number
      market: number
      avgViewPotential: number
      topTitles: string[]
    }
    findings: {
      id: string
      kind: string
      title: string
      summary: string
      insight: string
      recommendedTitles: string[]
      demandScore: number
      competitionScore: number
      viewPotential: number
      researcherName: string | null
      createdAt: string
    }[]
  }
  rnd?: {
    summary: {
      total: number
      avgImpact: number
      byKind: Record<string, number>
    }
    developments: {
      id: string
      kind: string
      title: string
      problem: string
      approach: string
      outcome: string
      nextStep: string
      impactScore: number
      developerName: string | null
      createdAt: string
    }[]
  }
  copyright?: {
    ownerName: string
    ownerHandle: string
    year: number
    contactEmail: string
    allRightsReserved: boolean
    rightsNotice: string
    burnIn: string
    checklist: { id: string; label: string; done: boolean; why?: string }[]
    disclaimer: string
  }
}

function money(cents: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(cents / 100)
}

export function Youtube() {
  const [dash, setDash] = useState<Dash | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [customTitle, setCustomTitle] = useState('')
  const [publishMsg, setPublishMsg] = useState<string | null>(null)

  async function refresh() {
    const data = await api<Dash>('/api/youtube/dashboard')
    setDash(data)
    setSelectedId((prev) => prev ?? data.videos[0]?.id ?? null)
  }

  useEffect(() => {
    void refresh()
    const id = window.setInterval(() => void refresh(), 2000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const oauth = params.get('oauth')
    if (!oauth) return
    if (oauth === 'connected') setPublishMsg('Google connected — you can publish ready kits.')
    if (oauth === 'error') {
      setPublishMsg(`OAuth error: ${params.get('reason') || 'unknown'}`)
    }
    window.history.replaceState({}, '', '/youtube')
  }, [])

  const selected = useMemo(
    () => dash?.videos.find((v) => v.id === selectedId) ?? null,
    [dash, selectedId],
  )

  async function queue(count: number, title?: string) {
    setBusy(true)
    try {
      await api('/api/youtube/queue', {
        method: 'POST',
        body: JSON.stringify({ count, title: title || undefined }),
      })
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  async function publish(id: string, force = false) {
    setBusy(true)
    setPublishMsg('Narrating + B-roll + upload… this can take a minute')
    try {
      const result = await api<{ youtubeUrl?: string; already?: boolean; error?: string }>(
        `/api/youtube/publish/${id}`,
        { method: 'POST', body: JSON.stringify({ force }) },
      )
      setPublishMsg(
        result.already
          ? 'Already on YouTube.'
          : result.youtubeUrl
            ? `Live: ${result.youtubeUrl}`
            : 'Publish finished.',
      )
      await refresh()
    } catch (e) {
      setPublishMsg(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function runResearch(kind: 'audience' | 'market') {
    setBusy(true)
    setPublishMsg(
      kind === 'audience'
        ? 'Marketing researching what the public wants for max views…'
        : 'Marketing running market research…',
    )
    try {
      await api(`/api/youtube/research/${kind}`, { method: 'POST', body: JSON.stringify({}) })
      setPublishMsg(
        kind === 'audience' ? 'Audience research filed.' : 'Market research filed.',
      )
      await refresh()
    } catch (e) {
      setPublishMsg(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function runRnd() {
    setBusy(true)
    setPublishMsg('R&D researching & developing…')
    try {
      await api('/api/youtube/rnd/develop', { method: 'POST', body: JSON.stringify({}) })
      setPublishMsg('R&D development filed.')
      await refresh()
    } catch (e) {
      setPublishMsg(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  if (!dash || !dash.channel) {
    return <div className="page">Booting @ssportsfreak18…</div>
  }

  const path = dash.millionPath
  const subPlan = dash.subscriberPlan
  const ch = dash.channel
  const oauth = dash.oauth

  return (
    <div className="page yt-page">
      <header className="yt-hero">
        <div>
          <p className="eyebrow">
            Phase 1 · Grow subscribers · Marketing researches demand → Growth + Media lock the slate
          </p>
          <h1>{ch.name}</h1>
          <p className="lede">
            {ch.handle} — {ch.niche}. Focus now: get people to{' '}
            <strong>Subscribe</strong> (YPP needs ~1k subs + 4k watch hours). Monetization comes after.
          </p>
          <p className="muted">{ch.positioning}</p>
          {(ch.channelUrl || ch.googleAccountEmail) && (
            <p className="muted">
              {ch.channelUrl ? (
                <a href={ch.channelUrl} target="_blank" rel="noreferrer">
                  {ch.channelUrl.replace(/^https?:\/\//, '')}
                </a>
              ) : null}
              {ch.channelUrl && ch.googleAccountEmail ? ' · ' : null}
              {ch.googleAccountEmail ? <span>{ch.googleAccountEmail}</span> : null}
            </p>
          )}
        </div>
        <div className="yt-hero__actions">
          <Link className="btn" to="/floor">
            Live floor
          </Link>
          {oauth?.connected ? (
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => void api('/api/youtube/oauth/disconnect', { method: 'POST' }).then(refresh)}
            >
              Disconnect Google
            </button>
          ) : (
            <a className="btn btn-primary" href="/api/youtube/oauth/start">
              Connect Google
            </a>
          )}
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => void queue(1)}
          >
            Produce 1 (team picks)
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => void queue(5)}
          >
            Queue 5 — subscribe slate
          </button>
        </div>
      </header>

      <section className="panel">
        <header className="panel-head">
          <h2>YouTube upload</h2>
          <span>
            {oauth?.connected
              ? `Connected · ${oauth.channelCustomUrl || oauth.channelTitle || 'channel'} · ${oauth.privacy}`
              : oauth?.clientConfigured
                ? 'OAuth client ready — connect Google'
                : 'Add YOUTUBE_CLIENT_ID + YOUTUBE_CLIENT_SECRET'}
          </span>
        </header>
        {oauth?.connected && oauth.channelMatchesExpected === false ? (
          <p className="muted" style={{ color: '#e07070' }}>
            Wrong channel: uploads go to{' '}
            <strong>{oauth.channelTitle}</strong> ({oauth.channelCustomUrl || 'no handle'}) instead of{' '}
            <strong>{oauth.expectedHandle || '@ssportsfreak18'}</strong>. Click{' '}
            <strong>Disconnect Google</strong>, then <strong>Connect Google</strong> again and choose
            the ssportsfreak18 Brand Account / channel when Google asks.
          </p>
        ) : null}
        <p className="muted">
          Each publish builds a real video: <strong>narrator voice</strong>, stock/CC{' '}
          <strong>B-roll images</strong>, captions, and an <strong>AI host</strong> PiP. Default
          privacy is <strong>{oauth?.privacy || 'unlisted'}</strong>
          {oauth?.autoPublish ? ' · auto-publish on' : ' · manual publish'}.
        </p>
        {dash.render ? (
          <p className="muted">
            Narrator: {dash.render.ttsProvider} / {dash.render.ttsVoice}
            {dash.render.aiPresenter ? ' · AI host on' : ' · AI host off'}
            {dash.render.pexelsConfigured ? ' · Pexels on' : ' · Openverse B-roll'}
          </p>
        ) : null}
        {!oauth?.clientConfigured ? (
          <p className="muted">
            Google Cloud → enable YouTube Data API v3 → create OAuth client → add redirect URI{' '}
            <code>{oauth?.redirectUri}</code>
          </p>
        ) : null}
        {publishMsg ? <p className="ok">{publishMsg}</p> : null}
      </section>

      <section className="panel">
        <header className="panel-head">
          <h2>Copyright & rights</h2>
          <span>
            {dash.copyright
              ? `${dash.copyright.burnIn} · ${dash.copyright.ownerName}`
              : 'Configuring'}
          </span>
        </header>
        {dash.copyright ? (
          <>
            <p className="muted">{dash.copyright.rightsNotice}</p>
            <p className="muted">
              DMCA / licensing: {dash.copyright.contactEmail}. Morgan Vale (General Counsel) clears
              each upload; third-party stills are license-tracked and attributed in the description.
            </p>
            <ul>
              {dash.copyright.checklist.map((c) => (
                <li key={c.id}>
                  {c.done ? '✓' : '○'} {c.label}
                  {c.why ? <span className="muted"> — {c.why}</span> : null}
                </li>
              ))}
            </ul>
            <p className="muted">{dash.copyright.disclaimer}</p>
          </>
        ) : (
          <p className="muted">Loading copyright status…</p>
        )}
      </section>

      <section className="panel">
        <header className="panel-head">
          <h2>Marketing research desk</h2>
          <span>
            {dash.research
              ? `${dash.research.summary.total} findings · avg view potential ${dash.research.summary.avgViewPotential}`
              : 'Bootstrapping'}
          </span>
        </header>
        <p className="muted">
          Vera Cole (Marketing) researches what the public wants for max views and runs market
          research (demand vs saturation). Growth + Media use those briefs when queueing the slate.
        </p>
        <div className="yt-kit-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => void runResearch('audience')}
          >
            Run audience research
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => void runResearch('market')}
          >
            Run market research
          </button>
        </div>
        {dash.research?.summary.topTitles?.length ? (
          <div className="yt-research-tops">
            <h3>Top Marketing title ideas</h3>
            <ul>
              {dash.research.summary.topTitles.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="yt-research-list">
          {(dash.research?.findings || []).slice(0, 6).map((f) => (
            <article key={f.id} className="yt-research-card">
              <header>
                <span className={`status status-${f.kind === 'audience' ? 'ready' : 'qa'}`}>
                  {f.kind}
                </span>
                <strong>{f.title}</strong>
              </header>
              <p className="muted">{f.insight}</p>
              <p className="muted">
                View potential {f.viewPotential} · Demand {f.demandScore} · Competition{' '}
                {f.competitionScore}
                {f.researcherName ? ` · ${f.researcherName}` : ''}
              </p>
              {f.recommendedTitles.length ? (
                <ul>
                  {f.recommendedTitles.slice(0, 3).map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              ) : null}
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <header className="panel-head">
          <h2>R&D lab</h2>
          <span>
            {dash.rnd
              ? `${dash.rnd.summary.total} developments · avg impact ${dash.rnd.summary.avgImpact}`
              : 'Bootstrapping'}
          </span>
        </header>
        <p className="muted">
          Dr. Lina Park + Hypothesis research and develop formats, pipelines, prototypes, and
          tooling — they invent better ways to make videos, not pick topics.
        </p>
        <div className="yt-kit-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => void runRnd()}
          >
            Run R&D development
          </button>
        </div>
        <div className="yt-research-list">
          {(dash.rnd?.developments || []).slice(0, 4).map((d) => (
            <article key={d.id} className="yt-research-card">
              <header>
                <span className="status status-scripting">{d.kind}</span>
                <strong>{d.title}</strong>
              </header>
              <p className="muted">{d.approach}</p>
              <p className="muted">
                Impact {d.impactScore}
                {d.developerName ? ` · ${d.developerName}` : ''} · Next: {d.nextStep}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="metrics yt-metrics">
        <div className="metric">
          <span>Cadence</span>
          <strong>{ch.cadencePerWeek}/week</strong>
        </div>
        <div className="metric">
          <span>Episodes</span>
          <strong>{dash.metrics.episodes}</strong>
        </div>
        <div className="metric">
          <span>Ready kits</span>
          <strong>{dash.metrics.ready}</strong>
        </div>
        <div className="metric">
          <span>Published</span>
          <strong>{dash.metrics.published ?? 0}</strong>
        </div>
        <div className="metric">
          <span>In production</span>
          <strong>{dash.metrics.inFlight}</strong>
        </div>
        <div className="metric metric--train">
          <span>YPP gate</span>
          <strong>1k subs</strong>
        </div>
        <div className="metric">
          <span>Watch hours</span>
          <strong>4k</strong>
        </div>
      </section>

      {subPlan ? (
        <section className="panel">
          <header className="panel-head">
            <h2>{subPlan.headline}</h2>
            <span>Phase: {subPlan.phase}</span>
          </header>
          <p className="muted">{subPlan.why}</p>
          <ul>
            {subPlan.playbook.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="muted">
            Near-term checkpoints: {subPlan.targets.nearTerm.join(' → ')} → YPP (
            {subPlan.targets.yppSubs} subs / {subPlan.targets.yppWatchHours} hrs)
          </p>
        </section>
      ) : null}

      <section className="panel million-panel">
        <header className="panel-head">
          <h2>Later: $1M path (after YPP)</h2>
          <span className={path.yearly.hitsMillion ? 'ok' : ''}>
            Model total {path.yearly.totalDisplay}
            {path.yearly.hitsMillion ? ' — clears $1M' : ` — gap ${path.yearly.millionGapDisplay}`}
          </span>
        </header>
        <p className="muted">
          Parked until monetization unlocks. Right now every kit optimizes for Subscribe, not checkout.
        </p>
        <div className="million-grid">
          <div>
            <h3>Assumptions</h3>
            <ul>
              <li>{path.assumptions.videosPerWeek} videos / week</li>
              <li>{path.assumptions.avgViewsPerVideo.toLocaleString()} avg views / video</li>
              <li>${path.assumptions.rpmDollars.toFixed(2)} RPM</li>
              <li>
                ${path.assumptions.affiliatePerViewDollars.toFixed(2)} affiliate / view
              </li>
              <li>
                {(path.assumptions.productConversionRate * 100).toFixed(2)}% buy Content Sprint @ $
                {path.assumptions.productAovDollars}
              </li>
              <li>${path.assumptions.sponsorMonthlyDollars.toLocaleString()}/mo sponsorships</li>
            </ul>
          </div>
          <div>
            <h3>Yearly stack</h3>
            <ul className="stack-list">
              <li>
                <span>YouTube ads</span>
                <strong>{path.yearly.adsDisplay}</strong>
              </li>
              <li>
                <span>Affiliates</span>
                <strong>{path.yearly.affiliateDisplay}</strong>
              </li>
              <li>
                <span>HELIX products</span>
                <strong>{path.yearly.productDisplay}</strong>
              </li>
              <li>
                <span>Sponsorships</span>
                <strong>{path.yearly.sponsorDisplay}</strong>
              </li>
              <li className="total">
                <span>Total</span>
                <strong>{path.yearly.totalDisplay}</strong>
              </li>
            </ul>
          </div>
          <div>
            <h3>Why this niche</h3>
            <ul>
              {path.whyThisNiche.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        </div>
        <div className="milestones">
          {path.milestones.map((m) => (
            <article key={m.name}>
              <h4>{m.name}</h4>
              <p>{m.target}</p>
              <span>{m.monthlyBurnFocus}</span>
            </article>
          ))}
        </div>
      </section>

      <div className="yt-split">
        <section className="panel">
          <header className="panel-head">
            <h2>Production queue</h2>
            <span>
              {dash.llmLabel
                ? dash.llmLabel
                : dash.openaiConfigured
                  ? 'AI drafting on'
                  : 'Scaffold mode — add XAI_API_KEY (Grok) or OPENAI_API_KEY'}
            </span>
          </header>
          <form
            className="yt-queue-form"
            onSubmit={(e) => {
              e.preventDefault()
              void queue(1, customTitle)
              setCustomTitle('')
            }}
          >
            <input
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Optional custom title — or leave blank for topic bank"
            />
            <button className="btn btn-primary" type="submit" disabled={busy}>
              Queue episode
            </button>
          </form>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ep</th>
                  <th>Title</th>
                  <th>Status</th>
                  <th>Est. views</th>
                  <th>Est. $</th>
                </tr>
              </thead>
              <tbody>
                {dash.videos.map((v) => (
                  <tr
                    key={v.id}
                    className={selectedId === v.id ? 'is-selected' : ''}
                    onClick={() => setSelectedId(v.id)}
                  >
                    <td>{v.episode}</td>
                    <td>{v.title}</td>
                    <td>
                      <span className={`status status-${v.status}`}>{v.status.replaceAll('_', ' ')}</span>
                    </td>
                    <td>{v.estimatedViews ? v.estimatedViews.toLocaleString() : '—'}</td>
                    <td>{v.estimatedRevenueCents ? money(v.estimatedRevenueCents) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <header className="panel-head">
            <h2>{selected ? `Episode ${selected.episode}` : 'Publish kit'}</h2>
            {selected && <span className={`status status-${selected.status}`}>{selected.status}</span>}
          </header>
          {!selected ? (
            <p className="muted">Queue a video to watch bots build the publish kit.</p>
          ) : (
            <>
              <div className="yt-kit-actions">
                {selected.status === 'ready' || selected.status === 'failed' ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={busy || !oauth?.connected}
                    onClick={() => void publish(selected.id)}
                  >
                    {oauth?.connected ? 'Render + publish to YouTube' : 'Connect Google to publish'}
                  </button>
                ) : null}
                {selected.status === 'published' ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={busy || !oauth?.connected}
                    onClick={() => void publish(selected.id, true)}
                  >
                    Re-render + publish new cut
                  </button>
                ) : null}
                {selected.youtubeUrl ? (
                  <a className="btn" href={selected.youtubeUrl} target="_blank" rel="noreferrer">
                    Open on YouTube
                  </a>
                ) : null}
              </div>
              {selected.error ? <p className="muted">Error: {selected.error}</p> : null}
              {selected.packMarkdown ? (
                <pre className="deliverable">{selected.packMarkdown}</pre>
              ) : (
                <p className="muted">
                  Bots are on it ({selected.status.replaceAll('_', ' ')}). This panel refreshes live.
                </p>
              )}
            </>
          )}
        </section>
      </div>

      <section className="panel">
        <header className="panel-head">
          <h2>Format rules (faceless)</h2>
        </header>
        <p className="muted">{ch.avatarStyle}</p>
        <ol className="steps yt-steps">
          <li>
            <strong>Script</strong>
            <span>Production bots write VO + SEO titles.</span>
          </li>
          <li>
            <strong>Voice</strong>
            <span>Neural narrator (Edge TTS by default; ElevenLabs/OpenAI if keyed).</span>
          </li>
          <li>
            <strong>Visuals</strong>
            <span>B-roll stills + Ken Burns + AI host PiP + captions.</span>
          </li>
          <li>
            <strong>Ship</strong>
            <span>Upload to YouTube when Google is connected (default unlisted).</span>
          </li>
        </ol>
      </section>
    </div>
  )
}
