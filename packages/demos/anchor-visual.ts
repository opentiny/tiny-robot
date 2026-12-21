const items = [
  { id: 'section-1', label: '1. 背景与视觉目标' },
  { id: 'section-2', label: '2. 固定容器与字体策略' },
  { id: 'section-3', label: '3. 跨框架共享基线契约' },
  { id: 'section-4', label: '4. CI 校验与受控更新流程' },
]

const tooltipItems = items.map((item, index) =>
  index === 1 ? { ...item, label: '2. 固定容器与字体策略：跨框架视觉回归验证和发布检查' } : item,
)

export function anchorVisualItems(scenario: string) {
  return scenario === 'tooltip' || scenario === 'tooltip-left' ? tooltipItems : items
}
