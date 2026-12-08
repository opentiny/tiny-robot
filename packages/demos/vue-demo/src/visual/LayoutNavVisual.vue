<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  TrContainer,
  TrConversations,
  TrDragOverlay,
  TrHistory,
  TrLayout,
  TrLayoutAsideToggle,
} from '@opentiny/tiny-robot'
import { MOCK_HISTORY_GROUPS } from './mockData'

defineProps<{
  component: string
  scenario: string
}>()

const dragZoneRef = ref<HTMLElement | null>(null)
const dragTarget = ref<HTMLElement | null>(null)

onMounted(() => {
  dragTarget.value = dragZoneRef.value
})
</script>

<template>
  <section v-if="component === 'conversations'" class="visual-stage-box">
    <TrConversations />
  </section>

  <section v-else-if="component === 'history'" class="visual-stage-box" style="max-width: 340px">
    <TrHistory v-if="scenario === 'default'" :data="MOCK_HISTORY_GROUPS" selected="hist-1" />
    <TrHistory v-else :data="[]" />
  </section>

  <section
    v-else-if="component === 'container'"
    class="visual-stage-relative"
    style="height: 520px; border: 1px solid var(--tr-border-color-default); border-radius: 12px; overflow: hidden"
  >
    <TrContainer
      :show="true"
      :fullscreen="false"
      title="TinyRobot 智能助手"
      style="--tr-container-width: min(480px, 100vw); box-sizing: border-box"
    >
      <div style="padding: 16px">
        <p style="margin: 0 0 8px; font-weight: 600">容器主体区域</p>
        <p style="margin: 0; color: var(--tr-text-secondary)">
          用于验证 Container Header / Body / Footer 在亮暗主题与窄屏下的排版一致性。
        </p>
      </div>
      <template #footer>
        <div
          style="
            padding: 12px 16px;
            border-top: 1px solid var(--tr-border-color-default);
            color: var(--tr-text-secondary);
            font-size: 13px;
          "
        >
          底部操作栏插槽
        </div>
      </template>
    </TrContainer>
  </section>

  <section
    v-else-if="component === 'layout'"
    style="height: 560px; border: 1px solid var(--tr-border-color-default); border-radius: 12px; overflow: hidden"
  >
    <TrLayout
      mode="normal"
      :left-aside="{ mode: 'dock', open: scenario === 'expanded', expandedWidth: 240, collapsedWidth: 52 }"
      :right-aside="{ mode: 'dock', open: scenario === 'expanded', expandedWidth: 220 }"
    >
      <template #left-aside>
        <div style="padding: 16px; height: 100%; background: var(--tr-container-bg-default-2)">
          <div style="font-weight: 600; margin-bottom: 12px">会话历史</div>
          <div style="font-size: 13px; color: var(--tr-text-secondary)">视觉基线评审</div>
        </div>
      </template>
      <template #header>
        <div
          class="visual-stage-row"
          style="
            padding: 12px 16px;
            border-bottom: 1px solid var(--tr-border-color-default);
            justify-content: space-between;
          "
        >
          <TrLayoutAsideToggle side="left" />
          <span style="font-weight: 600">TinyRobot Layout</span>
          <TrLayoutAsideToggle side="right" />
        </div>
      </template>
      <template #main>
        <div style="padding: 20px">
          <h3 style="margin: 0 0 8px">主对话工作区</h3>
          <p style="margin: 0; color: var(--tr-text-secondary)">验证桌面双栏展开、折叠与窄屏视口布局表现。</p>
        </div>
      </template>
      <template #footer>
        <div
          style="
            padding: 12px 16px;
            border-top: 1px solid var(--tr-border-color-default);
            color: var(--tr-text-secondary);
            font-size: 13px;
          "
        >
          Layout Footer
        </div>
      </template>
      <template #right-aside>
        <div style="padding: 16px; height: 100%; background: var(--tr-container-bg-default-2)">
          <div style="font-weight: 600; margin-bottom: 12px">扩展面板</div>
          <div style="font-size: 13px; color: var(--tr-text-secondary)">已连接 2 个 MCP 工具</div>
        </div>
      </template>
    </TrLayout>
  </section>

  <section v-else-if="component === 'drag-overlay'" class="visual-stage-box">
    <div ref="dragZoneRef" class="visual-stage-relative visual-stage-placeholder-box">
      <span>拖拽文件到此区域上传</span>
      <TrDragOverlay
        :is-dragging="true"
        :drag-target="dragTarget"
        :fullscreen="false"
        overlay-title="释放文件以上传"
        :overlay-description="['支持 PDF、Markdown、PNG（单文件 ≤ 10MB）']"
      />
    </div>
  </section>
</template>
