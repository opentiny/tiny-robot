import type { AnchorItem } from '../../../components/src/anchor/index.type'

export const anchorItems: AnchorItem[] = [
  {
    id: 'alpha',
    label: 'Alpha release',
    searchText: 'Deployment checklist',
    tooltipText: 'Alpha release details',
    meta: { code: 'A1', custom: true },
  },
  { id: 'beta', label: 'Beta testing', searchText: 'Rollback validation', meta: { code: 'B2' } },
  {
    id: 'gamma',
    label: 'Gamma rollout',
    searchText: 'ALPHA appears in the reply',
    tooltipText: 'Gamma rollout details',
    meta: { code: 'G3', custom: true },
  },
]
