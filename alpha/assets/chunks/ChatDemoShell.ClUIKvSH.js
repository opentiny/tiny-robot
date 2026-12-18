const n=`<script setup lang="ts">
import '@opentiny/tiny-robot-chat/dist/style.css'
import './shared/base.css'
<\/script>

<template>
  <div class="chat-case-shell">
    <slot />
  </div>
</template>

<style scoped>
.chat-case-shell {
  container-type: inline-size;
  box-sizing: border-box;
  width: 100%;
  height: min(880px, calc(var(--docs-viewport-height, 100vh) - 180px));
  min-height: 0;
  overflow: visible;
  background: var(--tr-container-bg-default);
}

.chat-case-shell > :deep(*) {
  width: 100%;
  min-width: 0;
  height: 100%;
  min-height: 0;
}

.chat-case-shell :deep(.tr-chat-ui) {
  --tr-layout-height: 100%;
  height: 100%;
  min-height: 0;
}

@media (max-width: 640px) {
  .chat-case-shell {
    height: 640px;
  }
}
</style>
`;export{n as default};
