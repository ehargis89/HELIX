import type { ActivityEvent } from '../company/types'

interface Props {
  events: ActivityEvent[]
}

export function ActivityFeed({ events }: Props) {
  return (
    <section className="panel feed">
      <header className="panel__head">
        <h2>Live Floor Feed</h2>
        <span>{events.length} signals</span>
      </header>
      <ul className="feed__list">
        {events.map((e) => (
          <li key={e.id} className={`feed__item feed__item--${e.kind}`}>
            <div className="feed__meta">
              <strong>{e.agentName}</strong>
              <time>{new Date(e.ts).toLocaleTimeString()}</time>
            </div>
            <p>{e.message}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
