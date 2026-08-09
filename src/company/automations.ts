import type { AutomationArea } from './types'

/**
 * Five areas of need the staff selected for full automation
 * with positive income streams (stakeholder-approved pipeline).
 */
export const AUTOMATION_AREAS: AutomationArea[] = [
  {
    id: 'auto-leads',
    title: 'Lead Qualification Engine',
    problem: 'SMBs waste hours manually scoring and routing inbound leads.',
    product:
      'Autonomous intake → enrich → score → book meetings. Sold as a managed pipeline service.',
    incomeModel: 'Per-qualified-lead fees + monthly retainer',
    projectedMonthly: 18000,
    automationLevel: 42,
    ownerDept: 'growth',
    status: 'building',
    milestones: [
      'Enrichment connectors live',
      'Scoring model calibrated',
      'Calendar booking loop closed',
      'First 10 paying clients',
    ],
  },
  {
    id: 'auto-content',
    title: 'Content Production Line',
    problem: 'Companies need steady SEO/newsletter output without a full editorial staff.',
    product:
      'Bot floor drafts, QA gates, and publishes niche content packs on a subscription cadence.',
    incomeModel: 'Tiered content subscriptions ($1.5k–$8k/mo)',
    projectedMonthly: 24000,
    automationLevel: 55,
    ownerDept: 'production',
    status: 'piloting',
    milestones: [
      'Brief → draft → edit pipeline',
      'Brand voice memory per client',
      'Publish adapters (web/email)',
      'Churn under 5%',
    ],
  },
  {
    id: 'auto-compliance',
    title: 'Compliance Document Factory',
    problem: 'Policy, contract, and audit packs are slow, expensive, and error-prone.',
    product:
      'Template intelligence + legal checklist bots that generate and refresh compliance kits.',
    incomeModel: 'Per-document packs + annual compliance retainers',
    projectedMonthly: 15000,
    automationLevel: 28,
    ownerDept: 'quality',
    status: 'building',
    milestones: [
      'Clause library v1',
      'Human-in-loop attorney review mode',
      'Diff/version tracking',
      'SOC2-oriented kit SKU',
    ],
  },
  {
    id: 'auto-support',
    title: 'Support Desk Autopilot',
    problem: 'Support queues spike cost while response quality slips overnight.',
    product:
      'White-label AI support that resolves tier-1 tickets and escalates cleanly to humans.',
    incomeModel: 'SaaS seats + resolution-based overage',
    projectedMonthly: 32000,
    automationLevel: 61,
    ownerDept: 'engineering',
    status: 'piloting',
    milestones: [
      'Knowledge ingestion pipeline',
      'Escalation SLA engine',
      'Multichannel adapters',
      'Enterprise SSO packaging',
    ],
  },
  {
    id: 'auto-radar',
    title: 'Market Research Radar',
    problem: 'Competitive intel is ad-hoc; decisions lag the market.',
    product:
      'Always-on scanners that produce weekly competitor and niche opportunity reports.',
    incomeModel: 'Research subscriptions + custom deep-dive fees',
    projectedMonthly: 12000,
    automationLevel: 35,
    ownerDept: 'rnd',
    status: 'proposed',
    milestones: [
      'Source crawlers + signal scoring',
      'Weekly report generator',
      'Alert webhooks for clients',
      'Premium analyst add-on',
    ],
  },
]
