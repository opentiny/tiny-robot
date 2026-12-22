import ActionGroup, { ActionGroupItem } from '../../../components/src/action-group'
import type {
  ActionGroupItemProps,
  ActionGroupProps,
  ActionGroupSlots,
} from '../../../components/src/action-group/index.type'

const groupProps = { maxNum: 1, showTooltip: true, dropDownShowLabelOnly: true } satisfies ActionGroupProps
const itemProps = { name: 'edit', label: 'Edit' } satisfies ActionGroupItemProps
const defaultOnlySlots = { default: () => [] } satisfies ActionGroupSlots

void ActionGroup
void ActionGroupItem
void groupProps
void itemProps
void defaultOnlySlots
