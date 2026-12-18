import { normalizeModelFields } from './featureFields'
import type {
  ModelSelectorFilterMethod,
  ModelSelectorOption,
  ModelSelectorOptionGroup,
  ModelSelectorPanelClass,
  NormalizedModelSelectorOption,
} from './types'

const DEFAULT_GROUP_KEY = '__tr-model-selector-ungrouped__'

function normalizeText(value?: string): string {
  return value?.trim() ?? ''
}

function createSearchText(parts: Array<string | undefined>): string {
  return parts
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(' ')
    .toLocaleLowerCase()
}

export interface NormalizeModelOptionsConfig<TIcon = unknown> {
  unwrapIcon?: (icon: TIcon) => TIcon
}

export function normalizeModelOptions<TIcon = unknown>(
  models: readonly ModelSelectorOption<TIcon>[],
  config?: NormalizeModelOptionsConfig<TIcon>,
): readonly NormalizedModelSelectorOption<TIcon>[] {
  const seenIds = new Set<string>()
  const normalizedOptions: NormalizedModelSelectorOption<TIcon>[] = []

  models.forEach((model, index) => {
    if (seenIds.has(model.id)) {
      return
    }

    seenIds.add(model.id)

    const label = normalizeText(model.label) || model.id
    const description = normalizeText(model.description) || undefined
    const group = normalizeText(model.group)
    const groupKey = group ? `group:${group}` : DEFAULT_GROUP_KEY
    const icon =
      typeof model.icon === 'string'
        ? model.icon
        : model.icon !== undefined && model.icon !== null
          ? config?.unwrapIcon
            ? config.unwrapIcon(model.icon as TIcon)
            : model.icon
          : undefined

    const rawSnapshot: ModelSelectorOption<TIcon> = Object.freeze({
      ...model,
      id: model.id,
      label: model.label,
      ...(model.description !== undefined ? { description: model.description } : {}),
      ...(model.disabled !== undefined ? { disabled: model.disabled } : {}),
      ...(model.group !== undefined ? { group: model.group } : {}),
      ...(icon !== undefined ? { icon } : {}),
      ...(model.features !== undefined ? { features: normalizeModelFields(model.features) } : {}),
    })

    normalizedOptions.push(
      Object.freeze({
        key: `id:${model.id}`,
        index,
        id: model.id,
        label,
        description,
        icon,
        disabled: Boolean(model.disabled),
        groupKey,
        searchText: createSearchText([label, model.id, description, group]),
        raw: rawSnapshot,
      }),
    )
  })

  return Object.freeze(normalizedOptions)
}

export function getDuplicateModelIds<TIcon = unknown>(models: readonly ModelSelectorOption<TIcon>[]): string[] {
  const seenIds = new Set<string>()
  const duplicateIds = new Set<string>()

  models.forEach((model) => {
    if (seenIds.has(model.id)) {
      duplicateIds.add(model.id)
    } else {
      seenIds.add(model.id)
    }
  })

  return [...duplicateIds]
}

export function filterModelOptions<TIcon = unknown>(
  normalizedOptions: readonly NormalizedModelSelectorOption<TIcon>[],
  query: string,
  searchable: boolean,
  filterMethod?: ModelSelectorFilterMethod<TIcon>,
): readonly NormalizedModelSelectorOption<TIcon>[] {
  const keyword = query.trim()
  if (!searchable || !keyword) {
    return normalizedOptions
  }

  if (filterMethod) {
    return Object.freeze(normalizedOptions.filter((option) => filterMethod(keyword, option.raw)))
  }

  const normalizedKeyword = keyword.toLocaleLowerCase()
  return Object.freeze(normalizedOptions.filter((option) => option.searchText.includes(normalizedKeyword)))
}

export function groupModelOptions<TIcon = unknown>(
  visibleOptions: readonly NormalizedModelSelectorOption<TIcon>[],
): readonly ModelSelectorOptionGroup<TIcon>[] {
  const groupMap = new Map<
    string,
    {
      key: string
      index: number
      group: string
      label: string
      items: NormalizedModelSelectorOption<TIcon>[]
    }
  >()

  visibleOptions.forEach((option) => {
    const existingGroup = groupMap.get(option.groupKey)
    if (existingGroup) {
      existingGroup.items.push(option)
      return
    }

    const groupName = option.raw.group?.trim() ?? ''
    groupMap.set(option.groupKey, {
      key: option.groupKey,
      index: groupMap.size,
      group: groupName,
      label: groupName,
      items: [option],
    })
  })

  return Object.freeze(
    [...groupMap.values()].map((group) =>
      Object.freeze({
        ...group,
        items: Object.freeze(group.items),
      }),
    ),
  )
}

export function normalizePanelClass(panelClass?: ModelSelectorPanelClass): string[] {
  if (!panelClass) {
    return []
  }

  if (typeof panelClass === 'string') {
    return panelClass
      .split(/\s+/)
      .map((item) => item.trim())
      .filter(Boolean)
  }

  if (Array.isArray(panelClass)) {
    return panelClass
      .flatMap((item) => item.split(/\s+/))
      .map((item) => item.trim())
      .filter(Boolean)
  }

  return Object.entries(panelClass)
    .filter(([, enabled]) => Boolean(enabled))
    .map(([name]) => name.trim())
    .filter(Boolean)
}
