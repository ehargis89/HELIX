import { DEPARTMENTS } from '../company/departments'
import type { AutomationArea } from '../company/types'

interface Props {
  areas: AutomationArea[]
}

export function AutomationBoard({ areas }: Props) {
  const totalProjected = areas.reduce((s, a) => s + a.projectedMonthly, 0)
  const blended = areas.reduce(
    (s, a) => s + (a.projectedMonthly * a.automationLevel) / 100,
    0,
  )

  return (
    <section className="panel autos">
      <header className="panel__head">
        <h2>Five Automation Income Streams</h2>
        <span>
          Blended run-rate ${Math.round(blended).toLocaleString()}/mo · Target $
          {totalProjected.toLocaleString()}/mo
        </span>
      </header>
      <div className="autos__grid">
        {areas.map((a, i) => {
          const color = DEPARTMENTS.find((d) => d.id === a.ownerDept)?.color ?? '#888'
          return (
            <article key={a.id} className="auto-card" style={{ ['--zone' as string]: color }}>
              <div className="auto-card__top">
                <span className="auto-card__idx">0{i + 1}</span>
                <span className={`auto-card__status auto-card__status--${a.status}`}>
                  {a.status}
                </span>
              </div>
              <h3>{a.title}</h3>
              <p className="auto-card__problem">{a.problem}</p>
              <p className="auto-card__product">{a.product}</p>
              <p className="auto-card__model">
                <strong>Income:</strong> {a.incomeModel}
              </p>
              <div className="auto-card__meter">
                <div className="auto-card__meter-label">
                  <span>Automation</span>
                  <span>{a.automationLevel.toFixed(0)}%</span>
                </div>
                <div className="auto-card__track">
                  <div
                    className="auto-card__fill"
                    style={{ width: `${a.automationLevel}%` }}
                  />
                </div>
              </div>
              <p className="auto-card__mrr">
                ${a.projectedMonthly.toLocaleString()}
                <small>/mo at full automation</small>
              </p>
              <ul className="auto-card__milestones">
                {a.milestones.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </article>
          )
        })}
      </div>
    </section>
  )
}
