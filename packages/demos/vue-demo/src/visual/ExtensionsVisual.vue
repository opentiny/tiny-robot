<script setup lang="ts">
import { ref } from 'vue'
import {
  TrExtensionManager,
  TrMcpAddForm,
  TrMcpExtensionDetail,
  TrMcpExtensionForm,
  TrMcpServerPicker,
  TrModelSelector,
  TrSkillExtensionDetail,
  TrSkillImportForm,
} from '@opentiny/tiny-robot'
import {
  MOCK_EXTENSION_MANAGER_TABS,
  MOCK_MCP_ADD_FORM,
  MOCK_MCP_EXTENSION_FORM,
  MOCK_MCP_EXTENSION_TOOLS,
  MOCK_MCP_MARKET,
  MOCK_MCP_PLUGINS,
  MOCK_MODELS,
  MOCK_SKILL_DEFINITION,
} from './mockData'

defineProps<{
  component: string
  scenario: string
}>()

const selectedModel = ref<string | null>('deepseek-r1')
const mcpExtFormValue = ref({ ...MOCK_MCP_EXTENSION_FORM })
const mcpCodeSnippet = JSON.stringify(
  {
    mcpServers: {
      'tiny-robot-visual': {
        type: 'streamableHttp',
        url: 'https://mcp.example.invalid/visual-runner',
      },
    },
  },
  null,
  2,
)
</script>

<template>
  <section
    v-if="component === 'model-selector'"
    class="visual-stage-box"
    :style="scenario === 'open-panel' ? 'min-height: 440px' : ''"
  >
    <TrModelSelector
      v-if="scenario === 'trigger'"
      v-model="selectedModel"
      :models="MOCK_MODELS"
      :open="false"
      variant="outline"
    />
    <div v-else>
      <TrModelSelector
        v-model="selectedModel"
        :models="MOCK_MODELS"
        :open="true"
        searchable
        append-to="#visual-model-selector-host"
      />
      <div id="visual-model-selector-host" style="position: relative; margin-top: 8px" />
    </div>
  </section>

  <section v-else-if="component === 'mcp-server-picker'" class="visual-stage-box" style="min-height: 540px">
    <TrMcpServerPicker
      v-if="scenario === 'installed'"
      :visible="true"
      default-active-tab="installed"
      :installed-plugins="MOCK_MCP_PLUGINS"
      :market-plugins="MOCK_MCP_MARKET"
    />
    <TrMcpServerPicker
      v-else
      :visible="true"
      default-active-tab="market"
      :installed-plugins="[]"
      :market-plugins="[]"
    />
  </section>

  <section v-else-if="component === 'mcp-add-form'" class="visual-stage-box">
    <TrMcpAddForm
      v-if="scenario === 'form-mode'"
      add-type="form"
      :form-data="MOCK_MCP_ADD_FORM"
      :code-data="mcpCodeSnippet"
    />
    <TrMcpAddForm v-else add-type="code" :form-data="MOCK_MCP_ADD_FORM" :code-data="mcpCodeSnippet" />
  </section>

  <section v-else-if="component === 'extension-manager'" class="visual-stage-box">
    <TrExtensionManager
      v-if="scenario === 'grid'"
      title="扩展中心"
      :tabs="MOCK_EXTENSION_MANAGER_TABS"
      default-active-tab="mcp"
    />
    <TrExtensionManager v-else title="扩展中心" :tabs="MOCK_EXTENSION_MANAGER_TABS" default-active-tab="skills" />
  </section>

  <section v-else-if="component === 'mcp-extension-form'" class="visual-stage-box">
    <TrMcpExtensionForm v-model="mcpExtFormValue" default-mode="form" />
  </section>

  <section v-else-if="component === 'mcp-extension-detail'" class="visual-stage-box">
    <TrMcpExtensionDetail
      id="mcp-docs-01"
      name="OpenTiny Docs MCP"
      description="提供 TinyRobot 组件契约查询、Token 校验与发布前检查能力。"
      updated-at="2026-01-01 12:00"
      :tools="MOCK_MCP_EXTENSION_TOOLS"
    />
  </section>

  <section v-else-if="component === 'skill-import-form'" class="visual-stage-box">
    <TrSkillImportForm source="github" />
  </section>

  <section v-else-if="component === 'skill-extension-detail'" class="visual-stage-box">
    <TrSkillExtensionDetail :definition="MOCK_SKILL_DEFINITION" updated-at="2026-01-01 12:00" mode="view" />
  </section>
</template>
