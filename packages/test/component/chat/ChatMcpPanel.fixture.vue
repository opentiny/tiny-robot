<script setup lang="ts">
import { ref } from 'vue'
import { CHAT_MCP_RIGHT_ASIDE_PANEL_ID, TrChatUI, type ChatMcpView } from '@opentiny/tiny-robot-chat'
import type { ExtensionManagerTab } from '@opentiny/tiny-robot'

const props = withDefaults(defineProps<{ extensionLabel?: string; withMcp?: boolean; withSkills?: boolean }>(), {
  extensionLabel: '扩展',
  withMcp: true,
  withSkills: false,
})

const mcp: ChatMcpView = {
  servers: [
    { id: 'installed', name: 'Installed Server', installed: true, enabled: true },
    { id: 'available', name: 'Available Server', installed: false, enabled: false },
  ],
  tools: {
    installed: [{ id: 'search', name: 'Search Tool', enabled: true }],
  },
}
const event = ref('')
const extensionTabs: ExtensionManagerTab[] = [{ id: 'skills', label: 'Skills', items: [] }]
</script>

<template>
  <div style="width: 960px; height: 700px">
    <TrChatUI
      :data="{ mcp: props.withMcp ? mcp : undefined }"
      :ui="{
        labels: { extensions: props.extensionLabel },
        layout: { leftAside: false },
        extensions: props.withSkills ? { tabs: extensionTabs } : undefined,
      }"
      :default-right-aside-open="true"
      :active-right-aside-panel-id="CHAT_MCP_RIGHT_ASIDE_PANEL_ID"
      @mcp-create-server="event = JSON.stringify({ kind: 'create', ...$event })"
      @mcp-tool-enabled-change="event = JSON.stringify({ kind: 'tool', ...$event })"
      @mcp-add-server="event = JSON.stringify({ kind: 'add', ...$event })"
      @mcp-remove-server="event = JSON.stringify({ kind: 'remove', ...$event })"
      @mcp-server-enabled-change="event = JSON.stringify({ kind: 'server', ...$event })"
    />
    <output data-testid="event">{{ event }}</output>
  </div>
</template>
