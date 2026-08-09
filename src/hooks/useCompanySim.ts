import { useEffect, useRef, useState } from 'react'
import { createInitialState, tickCompany } from '../company/simulation'
import type { ActivityEvent, CompanyState } from '../company/types'

export function useCompanySim(intervalMs = 1400) {
  const [state, setState] = useState<CompanyState>(() => createInitialState())
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    const id = window.setInterval(() => {
      if (!stateRef.current.running) return
      setState((prev) => tickCompany(prev))
    }, intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])

  const toggleRunning = () =>
    setState((prev) => ({ ...prev, running: !prev.running }))

  const injectCapital = (amount: number) =>
    setState((prev) => {
      const event: ActivityEvent = {
        id: `evt-stake-${Date.now()}`,
        ts: Date.now(),
        agentId: 'stakeholder',
        agentName: 'Erik (Stakeholder)',
        department: 'executive',
        message: `Injected $${amount.toLocaleString()} operating capital.`,
        kind: 'revenue',
      }
      return {
        ...prev,
        cash: prev.cash + amount,
        events: [event, ...prev.events].slice(0, 80),
      }
    })

  const requestHireSurge = () =>
    setState((prev) => {
      const event: ActivityEvent = {
        id: `evt-hire-surge-${Date.now()}`,
        ts: Date.now(),
        agentId: 'stakeholder',
        agentName: 'Erik (Stakeholder)',
        department: 'people',
        message: 'Authorized hiring surge. CHO is opening capacity.',
        kind: 'hire',
      }
      return {
        ...prev,
        backlog: Math.min(120, prev.backlog + 25),
        agents: prev.agents.map((a) =>
          a.role === 'CHO'
            ? { ...a, status: 'hiring', focus: 'Stakeholder-requested hiring surge' }
            : a,
        ),
        events: [event, ...prev.events].slice(0, 80),
      }
    })

  return { state, toggleRunning, injectCapital, requestHireSurge }
}
