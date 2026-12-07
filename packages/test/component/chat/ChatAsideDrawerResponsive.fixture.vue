<script setup lang="ts">
import { type ChatUIData, type ChatUIOptions, TrChatUI as ChatUI } from '@opentiny/tiny-robot-chat'

const data: ChatUIData = { mcp: {} }
const ui: ChatUIOptions = {
  header: false,
  sender: false,
  layout: {
    mobileBreakpoint: 600,
    surface: { mode: 'normal' },
    leftAside: { mode: 'drawer', defaultOpen: false },
    rightAside: { mode: 'drawer' },
  },
}
</script>

<template>
  <ChatUI :data="data" :ui="ui" :default-right-aside-open="true" />
</template>
