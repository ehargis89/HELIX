import type { Department } from './types'

export const DEPARTMENTS: Department[] = [
  {
    id: 'executive',
    name: 'Executive Bridge',
    brief: 'Strategy, capital allocation, and stakeholder reporting.',
    color: '#c8a45a',
  },
  {
    id: 'security',
    name: 'Security Wing',
    brief: 'Threat monitoring, access control, and incident response.',
    color: '#d45d4c',
  },
  {
    id: 'production',
    name: 'Production Floor',
    brief: 'Throughput lines that ship customer-ready work units.',
    color: '#3d8b7a',
  },
  {
    id: 'rnd',
    name: 'R&D Lab',
    brief: 'New product concepts, experiments, and IP bets.',
    color: '#5b7fd6',
  },
  {
    id: 'quality',
    name: 'Quality Gate',
    brief: 'Inspection, defect burn-down, and release readiness.',
    color: '#8a6bb5',
  },
  {
    id: 'engineering',
    name: 'Engineering Bay',
    brief: 'Systems, platforms, and product implementation.',
    color: '#2f6f8f',
  },
  {
    id: 'it',
    name: 'IT Ops',
    brief: 'Uptime, tooling, identity, and infrastructure.',
    color: '#6a7a4e',
  },
  {
    id: 'people',
    name: 'People Ops',
    brief: 'Hiring bots, capacity planning, and culture systems.',
    color: '#b8734a',
  },
  {
    id: 'finance',
    name: 'Finance Cell',
    brief: 'Cash runway, unit economics, and pricing experiments.',
    color: '#4a8f6a',
  },
  {
    id: 'growth',
    name: 'Growth Desk',
    brief: 'Demand capture, packaging, and revenue loops.',
    color: '#c4783a',
  },
]
