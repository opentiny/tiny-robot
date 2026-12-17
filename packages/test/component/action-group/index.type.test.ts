import {
  ActionGroup,
  ActionGroupItem,
  type ActionGroupItemProps,
  type ActionGroupProps,
  type ActionGroupSlots,
} from '@opentiny/tiny-robot'

const groupProps = { maxNum: 1, showTooltip: true, dropDownShowLabelOnly: true } satisfies ActionGroupProps
const itemProps = { name: 'edit', label: 'Edit' } satisfies ActionGroupItemProps
const defaultOnlySlots = { default: () => [] } satisfies ActionGroupSlots

void ActionGroup
void ActionGroupItem
void groupProps
void itemProps
void defaultOnlySlots
