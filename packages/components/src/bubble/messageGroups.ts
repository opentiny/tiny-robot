import { getBubbleMessageGroups as groupMessages } from '@opentiny/tiny-robot-core/bubble'
import type { BubbleListProps, BubbleMessage, BubbleMessageGroup, BubbleRoleConfig } from './index.type'

/** 按角色或自定义策略分组，保留每条消息在原列表中的索引。 */
export function getBubbleMessageGroups(
  messages: BubbleMessage[],
  groupStrategy?: BubbleListProps['groupStrategy'],
  dividerRole?: string,
  roleConfigs?: Record<string, BubbleRoleConfig>,
  fallbackRole = 'assistant',
): BubbleMessageGroup[] {
  return groupMessages(messages, groupStrategy, dividerRole, roleConfigs, fallbackRole)
}
