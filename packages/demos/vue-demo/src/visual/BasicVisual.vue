<script setup lang="ts">
import { h } from 'vue'
import { TrAnchor, TrFeedback, TrIconButton, TrPrompts, TrThemeProvider, TrWelcome } from '@opentiny/tiny-robot'
import { IconDeepseek, IconSparkles } from '@opentiny/tiny-robot-svgs'
import { anchorVisualItems } from '../../../anchor-visual'
import { MOCK_PROMPTS } from './mockData'

defineProps<{
  component: string
  scenario: string
  colorMode: 'light' | 'dark'
}>()

const welcomeIcon = h(IconSparkles, { style: { width: '40px', height: '40px', color: 'var(--tr-color-primary)' } })
</script>

<template>
  <section v-if="component === 'infrastructure'" class="visual-stage-box">
    <h2 style="margin: 0 0 12px; font-size: 15px">Shared Styles &amp; Multi-Target SVG Icons</h2>
    <div class="visual-stage-row">
      <IconDeepseek class="demo-icon" data-testid="svg-icon" style="width: 24px; height: 24px" />
      <span style="color: var(--tr-text-primary); font-size: 14px">TinyRobot Primary Text</span>
      <span style="color: var(--tr-text-secondary); font-size: 14px">Secondary Text</span>
    </div>
  </section>

  <section v-else-if="component === 'welcome'" class="visual-stage-box">
    <TrWelcome
      v-if="scenario === 'default'"
      title="你好，我是 TinyRobot AI 助手"
      description="我可以帮你完成组件开发、代码评审、单测补齐与跨框架架构迁移。"
      :icon="welcomeIcon"
    />
    <TrWelcome
      v-else
      title="欢迎使用多技术栈组件工作台"
      description="同一套视觉与行为契约，同时保障 Vue 3、React 18 与 Angular 20 一致体验。"
      align="center"
      :icon="welcomeIcon"
    >
      <template #footer>
        <div class="visual-stage-row" style="justify-content: center; margin-top: 8px">
          <span class="demo-badge">Vue 3</span>
          <span class="demo-badge">React 18</span>
          <span class="demo-badge">Angular 20</span>
        </div>
      </template>
    </TrWelcome>
  </section>

  <section v-else-if="component === 'prompts'" class="visual-stage-box">
    <TrPrompts v-if="scenario === 'default'" :items="MOCK_PROMPTS" wrap />
    <TrPrompts v-else :items="MOCK_PROMPTS" vertical />
  </section>

  <section v-else-if="component === 'icon-button'" class="visual-stage-box">
    <div class="visual-stage-row">
      <TrIconButton :icon="IconSparkles" size="28" svg-size="16" aria-label="默认图标按钮" />
      <TrIconButton :icon="IconSparkles" size="36" svg-size="20" rounded aria-label="圆形图标按钮" />
      <TrIconButton :icon="IconDeepseek" size="40" svg-size="22" aria-label="大尺寸图标按钮" />
      <TrIconButton :icon="IconDeepseek" size="36" svg-size="18" rounded disabled aria-label="禁用图标按钮" />
    </div>
  </section>

  <section v-else-if="component === 'feedback'" class="visual-stage-box">
    <TrFeedback
      v-if="scenario === 'default'"
      :operations="[
        { name: 'continue', label: '继续生成' },
        { name: 'simplify', label: '精简回答' },
      ]"
      :actions="[
        { name: 'copy', label: '复制', icon: 'copy' },
        { name: 'refresh', label: '重新生成', icon: 'refresh' },
        { name: 'like', label: '赞同', icon: 'like' },
        { name: 'dislike', label: '不满意', icon: 'dislike' },
      ]"
      :sources="[
        { label: 'TinyRobot 测试规范', link: '#testing-standard' },
        { label: '多框架样式契约', link: '#styles-contract' },
      ]"
    />
    <TrFeedback
      v-else
      :operations="[
        { name: 'continue', label: '继续生成' },
        { name: 'simplify', label: '精简回答' },
        { name: 'translate', label: '翻译为英文' },
        { name: 'unit-test', label: '补充单元测试' },
      ]"
      :operations-limit="2"
      :actions="[
        { name: 'copy', label: '复制', icon: 'copy' },
        { name: 'refresh', label: '重新生成', icon: 'refresh' },
        { name: 'like', label: '赞同', icon: 'like' },
        { name: 'dislike', label: '不满意', icon: 'dislike' },
      ]"
      :sources="[
        { label: '视觉基线规范 v1', link: '#s1' },
        { label: 'Playwright 快照文档', link: '#s2' },
        { label: 'WCAG 2.1 对比度指南', link: '#s3' },
      ]"
      :sources-lines-limit="2"
    />
  </section>

  <section
    v-else-if="component === 'anchor'"
    class="visual-stage-box"
    style="min-height: 280px; display: flex; justify-content: flex-end"
    :style="{ position: scenario === 'positioned' ? 'relative' : undefined }"
  >
    <TrAnchor
      :items="anchorVisualItems(scenario)"
      active-id="section-2"
      :expanded="true"
      expand-trigger="manual"
      :placement="scenario === 'tooltip-left' ? 'left' : 'right'"
    />
  </section>

  <section v-else-if="component === 'theme-provider'" class="visual-stage-stack">
    <div id="visual-scoped-theme-light" class="visual-stage-box">
      <TrThemeProvider color-mode="light" target-element="#visual-scoped-theme-light">
        <div
          style="
            padding: 12px;
            background: var(--tr-container-bg-default);
            color: var(--tr-text-primary);
            border-radius: 8px;
          "
        >
          <strong>Scoped Light Provider</strong>
          <p style="margin: 4px 0 0; color: var(--tr-text-secondary)">局部亮色主题容器（独立于页面全局主题）</p>
        </div>
      </TrThemeProvider>
    </div>
    <div id="visual-scoped-theme-dark" class="visual-stage-box">
      <TrThemeProvider color-mode="dark" target-element="#visual-scoped-theme-dark">
        <div
          style="
            padding: 12px;
            background: var(--tr-container-bg-default);
            color: var(--tr-text-primary);
            border-radius: 8px;
          "
        >
          <strong>Scoped Dark Provider</strong>
          <p style="margin: 4px 0 0; color: var(--tr-text-secondary)">局部暗色主题容器（独立于页面全局主题）</p>
        </div>
      </TrThemeProvider>
    </div>
  </section>
</template>
