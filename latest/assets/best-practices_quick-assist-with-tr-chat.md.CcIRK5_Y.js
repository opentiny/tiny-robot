const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/chunks/QuickAssistTrChatDemo.BSZUVhdA.js","assets/chunks/framework.BjOWTbVk.js","assets/chunks/index.DfDE9UXD.js","assets/chunks/theme.C-0kPjA8.js","assets/chunks/index.D0sr-fDt.js","assets/chunks/index.BA0d3gVq.js"])))=>i.map(i=>d[i]);
import{aD as o,bQ as C,aZ as p,aL as c,v as d,H as E,bL as h,bB as B,J as t,bk as e,bJ as r,G as A,b7 as k,aU as m}from"./chunks/framework.BjOWTbVk.js";import{L as u,N as g}from"./chunks/index.CSYTpQ5f.js";const D=`<template>
  <div class="qa-trchat-demo">
    <header class="qa-trchat-demo__bar">
      <div class="qa-trchat-demo__title">
        <strong>云运维工作台 · QuickAssist × tr-chat</strong>
        <span class="qa-trchat-demo__badge">本地流式模拟</span>
      </div>
      <div class="qa-trchat-demo__actions">
        <button type="button" class="qa-trchat-demo__btn" @click="panelOpen = !panelOpen">
          {{ panelOpen ? '收起 AI 助手' : '展开 AI 助手' }}
        </button>
      </div>
    </header>

    <div class="qa-trchat-demo__body" :class="{ 'is-panel-open': panelOpen }">
      <section class="qa-trchat-demo__workspace" aria-label="业务工作台示例">
        <div class="qa-trchat-demo__metrics">
          <article v-for="metric in DEMO_METRICS" :key="metric.id" class="qa-trchat-demo__metric">
            <div class="qa-trchat-demo__metric-head">
              <span class="qa-trchat-demo__tag" :data-level="metric.level">{{ metric.status }}</span>
              <button type="button" class="qa-trchat-demo__ask" @click="onAskMetric($event, metric)">问 AI</button>
            </div>
            <h4>{{ metric.title }}</h4>
            <p class="qa-trchat-demo__metric-value">{{ metric.value }}</p>
            <p class="qa-trchat-demo__metric-desc">{{ metric.summary }}</p>
          </article>
        </div>

        <div class="qa-trchat-demo__docs" data-qa-docs-scope>
          <h4>运维规范正文（正向划词触发 QuickAssist）</h4>
          <p>
            计费模式决定了云服务器资源的付费方式：包年包月适合稳定运行的核心业务，按需计费适合弹性波动负载；竞价计费利用闲置算力降低成本，但实例可能因资源供需变化被回收。
          </p>
          <p>
            网络安全组用于控制入站与出站访问规则。生产环境应遵循最小权限原则，避免对公网直接开放数据库或运维管理端口。
          </p>
          <p class="qa-trchat-demo__guard" data-sensitive="true">
            敏感凭据区（不触发划词）：tenantId={{ DEMO_TENANT_ID }}，accessKey=sk-demo-9f3a8c
          </p>
          <p class="qa-trchat-demo__guard" data-ai-selection="false">
            受控只读区（通过 data-ai-selection="false" 排除划词）。
          </p>
        </div>

        <details v-if="latestContext" class="qa-trchat-demo__inspector">
          <summary>查看最近一次交给 tr-chat 的脱敏上下文与 Prompt</summary>
          <pre>{{
            JSON.stringify(
              { query: latestContext.query, prompt: latestContext.prompt, context: latestContext.context },
              null,
              2,
            )
          }}</pre>
        </details>
      </section>

      <aside v-show="panelOpen" class="qa-trchat-demo__chat-panel" aria-label="tr-chat 对话面板">
        <div ref="chatMountRef" class="qa-trchat-demo__chat-mount"></div>
      </aside>

      <div v-if="!panelOpen" class="qa-trchat-demo__placeholder">
        <p class="qa-trchat-demo__placeholder-title">tr-chat 对话面板已收起</p>
        <p class="qa-trchat-demo__placeholder-desc">
          在左侧正文划词提交，或点击指标卡片的「问 AI」，面板将自动展开并流式回复。
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import type { ChatRuntimeHandle } from '@opentiny/tiny-robot-chat'
import type { TrChatHTMLElement } from '@opentiny/tiny-robot-chat/experimental'
import '@opentiny/tiny-robot/vanilla/style.css'
import '@opentiny/tiny-robot-chat/experimental/web-component.css'
import {
  DEMO_METRICS,
  DEMO_TENANT_ID,
  createQuickAssistTrChatBridge,
  type AssistContextSummary,
  type MetricItem,
} from './bridge'
import { createDemoChatRuntime } from './mock-runtime'

const chatMountRef = ref<HTMLElement | null>(null)
const panelOpen = ref(true)
const latestContext = ref<AssistContextSummary | null>(null)

let chatElement: TrChatHTMLElement | null = null
let ownedRuntime: ChatRuntimeHandle | undefined
let bridge: Awaited<ReturnType<typeof createQuickAssistTrChatBridge>> | undefined

function renderContextBar(summary: AssistContextSummary | null) {
  if (!chatElement) return
  chatElement.renderers = summary
    ? {
        'composer-before': (_scope, { signal }) => {
          const bar = document.createElement('div')
          bar.className = 'qa-trchat-demo__ctx-bar'
          const label = document.createElement('span')
          label.className = 'qa-trchat-demo__ctx-text'
          label.textContent = \`引用：\${summary.selectedText}（租户：\${summary.sanitizedTenant}）\`
          const clearBtn = document.createElement('button')
          clearBtn.type = 'button'
          clearBtn.className = 'qa-trchat-demo__ctx-clear'
          clearBtn.textContent = '清除'
          clearBtn.addEventListener('click', () => renderContextBar(null), { signal })
          bar.append(label, clearBtn)
          return bar
        },
      }
    : {}
}

function onAskMetric(event: MouseEvent, metric: MetricItem) {
  const target = event.currentTarget
  if (target instanceof Element) {
    bridge?.activateMetric(target, metric)
  }
}

onMounted(async () => {
  const { defineTrChatElements } = await import('@opentiny/tiny-robot-chat/experimental')
  defineTrChatElements()

  ownedRuntime = createDemoChatRuntime()
  const el = document.createElement('tr-chat') as TrChatHTMLElement
  el.runtime = ownedRuntime.runtime
  el.ui = {
    history: false,
    model: false,
    mcp: false,
    prompts: false,
    welcome: {
      title: 'TinyRobot 运维助手',
      description: '在左侧划词或点击指标卡的「问 AI」，我会结合脱敏上下文为你流式解答。',
    },
    layout: {
      leftAside: false,
      rightAside: false,
      surface: { mode: 'normal' },
      panelPadding: 0,
      panelGap: 0,
    },
    sender: {
      mode: 'multiple',
      placeholder: '也可以在这里继续多轮追问…',
    },
  }
  chatElement = el
  chatMountRef.value?.replaceChildren(el)

  bridge = await createQuickAssistTrChatBridge({
    scopeSelector: '[data-qa-docs-scope]',
    openPanel: async () => {
      panelOpen.value = true
      await nextTick()
    },
    getChatElement: () => chatElement,
    getRuntime: () => ownedRuntime?.runtime,
    onContextChange: (summary) => {
      latestContext.value = summary
      renderContextBar(summary)
    },
  })
})

onBeforeUnmount(() => {
  bridge?.destroy()
  chatElement?.remove()
  chatElement = null
  if (ownedRuntime) {
    void ownedRuntime.dispose().catch(console.error)
    ownedRuntime = undefined
  }
})
<\/script>

<style scoped>
.qa-trchat-demo {
  border: 1px solid var(--vp-c-divider, #dfe3e8);
  border-radius: 12px;
  overflow: hidden;
  background: var(--vp-c-bg, #fff);
  color: var(--vp-c-text-1, #213547);
}
.qa-trchat-demo__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--vp-c-divider, #dfe3e8);
  background: var(--vp-c-bg-soft, #f7f8fa);
}
.qa-trchat-demo__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}
.qa-trchat-demo__badge {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--vp-c-brand-soft, #e8f2ff);
  color: var(--vp-c-brand-1, #1768ac);
  font-size: 11px;
}
.qa-trchat-demo__btn {
  padding: 4px 10px;
  border: 1px solid var(--vp-c-divider, #cbd3dd);
  border-radius: 6px;
  background: var(--vp-c-bg, #fff);
  color: inherit;
  font-size: 12px;
  cursor: pointer;
}
.qa-trchat-demo__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 380px);
  height: 540px;
}
.qa-trchat-demo__workspace {
  min-width: 0;
  overflow: auto;
  padding: 16px;
  border-right: 1px solid var(--vp-c-divider, #dfe3e8);
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.qa-trchat-demo__metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.qa-trchat-demo__metric {
  padding: 12px;
  border: 1px solid var(--vp-c-divider, #dfe3e8);
  border-radius: 10px;
  background: var(--vp-c-bg-soft, #fafbfc);
}
.qa-trchat-demo__metric-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.qa-trchat-demo__tag {
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
}
.qa-trchat-demo__tag[data-level='alert'] {
  background: #ffece8;
  color: #cb2634;
}
.qa-trchat-demo__tag[data-level='warning'] {
  background: #fff7e8;
  color: #d25f00;
}
.qa-trchat-demo__ask {
  padding: 2px 8px;
  border: 1px solid var(--vp-c-brand-1, #3b64d9);
  border-radius: 999px;
  background: transparent;
  color: var(--vp-c-brand-1, #3b64d9);
  font-size: 12px;
  cursor: pointer;
}
.qa-trchat-demo__metric h4 {
  margin: 6px 0 2px;
  font-size: 13px;
}
.qa-trchat-demo__metric-value {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
}
.qa-trchat-demo__metric-desc {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--vp-c-text-2, #697586);
  line-height: 1.5;
}
.qa-trchat-demo__docs h4 {
  margin: 0 0 8px;
  font-size: 14px;
}
.qa-trchat-demo__docs p {
  margin: 0 0 10px;
  font-size: 13px;
  line-height: 1.7;
}
.qa-trchat-demo__guard {
  padding: 7px 10px;
  border-radius: 6px;
  background: var(--vp-c-warning-soft, #fff4e5);
  color: var(--vp-c-warning-1, #744c12);
  font-size: 12px;
}
.qa-trchat-demo__inspector {
  font-size: 12px;
  border: 1px solid var(--vp-c-divider, #dfe3e8);
  border-radius: 8px;
  padding: 8px 10px;
}
.qa-trchat-demo__inspector pre {
  margin: 8px 0 0;
  max-height: 140px;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: 11px;
}
.qa-trchat-demo__chat-panel {
  min-width: 0;
  min-height: 0;
  height: 100%;
  overflow: hidden;
}
.qa-trchat-demo__chat-mount,
.qa-trchat-demo__chat-mount :deep(tr-chat) {
  display: block;
  width: 100%;
  height: 100%;
  --tr-layout-height: 100%;
}
.qa-trchat-demo__placeholder {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  padding: 24px;
  text-align: center;
  background: var(--vp-c-bg-soft, #fafbfc);
}
.qa-trchat-demo__placeholder-title {
  margin: 0 0 6px;
  font-weight: 600;
  font-size: 14px;
}
.qa-trchat-demo__placeholder-desc {
  margin: 0;
  max-width: 24ch;
  font-size: 12px;
  color: var(--vp-c-text-2, #697586);
}
:deep(.qa-trchat-demo__ctx-bar) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  border-bottom: 1px solid var(--vp-c-divider, #e3e8f1);
  background: var(--vp-c-brand-soft, #f2f5ff);
  font-size: 12px;
}
:deep(.qa-trchat-demo__ctx-text) {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
:deep(.qa-trchat-demo__ctx-clear) {
  flex: none;
  padding: 2px 6px;
  border: 1px solid var(--vp-c-divider, #cbd3dd);
  border-radius: 4px;
  background: var(--vp-c-bg, #fff);
  font-size: 11px;
  cursor: pointer;
}
@media (max-width: 820px) {
  .qa-trchat-demo__body {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(0, 1fr) minmax(320px, 1fr);
    height: 780px;
  }
  .qa-trchat-demo__workspace {
    border-right: 0;
    border-bottom: 1px solid var(--vp-c-divider, #dfe3e8);
  }
  .qa-trchat-demo__metrics {
    grid-template-columns: 1fr;
  }
}
</style>
`,f=JSON.parse('{"title":"QuickAssist 与 TrChat 联合实践","description":"","frontmatter":{"outline":[1,3]},"headers":[],"relativePath":"best-practices/quick-assist-with-tr-chat.md","filePath":"best-practices/quick-assist-with-tr-chat.md"}'),F={name:"best-practices/quick-assist-with-tr-chat.md"},v=Object.assign(F,{setup(y){const s=m(!0),a=k();return o(async()=>{a.value=(await C(async()=>{const{default:i}=await import("./chunks/QuickAssistTrChatDemo.BSZUVhdA.js");return{default:i}},__vite__mapDeps([0,1,2,3,4,5]))).default}),(i,n)=>{const l=p("ClientOnly");return c(),d("div",null,[n[1]||(n[1]=E('<h1 id="quickassist-与-trchat-联合实践" tabindex="-1">QuickAssist 与 TrChat 联合实践 <a class="header-anchor" href="#quickassist-与-trchat-联合实践" aria-label="Permalink to &quot;QuickAssist 与 TrChat 联合实践&quot;">​</a></h1><div class="warning custom-block"><p class="custom-block-title">实验性依赖</p><p>本页的联合示例使用实验性的 <code>tr-chat</code> Web Component。接入前请阅读 <a href="/tiny-robot/latest/web-component/">TrChat 使用指南</a>中的稳定性说明。</p></div><p><code>QuickAssist</code>（<code>@opentiny/tiny-robot/vanilla</code>）负责页面级轻量 AI 触发、推荐问题、有限上下文采集与脱敏；<code>tr-chat</code> Web Component（<code>@opentiny/tiny-robot-chat/experimental</code>）负责完整的流式多轮对话、会话历史、模型切换、MCP 工具与悬浮/侧栏交互。两者均<strong>不绑定前端技术栈</strong>，可以组合接入原生 JS、React、Angular、Vue 等各类前端工作台。</p><div class="tip custom-block github-alert"><p class="custom-block-title">TIP</p><p>在线示例无需 API Key。完整的原生 JS、React、Angular 工作台可独立运行，Vue 示例嵌入在本页。</p></div><h2 id="在线体验-云运维工作台联动" tabindex="-1">在线体验：云运维工作台联动 <a class="header-anchor" href="#在线体验-云运维工作台联动" aria-label="Permalink to &quot;在线体验：云运维工作台联动&quot;">​</a></h2><p>体验以下 4 个典型动作：</p><ol><li><strong>划词即问</strong>：正向划选左侧正文（如「竞价计费」「最小权限原则」），点击「智能帮助」并选择推荐或手动输入，右侧 <code>&lt;tr-chat&gt;</code> 自动接收脱敏上下文并流式回复；</li><li><strong>指标卡片主动提问</strong>：点击监控卡片上的「问 AI」，通过 <code>activate({ open: &#39;popover&#39; })</code> 直接弹出带专属推荐的输入浮层；</li><li><strong>敏感区域拦截与脱敏</strong>：尝试划选黄色敏感凭据区不会触发入口；业务上下文中的 <code>tenant-demo-4812</code> 已通过 <code>sanitizeContext</code> 替换为 <code>[已脱敏]</code>；</li><li><strong>面板收起自动展开</strong>：点击右上角「收起 AI 助手」，再次划词或点「问 AI」提交，面板会自动展开并在输入区上方（<code>renderers[&#39;composer-before&#39;]</code>）展示引用上下文条。</li></ol>',7)),h(t(e(u),null,null,512),[[B,s.value]]),t(l,null,{default:r(()=>[t(e(g),{title:"QuickAssist × tr-chat 联合工作台（Vue 3 内嵌示例）",description:"划词、点击指标卡片主动激活、上下文脱敏并驱动 tr-chat 流式回复。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%22QuickAssistTrChatDemo.vue%22%3A%7B%22filename%22%3A%22..%2F..%2Fdemos%2Fbest-practices%2Fquick-assist-tr-chat%2FQuickAssistTrChatDemo.vue%22%2C%22code%22%3A%22%3Ctemplate%3E%5Cn%20%20%3Cdiv%20class%3D%5C%22qa-trchat-demo%5C%22%3E%5Cn%20%20%20%20%3Cheader%20class%3D%5C%22qa-trchat-demo__bar%5C%22%3E%5Cn%20%20%20%20%20%20%3Cdiv%20class%3D%5C%22qa-trchat-demo__title%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%3Cstrong%3E%E4%BA%91%E8%BF%90%E7%BB%B4%E5%B7%A5%E4%BD%9C%E5%8F%B0%20%C2%B7%20QuickAssist%20%C3%97%20tr-chat%3C%2Fstrong%3E%5Cn%20%20%20%20%20%20%20%20%3Cspan%20class%3D%5C%22qa-trchat-demo__badge%5C%22%3E%E6%9C%AC%E5%9C%B0%E6%B5%81%E5%BC%8F%E6%A8%A1%E6%8B%9F%3C%2Fspan%3E%5Cn%20%20%20%20%20%20%3C%2Fdiv%3E%5Cn%20%20%20%20%20%20%3Cdiv%20class%3D%5C%22qa-trchat-demo__actions%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%3Cbutton%20type%3D%5C%22button%5C%22%20class%3D%5C%22qa-trchat-demo__btn%5C%22%20%40click%3D%5C%22panelOpen%20%3D%20!panelOpen%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%20%20%7B%7B%20panelOpen%20%3F%20'%E6%94%B6%E8%B5%B7%20AI%20%E5%8A%A9%E6%89%8B'%20%3A%20'%E5%B1%95%E5%BC%80%20AI%20%E5%8A%A9%E6%89%8B'%20%7D%7D%5Cn%20%20%20%20%20%20%20%20%3C%2Fbutton%3E%5Cn%20%20%20%20%20%20%3C%2Fdiv%3E%5Cn%20%20%20%20%3C%2Fheader%3E%5Cn%5Cn%20%20%20%20%3Cdiv%20class%3D%5C%22qa-trchat-demo__body%5C%22%20%3Aclass%3D%5C%22%7B%20'is-panel-open'%3A%20panelOpen%20%7D%5C%22%3E%5Cn%20%20%20%20%20%20%3Csection%20class%3D%5C%22qa-trchat-demo__workspace%5C%22%20aria-label%3D%5C%22%E4%B8%9A%E5%8A%A1%E5%B7%A5%E4%BD%9C%E5%8F%B0%E7%A4%BA%E4%BE%8B%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%3Cdiv%20class%3D%5C%22qa-trchat-demo__metrics%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3Carticle%20v-for%3D%5C%22metric%20in%20DEMO_METRICS%5C%22%20%3Akey%3D%5C%22metric.id%5C%22%20class%3D%5C%22qa-trchat-demo__metric%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%3Cdiv%20class%3D%5C%22qa-trchat-demo__metric-head%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%3Cspan%20class%3D%5C%22qa-trchat-demo__tag%5C%22%20%3Adata-level%3D%5C%22metric.level%5C%22%3E%7B%7B%20metric.status%20%7D%7D%3C%2Fspan%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%3Cbutton%20type%3D%5C%22button%5C%22%20class%3D%5C%22qa-trchat-demo__ask%5C%22%20%40click%3D%5C%22onAskMetric(%24event%2C%20metric)%5C%22%3E%E9%97%AE%20AI%3C%2Fbutton%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%3C%2Fdiv%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%3Ch4%3E%7B%7B%20metric.title%20%7D%7D%3C%2Fh4%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%3Cp%20class%3D%5C%22qa-trchat-demo__metric-value%5C%22%3E%7B%7B%20metric.value%20%7D%7D%3C%2Fp%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%3Cp%20class%3D%5C%22qa-trchat-demo__metric-desc%5C%22%3E%7B%7B%20metric.summary%20%7D%7D%3C%2Fp%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3C%2Farticle%3E%5Cn%20%20%20%20%20%20%20%20%3C%2Fdiv%3E%5Cn%5Cn%20%20%20%20%20%20%20%20%3Cdiv%20class%3D%5C%22qa-trchat-demo__docs%5C%22%20data-qa-docs-scope%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3Ch4%3E%E8%BF%90%E7%BB%B4%E8%A7%84%E8%8C%83%E6%AD%A3%E6%96%87%EF%BC%88%E6%AD%A3%E5%90%91%E5%88%92%E8%AF%8D%E8%A7%A6%E5%8F%91%20QuickAssist%EF%BC%89%3C%2Fh4%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3Cp%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%E8%AE%A1%E8%B4%B9%E6%A8%A1%E5%BC%8F%E5%86%B3%E5%AE%9A%E4%BA%86%E4%BA%91%E6%9C%8D%E5%8A%A1%E5%99%A8%E8%B5%84%E6%BA%90%E7%9A%84%E4%BB%98%E8%B4%B9%E6%96%B9%E5%BC%8F%EF%BC%9A%E5%8C%85%E5%B9%B4%E5%8C%85%E6%9C%88%E9%80%82%E5%90%88%E7%A8%B3%E5%AE%9A%E8%BF%90%E8%A1%8C%E7%9A%84%E6%A0%B8%E5%BF%83%E4%B8%9A%E5%8A%A1%EF%BC%8C%E6%8C%89%E9%9C%80%E8%AE%A1%E8%B4%B9%E9%80%82%E5%90%88%E5%BC%B9%E6%80%A7%E6%B3%A2%E5%8A%A8%E8%B4%9F%E8%BD%BD%EF%BC%9B%E7%AB%9E%E4%BB%B7%E8%AE%A1%E8%B4%B9%E5%88%A9%E7%94%A8%E9%97%B2%E7%BD%AE%E7%AE%97%E5%8A%9B%E9%99%8D%E4%BD%8E%E6%88%90%E6%9C%AC%EF%BC%8C%E4%BD%86%E5%AE%9E%E4%BE%8B%E5%8F%AF%E8%83%BD%E5%9B%A0%E8%B5%84%E6%BA%90%E4%BE%9B%E9%9C%80%E5%8F%98%E5%8C%96%E8%A2%AB%E5%9B%9E%E6%94%B6%E3%80%82%5Cn%20%20%20%20%20%20%20%20%20%20%3C%2Fp%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3Cp%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%E7%BD%91%E7%BB%9C%E5%AE%89%E5%85%A8%E7%BB%84%E7%94%A8%E4%BA%8E%E6%8E%A7%E5%88%B6%E5%85%A5%E7%AB%99%E4%B8%8E%E5%87%BA%E7%AB%99%E8%AE%BF%E9%97%AE%E8%A7%84%E5%88%99%E3%80%82%E7%94%9F%E4%BA%A7%E7%8E%AF%E5%A2%83%E5%BA%94%E9%81%B5%E5%BE%AA%E6%9C%80%E5%B0%8F%E6%9D%83%E9%99%90%E5%8E%9F%E5%88%99%EF%BC%8C%E9%81%BF%E5%85%8D%E5%AF%B9%E5%85%AC%E7%BD%91%E7%9B%B4%E6%8E%A5%E5%BC%80%E6%94%BE%E6%95%B0%E6%8D%AE%E5%BA%93%E6%88%96%E8%BF%90%E7%BB%B4%E7%AE%A1%E7%90%86%E7%AB%AF%E5%8F%A3%E3%80%82%5Cn%20%20%20%20%20%20%20%20%20%20%3C%2Fp%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3Cp%20class%3D%5C%22qa-trchat-demo__guard%5C%22%20data-sensitive%3D%5C%22true%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%E6%95%8F%E6%84%9F%E5%87%AD%E6%8D%AE%E5%8C%BA%EF%BC%88%E4%B8%8D%E8%A7%A6%E5%8F%91%E5%88%92%E8%AF%8D%EF%BC%89%EF%BC%9AtenantId%3D%7B%7B%20DEMO_TENANT_ID%20%7D%7D%EF%BC%8CaccessKey%3Dsk-demo-9f3a8c%5Cn%20%20%20%20%20%20%20%20%20%20%3C%2Fp%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3Cp%20class%3D%5C%22qa-trchat-demo__guard%5C%22%20data-ai-selection%3D%5C%22false%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%E5%8F%97%E6%8E%A7%E5%8F%AA%E8%AF%BB%E5%8C%BA%EF%BC%88%E9%80%9A%E8%BF%87%20data-ai-selection%3D%5C%22false%5C%22%20%E6%8E%92%E9%99%A4%E5%88%92%E8%AF%8D%EF%BC%89%E3%80%82%5Cn%20%20%20%20%20%20%20%20%20%20%3C%2Fp%3E%5Cn%20%20%20%20%20%20%20%20%3C%2Fdiv%3E%5Cn%5Cn%20%20%20%20%20%20%20%20%3Cdetails%20v-if%3D%5C%22latestContext%5C%22%20class%3D%5C%22qa-trchat-demo__inspector%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3Csummary%3E%E6%9F%A5%E7%9C%8B%E6%9C%80%E8%BF%91%E4%B8%80%E6%AC%A1%E4%BA%A4%E7%BB%99%20tr-chat%20%E7%9A%84%E8%84%B1%E6%95%8F%E4%B8%8A%E4%B8%8B%E6%96%87%E4%B8%8E%20Prompt%3C%2Fsummary%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3Cpre%3E%7B%7B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20JSON.stringify(%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%7B%20query%3A%20latestContext.query%2C%20prompt%3A%20latestContext.prompt%2C%20context%3A%20latestContext.context%20%7D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20null%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%202%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20)%5Cn%20%20%20%20%20%20%20%20%20%20%7D%7D%3C%2Fpre%3E%5Cn%20%20%20%20%20%20%20%20%3C%2Fdetails%3E%5Cn%20%20%20%20%20%20%3C%2Fsection%3E%5Cn%5Cn%20%20%20%20%20%20%3Caside%20v-show%3D%5C%22panelOpen%5C%22%20class%3D%5C%22qa-trchat-demo__chat-panel%5C%22%20aria-label%3D%5C%22tr-chat%20%E5%AF%B9%E8%AF%9D%E9%9D%A2%E6%9D%BF%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%3Cdiv%20ref%3D%5C%22chatMountRef%5C%22%20class%3D%5C%22qa-trchat-demo__chat-mount%5C%22%3E%3C%2Fdiv%3E%5Cn%20%20%20%20%20%20%3C%2Faside%3E%5Cn%5Cn%20%20%20%20%20%20%3Cdiv%20v-if%3D%5C%22!panelOpen%5C%22%20class%3D%5C%22qa-trchat-demo__placeholder%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%3Cp%20class%3D%5C%22qa-trchat-demo__placeholder-title%5C%22%3Etr-chat%20%E5%AF%B9%E8%AF%9D%E9%9D%A2%E6%9D%BF%E5%B7%B2%E6%94%B6%E8%B5%B7%3C%2Fp%3E%5Cn%20%20%20%20%20%20%20%20%3Cp%20class%3D%5C%22qa-trchat-demo__placeholder-desc%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%20%20%E5%9C%A8%E5%B7%A6%E4%BE%A7%E6%AD%A3%E6%96%87%E5%88%92%E8%AF%8D%E6%8F%90%E4%BA%A4%EF%BC%8C%E6%88%96%E7%82%B9%E5%87%BB%E6%8C%87%E6%A0%87%E5%8D%A1%E7%89%87%E7%9A%84%E3%80%8C%E9%97%AE%20AI%E3%80%8D%EF%BC%8C%E9%9D%A2%E6%9D%BF%E5%B0%86%E8%87%AA%E5%8A%A8%E5%B1%95%E5%BC%80%E5%B9%B6%E6%B5%81%E5%BC%8F%E5%9B%9E%E5%A4%8D%E3%80%82%5Cn%20%20%20%20%20%20%20%20%3C%2Fp%3E%5Cn%20%20%20%20%20%20%3C%2Fdiv%3E%5Cn%20%20%20%20%3C%2Fdiv%3E%5Cn%20%20%3C%2Fdiv%3E%5Cn%3C%2Ftemplate%3E%5Cn%5Cn%3Cscript%20setup%20lang%3D%5C%22ts%5C%22%3E%5Cnimport%20%7B%20nextTick%2C%20onBeforeUnmount%2C%20onMounted%2C%20ref%20%7D%20from%20'vue'%5Cnimport%20type%20%7B%20ChatRuntimeHandle%20%7D%20from%20'%40opentiny%2Ftiny-robot-chat'%5Cnimport%20type%20%7B%20TrChatHTMLElement%20%7D%20from%20'%40opentiny%2Ftiny-robot-chat%2Fexperimental'%5Cnimport%20'%40opentiny%2Ftiny-robot%2Fvanilla%2Fstyle.css'%5Cnimport%20'%40opentiny%2Ftiny-robot-chat%2Fexperimental%2Fweb-component.css'%5Cnimport%20%7B%5Cn%20%20DEMO_METRICS%2C%5Cn%20%20DEMO_TENANT_ID%2C%5Cn%20%20createQuickAssistTrChatBridge%2C%5Cn%20%20type%20AssistContextSummary%2C%5Cn%20%20type%20MetricItem%2C%5Cn%7D%20from%20'.%2Fbridge'%5Cnimport%20%7B%20createDemoChatRuntime%20%7D%20from%20'.%2Fmock-runtime'%5Cn%5Cnconst%20chatMountRef%20%3D%20ref%3CHTMLElement%20%7C%20null%3E(null)%5Cnconst%20panelOpen%20%3D%20ref(true)%5Cnconst%20latestContext%20%3D%20ref%3CAssistContextSummary%20%7C%20null%3E(null)%5Cn%5Cnlet%20chatElement%3A%20TrChatHTMLElement%20%7C%20null%20%3D%20null%5Cnlet%20ownedRuntime%3A%20ChatRuntimeHandle%20%7C%20undefined%5Cnlet%20bridge%3A%20Awaited%3CReturnType%3Ctypeof%20createQuickAssistTrChatBridge%3E%3E%20%7C%20undefined%5Cn%5Cnfunction%20renderContextBar(summary%3A%20AssistContextSummary%20%7C%20null)%20%7B%5Cn%20%20if%20(!chatElement)%20return%5Cn%20%20chatElement.renderers%20%3D%20summary%5Cn%20%20%20%20%3F%20%7B%5Cn%20%20%20%20%20%20%20%20'composer-before'%3A%20(_scope%2C%20%7B%20signal%20%7D)%20%3D%3E%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20const%20bar%20%3D%20document.createElement('div')%5Cn%20%20%20%20%20%20%20%20%20%20bar.className%20%3D%20'qa-trchat-demo__ctx-bar'%5Cn%20%20%20%20%20%20%20%20%20%20const%20label%20%3D%20document.createElement('span')%5Cn%20%20%20%20%20%20%20%20%20%20label.className%20%3D%20'qa-trchat-demo__ctx-text'%5Cn%20%20%20%20%20%20%20%20%20%20label.textContent%20%3D%20%60%E5%BC%95%E7%94%A8%EF%BC%9A%24%7Bsummary.selectedText%7D%EF%BC%88%E7%A7%9F%E6%88%B7%EF%BC%9A%24%7Bsummary.sanitizedTenant%7D%EF%BC%89%60%5Cn%20%20%20%20%20%20%20%20%20%20const%20clearBtn%20%3D%20document.createElement('button')%5Cn%20%20%20%20%20%20%20%20%20%20clearBtn.type%20%3D%20'button'%5Cn%20%20%20%20%20%20%20%20%20%20clearBtn.className%20%3D%20'qa-trchat-demo__ctx-clear'%5Cn%20%20%20%20%20%20%20%20%20%20clearBtn.textContent%20%3D%20'%E6%B8%85%E9%99%A4'%5Cn%20%20%20%20%20%20%20%20%20%20clearBtn.addEventListener('click'%2C%20()%20%3D%3E%20renderContextBar(null)%2C%20%7B%20signal%20%7D)%5Cn%20%20%20%20%20%20%20%20%20%20bar.append(label%2C%20clearBtn)%5Cn%20%20%20%20%20%20%20%20%20%20return%20bar%5Cn%20%20%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%7D%5Cn%20%20%20%20%3A%20%7B%7D%5Cn%7D%5Cn%5Cnfunction%20onAskMetric(event%3A%20MouseEvent%2C%20metric%3A%20MetricItem)%20%7B%5Cn%20%20const%20target%20%3D%20event.currentTarget%5Cn%20%20if%20(target%20instanceof%20Element)%20%7B%5Cn%20%20%20%20bridge%3F.activateMetric(target%2C%20metric)%5Cn%20%20%7D%5Cn%7D%5Cn%5CnonMounted(async%20()%20%3D%3E%20%7B%5Cn%20%20const%20%7B%20defineTrChatElements%20%7D%20%3D%20await%20import('%40opentiny%2Ftiny-robot-chat%2Fexperimental')%5Cn%20%20defineTrChatElements()%5Cn%5Cn%20%20ownedRuntime%20%3D%20createDemoChatRuntime()%5Cn%20%20const%20el%20%3D%20document.createElement('tr-chat')%20as%20TrChatHTMLElement%5Cn%20%20el.runtime%20%3D%20ownedRuntime.runtime%5Cn%20%20el.ui%20%3D%20%7B%5Cn%20%20%20%20history%3A%20false%2C%5Cn%20%20%20%20model%3A%20false%2C%5Cn%20%20%20%20mcp%3A%20false%2C%5Cn%20%20%20%20prompts%3A%20false%2C%5Cn%20%20%20%20welcome%3A%20%7B%5Cn%20%20%20%20%20%20title%3A%20'TinyRobot%20%E8%BF%90%E7%BB%B4%E5%8A%A9%E6%89%8B'%2C%5Cn%20%20%20%20%20%20description%3A%20'%E5%9C%A8%E5%B7%A6%E4%BE%A7%E5%88%92%E8%AF%8D%E6%88%96%E7%82%B9%E5%87%BB%E6%8C%87%E6%A0%87%E5%8D%A1%E7%9A%84%E3%80%8C%E9%97%AE%20AI%E3%80%8D%EF%BC%8C%E6%88%91%E4%BC%9A%E7%BB%93%E5%90%88%E8%84%B1%E6%95%8F%E4%B8%8A%E4%B8%8B%E6%96%87%E4%B8%BA%E4%BD%A0%E6%B5%81%E5%BC%8F%E8%A7%A3%E7%AD%94%E3%80%82'%2C%5Cn%20%20%20%20%7D%2C%5Cn%20%20%20%20layout%3A%20%7B%5Cn%20%20%20%20%20%20leftAside%3A%20false%2C%5Cn%20%20%20%20%20%20rightAside%3A%20false%2C%5Cn%20%20%20%20%20%20surface%3A%20%7B%20mode%3A%20'normal'%20%7D%2C%5Cn%20%20%20%20%20%20panelPadding%3A%200%2C%5Cn%20%20%20%20%20%20panelGap%3A%200%2C%5Cn%20%20%20%20%7D%2C%5Cn%20%20%20%20sender%3A%20%7B%5Cn%20%20%20%20%20%20mode%3A%20'multiple'%2C%5Cn%20%20%20%20%20%20placeholder%3A%20'%E4%B9%9F%E5%8F%AF%E4%BB%A5%E5%9C%A8%E8%BF%99%E9%87%8C%E7%BB%A7%E7%BB%AD%E5%A4%9A%E8%BD%AE%E8%BF%BD%E9%97%AE%E2%80%A6'%2C%5Cn%20%20%20%20%7D%2C%5Cn%20%20%7D%5Cn%20%20chatElement%20%3D%20el%5Cn%20%20chatMountRef.value%3F.replaceChildren(el)%5Cn%5Cn%20%20bridge%20%3D%20await%20createQuickAssistTrChatBridge(%7B%5Cn%20%20%20%20scopeSelector%3A%20'%5Bdata-qa-docs-scope%5D'%2C%5Cn%20%20%20%20openPanel%3A%20async%20()%20%3D%3E%20%7B%5Cn%20%20%20%20%20%20panelOpen.value%20%3D%20true%5Cn%20%20%20%20%20%20await%20nextTick()%5Cn%20%20%20%20%7D%2C%5Cn%20%20%20%20getChatElement%3A%20()%20%3D%3E%20chatElement%2C%5Cn%20%20%20%20getRuntime%3A%20()%20%3D%3E%20ownedRuntime%3F.runtime%2C%5Cn%20%20%20%20onContextChange%3A%20(summary)%20%3D%3E%20%7B%5Cn%20%20%20%20%20%20latestContext.value%20%3D%20summary%5Cn%20%20%20%20%20%20renderContextBar(summary)%5Cn%20%20%20%20%7D%2C%5Cn%20%20%7D)%5Cn%7D)%5Cn%5CnonBeforeUnmount(()%20%3D%3E%20%7B%5Cn%20%20bridge%3F.destroy()%5Cn%20%20chatElement%3F.remove()%5Cn%20%20chatElement%20%3D%20null%5Cn%20%20if%20(ownedRuntime)%20%7B%5Cn%20%20%20%20void%20ownedRuntime.dispose().catch(console.error)%5Cn%20%20%20%20ownedRuntime%20%3D%20undefined%5Cn%20%20%7D%5Cn%7D)%5Cn%3C%2Fscript%3E%5Cn%5Cn%3Cstyle%20scoped%3E%5Cn.qa-trchat-demo%20%7B%5Cn%20%20border%3A%201px%20solid%20var(--vp-c-divider%2C%20%23dfe3e8)%3B%5Cn%20%20border-radius%3A%2012px%3B%5Cn%20%20overflow%3A%20hidden%3B%5Cn%20%20background%3A%20var(--vp-c-bg%2C%20%23fff)%3B%5Cn%20%20color%3A%20var(--vp-c-text-1%2C%20%23213547)%3B%5Cn%7D%5Cn.qa-trchat-demo__bar%20%7B%5Cn%20%20display%3A%20flex%3B%5Cn%20%20align-items%3A%20center%3B%5Cn%20%20justify-content%3A%20space-between%3B%5Cn%20%20gap%3A%2012px%3B%5Cn%20%20padding%3A%2010px%2016px%3B%5Cn%20%20border-bottom%3A%201px%20solid%20var(--vp-c-divider%2C%20%23dfe3e8)%3B%5Cn%20%20background%3A%20var(--vp-c-bg-soft%2C%20%23f7f8fa)%3B%5Cn%7D%5Cn.qa-trchat-demo__title%20%7B%5Cn%20%20display%3A%20flex%3B%5Cn%20%20align-items%3A%20center%3B%5Cn%20%20gap%3A%208px%3B%5Cn%20%20font-size%3A%2014px%3B%5Cn%7D%5Cn.qa-trchat-demo__badge%20%7B%5Cn%20%20padding%3A%202px%208px%3B%5Cn%20%20border-radius%3A%20999px%3B%5Cn%20%20background%3A%20var(--vp-c-brand-soft%2C%20%23e8f2ff)%3B%5Cn%20%20color%3A%20var(--vp-c-brand-1%2C%20%231768ac)%3B%5Cn%20%20font-size%3A%2011px%3B%5Cn%7D%5Cn.qa-trchat-demo__btn%20%7B%5Cn%20%20padding%3A%204px%2010px%3B%5Cn%20%20border%3A%201px%20solid%20var(--vp-c-divider%2C%20%23cbd3dd)%3B%5Cn%20%20border-radius%3A%206px%3B%5Cn%20%20background%3A%20var(--vp-c-bg%2C%20%23fff)%3B%5Cn%20%20color%3A%20inherit%3B%5Cn%20%20font-size%3A%2012px%3B%5Cn%20%20cursor%3A%20pointer%3B%5Cn%7D%5Cn.qa-trchat-demo__body%20%7B%5Cn%20%20display%3A%20grid%3B%5Cn%20%20grid-template-columns%3A%20minmax(0%2C%201fr)%20minmax(300px%2C%20380px)%3B%5Cn%20%20height%3A%20540px%3B%5Cn%7D%5Cn.qa-trchat-demo__workspace%20%7B%5Cn%20%20min-width%3A%200%3B%5Cn%20%20overflow%3A%20auto%3B%5Cn%20%20padding%3A%2016px%3B%5Cn%20%20border-right%3A%201px%20solid%20var(--vp-c-divider%2C%20%23dfe3e8)%3B%5Cn%20%20display%3A%20flex%3B%5Cn%20%20flex-direction%3A%20column%3B%5Cn%20%20gap%3A%2014px%3B%5Cn%7D%5Cn.qa-trchat-demo__metrics%20%7B%5Cn%20%20display%3A%20grid%3B%5Cn%20%20grid-template-columns%3A%20repeat(2%2C%20minmax(0%2C%201fr))%3B%5Cn%20%20gap%3A%2010px%3B%5Cn%7D%5Cn.qa-trchat-demo__metric%20%7B%5Cn%20%20padding%3A%2012px%3B%5Cn%20%20border%3A%201px%20solid%20var(--vp-c-divider%2C%20%23dfe3e8)%3B%5Cn%20%20border-radius%3A%2010px%3B%5Cn%20%20background%3A%20var(--vp-c-bg-soft%2C%20%23fafbfc)%3B%5Cn%7D%5Cn.qa-trchat-demo__metric-head%20%7B%5Cn%20%20display%3A%20flex%3B%5Cn%20%20align-items%3A%20center%3B%5Cn%20%20justify-content%3A%20space-between%3B%5Cn%20%20gap%3A%206px%3B%5Cn%7D%5Cn.qa-trchat-demo__tag%20%7B%5Cn%20%20padding%3A%201px%206px%3B%5Cn%20%20border-radius%3A%204px%3B%5Cn%20%20font-size%3A%2011px%3B%5Cn%20%20font-weight%3A%20500%3B%5Cn%7D%5Cn.qa-trchat-demo__tag%5Bdata-level%3D'alert'%5D%20%7B%5Cn%20%20background%3A%20%23ffece8%3B%5Cn%20%20color%3A%20%23cb2634%3B%5Cn%7D%5Cn.qa-trchat-demo__tag%5Bdata-level%3D'warning'%5D%20%7B%5Cn%20%20background%3A%20%23fff7e8%3B%5Cn%20%20color%3A%20%23d25f00%3B%5Cn%7D%5Cn.qa-trchat-demo__ask%20%7B%5Cn%20%20padding%3A%202px%208px%3B%5Cn%20%20border%3A%201px%20solid%20var(--vp-c-brand-1%2C%20%233b64d9)%3B%5Cn%20%20border-radius%3A%20999px%3B%5Cn%20%20background%3A%20transparent%3B%5Cn%20%20color%3A%20var(--vp-c-brand-1%2C%20%233b64d9)%3B%5Cn%20%20font-size%3A%2012px%3B%5Cn%20%20cursor%3A%20pointer%3B%5Cn%7D%5Cn.qa-trchat-demo__metric%20h4%20%7B%5Cn%20%20margin%3A%206px%200%202px%3B%5Cn%20%20font-size%3A%2013px%3B%5Cn%7D%5Cn.qa-trchat-demo__metric-value%20%7B%5Cn%20%20margin%3A%200%3B%5Cn%20%20font-size%3A%2020px%3B%5Cn%20%20font-weight%3A%20700%3B%5Cn%7D%5Cn.qa-trchat-demo__metric-desc%20%7B%5Cn%20%20margin%3A%204px%200%200%3B%5Cn%20%20font-size%3A%2012px%3B%5Cn%20%20color%3A%20var(--vp-c-text-2%2C%20%23697586)%3B%5Cn%20%20line-height%3A%201.5%3B%5Cn%7D%5Cn.qa-trchat-demo__docs%20h4%20%7B%5Cn%20%20margin%3A%200%200%208px%3B%5Cn%20%20font-size%3A%2014px%3B%5Cn%7D%5Cn.qa-trchat-demo__docs%20p%20%7B%5Cn%20%20margin%3A%200%200%2010px%3B%5Cn%20%20font-size%3A%2013px%3B%5Cn%20%20line-height%3A%201.7%3B%5Cn%7D%5Cn.qa-trchat-demo__guard%20%7B%5Cn%20%20padding%3A%207px%2010px%3B%5Cn%20%20border-radius%3A%206px%3B%5Cn%20%20background%3A%20var(--vp-c-warning-soft%2C%20%23fff4e5)%3B%5Cn%20%20color%3A%20var(--vp-c-warning-1%2C%20%23744c12)%3B%5Cn%20%20font-size%3A%2012px%3B%5Cn%7D%5Cn.qa-trchat-demo__inspector%20%7B%5Cn%20%20font-size%3A%2012px%3B%5Cn%20%20border%3A%201px%20solid%20var(--vp-c-divider%2C%20%23dfe3e8)%3B%5Cn%20%20border-radius%3A%208px%3B%5Cn%20%20padding%3A%208px%2010px%3B%5Cn%7D%5Cn.qa-trchat-demo__inspector%20pre%20%7B%5Cn%20%20margin%3A%208px%200%200%3B%5Cn%20%20max-height%3A%20140px%3B%5Cn%20%20overflow%3A%20auto%3B%5Cn%20%20white-space%3A%20pre-wrap%3B%5Cn%20%20overflow-wrap%3A%20anywhere%3B%5Cn%20%20font-size%3A%2011px%3B%5Cn%7D%5Cn.qa-trchat-demo__chat-panel%20%7B%5Cn%20%20min-width%3A%200%3B%5Cn%20%20min-height%3A%200%3B%5Cn%20%20height%3A%20100%25%3B%5Cn%20%20overflow%3A%20hidden%3B%5Cn%7D%5Cn.qa-trchat-demo__chat-mount%2C%5Cn.qa-trchat-demo__chat-mount%20%3Adeep(tr-chat)%20%7B%5Cn%20%20display%3A%20block%3B%5Cn%20%20width%3A%20100%25%3B%5Cn%20%20height%3A%20100%25%3B%5Cn%20%20--tr-layout-height%3A%20100%25%3B%5Cn%7D%5Cn.qa-trchat-demo__placeholder%20%7B%5Cn%20%20display%3A%20flex%3B%5Cn%20%20flex-direction%3A%20column%3B%5Cn%20%20justify-content%3A%20center%3B%5Cn%20%20align-items%3A%20center%3B%5Cn%20%20padding%3A%2024px%3B%5Cn%20%20text-align%3A%20center%3B%5Cn%20%20background%3A%20var(--vp-c-bg-soft%2C%20%23fafbfc)%3B%5Cn%7D%5Cn.qa-trchat-demo__placeholder-title%20%7B%5Cn%20%20margin%3A%200%200%206px%3B%5Cn%20%20font-weight%3A%20600%3B%5Cn%20%20font-size%3A%2014px%3B%5Cn%7D%5Cn.qa-trchat-demo__placeholder-desc%20%7B%5Cn%20%20margin%3A%200%3B%5Cn%20%20max-width%3A%2024ch%3B%5Cn%20%20font-size%3A%2012px%3B%5Cn%20%20color%3A%20var(--vp-c-text-2%2C%20%23697586)%3B%5Cn%7D%5Cn%3Adeep(.qa-trchat-demo__ctx-bar)%20%7B%5Cn%20%20display%3A%20flex%3B%5Cn%20%20align-items%3A%20center%3B%5Cn%20%20justify-content%3A%20space-between%3B%5Cn%20%20gap%3A%208px%3B%5Cn%20%20padding%3A%206px%2010px%3B%5Cn%20%20border-bottom%3A%201px%20solid%20var(--vp-c-divider%2C%20%23e3e8f1)%3B%5Cn%20%20background%3A%20var(--vp-c-brand-soft%2C%20%23f2f5ff)%3B%5Cn%20%20font-size%3A%2012px%3B%5Cn%7D%5Cn%3Adeep(.qa-trchat-demo__ctx-text)%20%7B%5Cn%20%20min-width%3A%200%3B%5Cn%20%20overflow%3A%20hidden%3B%5Cn%20%20text-overflow%3A%20ellipsis%3B%5Cn%20%20white-space%3A%20nowrap%3B%5Cn%7D%5Cn%3Adeep(.qa-trchat-demo__ctx-clear)%20%7B%5Cn%20%20flex%3A%20none%3B%5Cn%20%20padding%3A%202px%206px%3B%5Cn%20%20border%3A%201px%20solid%20var(--vp-c-divider%2C%20%23cbd3dd)%3B%5Cn%20%20border-radius%3A%204px%3B%5Cn%20%20background%3A%20var(--vp-c-bg%2C%20%23fff)%3B%5Cn%20%20font-size%3A%2011px%3B%5Cn%20%20cursor%3A%20pointer%3B%5Cn%7D%5Cn%40media%20(max-width%3A%20820px)%20%7B%5Cn%20%20.qa-trchat-demo__body%20%7B%5Cn%20%20%20%20grid-template-columns%3A%201fr%3B%5Cn%20%20%20%20grid-template-rows%3A%20minmax(0%2C%201fr)%20minmax(320px%2C%201fr)%3B%5Cn%20%20%20%20height%3A%20780px%3B%5Cn%20%20%7D%5Cn%20%20.qa-trchat-demo__workspace%20%7B%5Cn%20%20%20%20border-right%3A%200%3B%5Cn%20%20%20%20border-bottom%3A%201px%20solid%20var(--vp-c-divider%2C%20%23dfe3e8)%3B%5Cn%20%20%7D%5Cn%20%20.qa-trchat-demo__metrics%20%7B%5Cn%20%20%20%20grid-template-columns%3A%201fr%3B%5Cn%20%20%7D%5Cn%7D%5Cn%3C%2Fstyle%3E%5Cn%22%7D%2C%22bridge.ts%22%3A%7B%22filename%22%3A%22..%2F..%2Fdemos%2Fbest-practices%2Fquick-assist-tr-chat%2Fbridge.ts%22%2C%22code%22%3A%22import%20type%20%7B%5Cn%20%20AIRequest%2C%5Cn%20%20BuildPromptInput%2C%5Cn%20%20QuickAssistContext%2C%5Cn%20%20QuickAssistInstance%2C%5Cn%20%20Suggestion%2C%5Cn%7D%20from%20'%40opentiny%2Ftiny-robot%2Fvanilla'%5Cnimport%20type%20%7B%20ChatRuntime%20%7D%20from%20'%40opentiny%2Ftiny-robot-chat'%5Cnimport%20type%20%7B%20TrChatHTMLElement%20%7D%20from%20'%40opentiny%2Ftiny-robot-chat%2Fexperimental'%5Cn%5Cnexport%20const%20DEMO_TENANT_ID%20%3D%20'tenant-demo-4812'%5Cn%5Cnexport%20interface%20MetricItem%20%7B%5Cn%20%20id%3A%20string%5Cn%20%20title%3A%20string%5Cn%20%20value%3A%20string%5Cn%20%20status%3A%20string%5Cn%20%20level%3A%20'alert'%20%7C%20'warning'%5Cn%20%20summary%3A%20string%5Cn%20%20suggestions%3A%20Suggestion%5B%5D%5Cn%7D%5Cn%5Cnexport%20const%20DEMO_METRICS%3A%20readonly%20MetricItem%5B%5D%20%3D%20%5B%5Cn%20%20%7B%5Cn%20%20%20%20id%3A%20'ecs-cpu'%2C%5Cn%20%20%20%20title%3A%20'ECS%20%E9%9B%86%E7%BE%A4%20CPU%20%E4%BD%BF%E7%94%A8%E7%8E%87'%2C%5Cn%20%20%20%20value%3A%20'94%25'%2C%5Cn%20%20%20%20status%3A%20'%E5%91%8A%E8%AD%A6'%2C%5Cn%20%20%20%20level%3A%20'alert'%2C%5Cn%20%20%20%20summary%3A%20'%E5%8D%8E%E4%B8%9C%E6%A0%B8%E5%BF%83%E9%9B%86%E7%BE%A4%E8%BF%91%2015%20%E5%88%86%E9%92%9F%20CPU%20%E6%8C%81%E7%BB%AD%E9%AB%98%E4%BA%8E%2090%25%EF%BC%8C%E5%AD%98%E5%9C%A8%E6%8E%92%E9%98%9F%E9%A3%8E%E9%99%A9%E3%80%82'%2C%5Cn%20%20%20%20suggestions%3A%20%5B%5Cn%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20id%3A%20'cpu-root-cause'%2C%5Cn%20%20%20%20%20%20%20%20label%3A%20'%E5%88%86%E6%9E%90%20CPU%20%E9%A3%99%E5%8D%87%E6%8E%92%E6%9F%A5%E6%AD%A5%E9%AA%A4'%2C%5Cn%20%20%20%20%20%20%20%20prompt%3A%20'ECS%20%E9%9B%86%E7%BE%A4%20CPU%20%E4%BD%BF%E7%94%A8%E7%8E%87%E8%BE%BE%E5%88%B0%2094%25%EF%BC%8C%E8%AF%B7%E7%BB%99%E5%87%BA%E6%8C%89%E4%BC%98%E5%85%88%E7%BA%A7%E6%8E%92%E5%BA%8F%E7%9A%84%E6%8E%92%E6%9F%A5%E6%AD%A5%E9%AA%A4%E4%B8%8E%E6%AD%A2%E8%A1%80%E5%BB%BA%E8%AE%AE%E3%80%82'%2C%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20id%3A%20'cpu-scale'%2C%5Cn%20%20%20%20%20%20%20%20label%3A%20'%E7%BB%99%E5%87%BA%E5%BC%B9%E6%80%A7%E6%89%A9%E5%AE%B9%E9%98%88%E5%80%BC%E5%BB%BA%E8%AE%AE'%2C%5Cn%20%20%20%20%20%20%20%20prompt%3A%20'%E9%92%88%E5%AF%B9%20CPU%20%E4%BD%BF%E7%94%A8%E7%8E%87%2094%25%20%E7%9A%84%E5%9C%BA%E6%99%AF%EF%BC%8C%E5%BA%94%E8%AF%A5%E5%A6%82%E4%BD%95%E9%85%8D%E7%BD%AE%E5%90%88%E7%90%86%E7%9A%84%E5%BC%B9%E6%80%A7%E4%BC%B8%E7%BC%A9%E8%A7%84%E5%88%99%EF%BC%9F'%2C%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%5D%2C%5Cn%20%20%7D%2C%5Cn%20%20%7B%5Cn%20%20%20%20id%3A%20'gateway-5xx'%2C%5Cn%20%20%20%20title%3A%20'%E7%BD%91%E5%85%B3%205xx%20%E9%94%99%E8%AF%AF%E7%8E%87'%2C%5Cn%20%20%20%20value%3A%20'2.4%25'%2C%5Cn%20%20%20%20status%3A%20'%E5%BC%82%E5%B8%B8'%2C%5Cn%20%20%20%20level%3A%20'warning'%2C%5Cn%20%20%20%20summary%3A%20'API%20%E7%BD%91%E5%85%B3%20502%2F504%20%E5%8D%A0%E6%AF%94%E4%B8%8A%E5%8D%87%EF%BC%8C%E9%9B%86%E4%B8%AD%E5%9C%A8%E8%AE%A2%E5%8D%95%E6%9F%A5%E8%AF%A2%E4%B8%8A%E6%B8%B8%E6%9C%8D%E5%8A%A1%E3%80%82'%2C%5Cn%20%20%20%20suggestions%3A%20%5B%5Cn%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20id%3A%20'gateway-triage'%2C%5Cn%20%20%20%20%20%20%20%20label%3A%20'%E7%94%9F%E6%88%90%E7%BD%91%E5%85%B3%205xx%20%E5%88%86%E5%B1%82%E6%8E%92%E6%9F%A5%E6%B8%85%E5%8D%95'%2C%5Cn%20%20%20%20%20%20%20%20prompt%3A%20'API%20%E7%BD%91%E5%85%B3%205xx%20%E9%94%99%E8%AF%AF%E7%8E%87%E5%8D%87%E8%87%B3%202.4%25%EF%BC%8C%E8%AF%B7%E6%8F%90%E4%BE%9B%E4%BB%8E%E5%85%A5%E5%8F%A3%E5%88%B0%E4%B8%8A%E6%B8%B8%E6%9C%8D%E5%8A%A1%E7%9A%84%E5%88%86%E5%B1%82%E6%8E%92%E6%9F%A5%E6%B8%85%E5%8D%95%E3%80%82'%2C%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20id%3A%20'gateway-degrade'%2C%5Cn%20%20%20%20%20%20%20%20label%3A%20'%E7%BB%99%E5%87%BA%E7%86%94%E6%96%AD%E4%B8%8E%E9%99%8D%E7%BA%A7%E7%AD%96%E7%95%A5'%2C%5Cn%20%20%20%20%20%20%20%20prompt%3A%20'%E4%B8%8A%E6%B8%B8%E6%9C%8D%E5%8A%A1%E5%BC%82%E5%B8%B8%E8%A7%A6%E5%8F%91%E7%BD%91%E5%85%B3%205xx%20%E6%97%B6%EF%BC%8C%E6%8E%A8%E8%8D%90%E9%85%8D%E7%BD%AE%E5%93%AA%E4%BA%9B%E7%86%94%E6%96%AD%E4%B8%8E%E8%B6%85%E6%97%B6%E7%AD%96%E7%95%A5%EF%BC%9F'%2C%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%5D%2C%5Cn%20%20%7D%2C%5Cn%5D%5Cn%5Cnexport%20interface%20AssistContextSummary%20%7B%5Cn%20%20source%3A%20string%5Cn%20%20selectedText%3A%20string%5Cn%20%20query%3A%20string%5Cn%20%20sanitizedTenant%3A%20string%5Cn%20%20prompt%3A%20string%5Cn%20%20context%3A%20QuickAssistContext%5Cn%7D%5Cn%5Cnconst%20SENSITIVE_PATTERN%20%3D%20%2F(tenant-%5Ba-z0-9-%5D%2B%7Csk-%5Ba-z0-9-%5D%2B)%2Fgi%5Cn%5Cnexport%20function%20sanitizeText(value%3A%20string)%3A%20string%20%7B%5Cn%20%20return%20value.replace(SENSITIVE_PATTERN%2C%20'%5B%E5%B7%B2%E8%84%B1%E6%95%8F%5D')%5Cn%7D%5Cn%5Cnexport%20function%20sanitizeContext(context%3A%20QuickAssistContext)%3A%20QuickAssistContext%20%7B%5Cn%20%20const%20businessContext%20%3D%20context.businessContext%5Cn%20%20%20%20%3F%20Object.fromEntries(%5Cn%20%20%20%20%20%20%20%20Object.entries(context.businessContext).map((%5Bkey%2C%20value%5D)%20%3D%3E%20%5B%5Cn%20%20%20%20%20%20%20%20%20%20key%2C%5Cn%20%20%20%20%20%20%20%20%20%20typeof%20value%20%3D%3D%3D%20'string'%20%3F%20sanitizeText(value)%20%3A%20value%2C%5Cn%20%20%20%20%20%20%20%20%5D)%2C%5Cn%20%20%20%20%20%20)%5Cn%20%20%20%20%3A%20undefined%5Cn%5Cn%20%20return%20%7B%5Cn%20%20%20%20...context%2C%5Cn%20%20%20%20text%3A%20sanitizeText(context.text)%2C%5Cn%20%20%20%20selection%3A%20context.selection%20%3F%20%7B%20text%3A%20sanitizeText(context.selection.text)%20%7D%20%3A%20undefined%2C%5Cn%20%20%20%20nearbyText%3A%20typeof%20context.nearbyText%20%3D%3D%3D%20'string'%20%3F%20sanitizeText(context.nearbyText)%20%3A%20undefined%2C%5Cn%20%20%20%20businessContext%2C%5Cn%20%20%7D%5Cn%7D%5Cn%5Cnexport%20function%20buildDemoPrompt(%7B%20query%2C%20context%2C%20suggestion%20%7D%3A%20BuildPromptInput)%3A%20string%20%7B%5Cn%20%20const%20basePrompt%20%3D%20sanitizeText((suggestion%3F.prompt%20%3F%3F%20query).trim())%5Cn%20%20const%20selected%20%3D%20sanitizeText(context.text.trim())%5Cn%20%20const%20moduleName%20%3D%5Cn%20%20%20%20typeof%20context.businessContext%3F.module%20%3D%3D%3D%20'string'%20%3F%20context.businessContext.module%20%3A%20'%E4%BA%91%E8%BF%90%E7%BB%B4%E5%B7%A5%E4%BD%9C%E5%8F%B0'%5Cn%20%20const%20tenant%20%3D%20typeof%20context.businessContext%3F.tenantId%20%3D%3D%3D%20'string'%20%3F%20context.businessContext.tenantId%20%3A%20'%5B%E5%B7%B2%E8%84%B1%E6%95%8F%5D'%5Cn%5Cn%20%20const%20lines%20%3D%20%5B%60%5B%E4%B8%8A%E4%B8%8B%E6%96%87%5D%20%E6%A8%A1%E5%9D%97%EF%BC%9A%24%7BmoduleName%7D%EF%BD%9C%E7%A7%9F%E6%88%B7%EF%BC%9A%24%7Btenant%7D%60%5D%5Cn%20%20if%20(selected%20%26%26%20!basePrompt.includes(selected))%20%7B%5Cn%20%20%20%20lines.push(%60%5B%E9%80%89%E4%B8%AD%E5%86%85%E5%AE%B9%5D%20%24%7Bselected%7D%60)%5Cn%20%20%7D%5Cn%20%20lines.push(%60%5B%E6%8F%90%E9%97%AE%5D%20%24%7BbasePrompt%7D%60)%5Cn%20%20return%20lines.join('%5C%5Cn')%5Cn%7D%5Cn%5Cnasync%20function%20waitForChatElement(getChatElement%3A%20()%20%3D%3E%20TrChatHTMLElement%20%7C%20null)%3A%20Promise%3CTrChatHTMLElement%3E%20%7B%5Cn%20%20const%20existing%20%3D%20getChatElement()%5Cn%20%20if%20(existing)%20return%20existing%5Cn%20%20for%20(let%20i%20%3D%200%3B%20i%20%3C%2020%3B%20i%2B%2B)%20%7B%5Cn%20%20%20%20await%20new%20Promise%3Cvoid%3E((resolve)%20%3D%3E%20requestAnimationFrame(()%20%3D%3E%20resolve()))%5Cn%20%20%20%20const%20el%20%3D%20getChatElement()%5Cn%20%20%20%20if%20(el)%20return%20el%5Cn%20%20%7D%5Cn%20%20throw%20new%20Error('%E6%9C%AA%E6%89%BE%E5%88%B0%E5%B7%B2%E6%8C%82%E8%BD%BD%E7%9A%84%20tr-chat%20%E5%85%83%E7%B4%A0')%5Cn%7D%5Cn%5Cnexport%20interface%20CreateBridgeParams%20%7B%5Cn%20%20scopeSelector%3A%20string%5Cn%20%20openPanel%3A%20()%20%3D%3E%20void%20%7C%20Promise%3Cvoid%3E%5Cn%20%20getChatElement%3A%20()%20%3D%3E%20TrChatHTMLElement%20%7C%20null%5Cn%20%20getRuntime%3A%20()%20%3D%3E%20ChatRuntime%20%7C%20undefined%5Cn%20%20onContextChange%3A%20(summary%3A%20AssistContextSummary)%20%3D%3E%20void%5Cn%7D%5Cn%5Cnexport%20async%20function%20createQuickAssistTrChatBridge(params%3A%20CreateBridgeParams)%3A%20Promise%3C%7B%5Cn%20%20quickAssist%3A%20QuickAssistInstance%5Cn%20%20activateMetric%3A%20(anchor%3A%20Element%2C%20metric%3A%20MetricItem)%20%3D%3E%20void%5Cn%20%20destroy%3A%20()%20%3D%3E%20void%5Cn%7D%3E%20%7B%5Cn%20%20const%20%5B%7B%20createQuickAssist%20%7D%2C%20%7B%20whenTrChatReady%20%7D%5D%20%3D%20await%20Promise.all(%5B%5Cn%20%20%20%20import('%40opentiny%2Ftiny-robot%2Fvanilla')%2C%5Cn%20%20%20%20import('%40opentiny%2Ftiny-robot-chat%2Fexperimental')%2C%5Cn%20%20%5D)%5Cn%5Cn%20%20const%20quickAssist%20%3D%20createQuickAssist(%7B%5Cn%20%20%20%20include%3A%20%5Bparams.scopeSelector%5D%2C%5Cn%20%20%20%20exclude%3A%20%5B'tr-chat'%2C%20'tr-chat-ui'%2C%20'%5Bdata-sensitive%5D'%2C%20'%5Bdata-ai-selection%3D%5C%22false%5C%22%5D'%5D%2C%5Cn%20%20%20%20selection%3A%20%7B%20maxTextLength%3A%20260%20%7D%2C%5Cn%20%20%20%20trigger%3A%20%7B%20label%3A%20'%E6%99%BA%E8%83%BD%E5%B8%AE%E5%8A%A9'%2C%20placement%3A%20'bottom-end'%20%7D%2C%5Cn%20%20%20%20input%3A%20%7B%20placeholder%3A%20'%E8%BE%93%E5%85%A5%E9%97%AE%E9%A2%98%EF%BC%8C%E8%87%AA%E5%8A%A8%E5%8F%91%E9%80%81%E5%88%B0%E5%8F%B3%E4%BE%A7%20tr-chat%E2%80%A6'%2C%20maxRows%3A%203%20%7D%2C%5Cn%20%20%20%20getContext%3A%20()%20%3D%3E%20(%7B%5Cn%20%20%20%20%20%20product%3A%20'TinyRobot%20%E4%BA%91%E8%BF%90%E7%BB%B4%E5%B7%A5%E4%BD%9C%E5%8F%B0'%2C%5Cn%20%20%20%20%20%20module%3A%20'%E4%BA%91%E4%B8%BB%E6%9C%BA%E4%B8%8E%E5%AE%89%E5%85%A8%E7%BB%84%E6%8E%A7%E5%88%B6%E5%8F%B0'%2C%5Cn%20%20%20%20%20%20tenantId%3A%20DEMO_TENANT_ID%2C%5Cn%20%20%20%20%7D)%2C%5Cn%20%20%20%20sanitizeContext%2C%5Cn%20%20%20%20suggestions%3A%20%5B%5Cn%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20id%3A%20'explain'%2C%5Cn%20%20%20%20%20%20%20%20getLabel%3A%20(ctx)%20%3D%3E%20%60%E8%A7%A3%E9%87%8A%E3%80%8C%24%7Bctx.text.slice(0%2C%2014)%7D%24%7Bctx.text.length%20%3E%2014%20%3F%20'%E2%80%A6'%20%3A%20''%7D%E3%80%8D%60%2C%5Cn%20%20%20%20%20%20%20%20getPrompt%3A%20(ctx)%20%3D%3E%20%60%E8%AF%B7%E7%BB%93%E5%90%88%E4%BA%91%E8%BF%90%E7%BB%B4%E5%B7%A5%E4%BD%9C%E5%8F%B0%E5%9C%BA%E6%99%AF%EF%BC%8C%E8%A7%A3%E9%87%8A%E3%80%8C%24%7Bctx.text%7D%E3%80%8D%E7%9A%84%E6%A0%B8%E5%BF%83%E8%A6%81%E7%82%B9%E4%B8%8E%E6%B3%A8%E6%84%8F%E4%BA%8B%E9%A1%B9%E3%80%82%60%2C%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20id%3A%20'checklist'%2C%5Cn%20%20%20%20%20%20%20%20getLabel%3A%20()%20%3D%3E%20'%E7%94%9F%E6%88%90%E6%8E%92%E6%9F%A5%E6%B8%85%E5%8D%95'%2C%5Cn%20%20%20%20%20%20%20%20getPrompt%3A%20(ctx)%20%3D%3E%20%60%E5%9B%B4%E7%BB%95%E3%80%8C%24%7Bctx.text%7D%E3%80%8D%EF%BC%8C%E7%BB%99%E5%87%BA%E5%8F%AF%E6%89%A7%E8%A1%8C%E7%9A%84%E6%A3%80%E6%9F%A5%E4%B8%8E%E6%93%8D%E4%BD%9C%E6%AD%A5%E9%AA%A4%E3%80%82%60%2C%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%5D%2C%5Cn%20%20%20%20buildPrompt%3A%20buildDemoPrompt%2C%5Cn%20%20%20%20adapter%3A%20%7B%5Cn%20%20%20%20%20%20submit%3A%20async%20(request%3A%20AIRequest)%20%3D%3E%20%7B%5Cn%20%20%20%20%20%20%20%20params.onContextChange(%7B%5Cn%20%20%20%20%20%20%20%20%20%20source%3A%20request.source%2C%5Cn%20%20%20%20%20%20%20%20%20%20selectedText%3A%20request.context.text%2C%5Cn%20%20%20%20%20%20%20%20%20%20query%3A%20request.query%2C%5Cn%20%20%20%20%20%20%20%20%20%20sanitizedTenant%3A%5Cn%20%20%20%20%20%20%20%20%20%20%20%20typeof%20request.context.businessContext%3F.tenantId%20%3D%3D%3D%20'string'%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%3F%20request.context.businessContext.tenantId%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%3A%20'%5B%E5%B7%B2%E8%84%B1%E6%95%8F%5D'%2C%5Cn%20%20%20%20%20%20%20%20%20%20prompt%3A%20request.prompt%2C%5Cn%20%20%20%20%20%20%20%20%20%20context%3A%20request.context%2C%5Cn%20%20%20%20%20%20%20%20%7D)%5Cn%5Cn%20%20%20%20%20%20%20%20await%20params.openPanel()%5Cn%20%20%20%20%20%20%20%20const%20chatEl%20%3D%20await%20waitForChatElement(params.getChatElement)%5Cn%20%20%20%20%20%20%20%20await%20whenTrChatReady(chatEl)%5Cn%5Cn%20%20%20%20%20%20%20%20const%20runtime%20%3D%20params.getRuntime()%20%3F%3F%20chatEl.runtime%5Cn%20%20%20%20%20%20%20%20if%20(runtime%3F.activeConversation.value%3F.requestState%20%3D%3D%3D%20'processing')%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20await%20runtime.actions.abort%3F.()%5Cn%20%20%20%20%20%20%20%20%7D%5Cn%5Cn%20%20%20%20%20%20%20%20const%20accepted%20%3D%20await%20chatEl.send(%7B%20text%3A%20request.prompt%20%7D)%5Cn%20%20%20%20%20%20%20%20if%20(!accepted)%20throw%20new%20Error('tr-chat%20%E6%9C%AA%E6%8E%A5%E5%8F%97%E6%9C%AC%E6%AC%A1%E5%8F%91%E9%80%81%E8%AF%B7%E6%B1%82')%5Cn%20%20%20%20%20%20%20%20void%20chatEl.focusInput()%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%7D%2C%5Cn%20%20%7D)%5Cn%5Cn%20%20return%20%7B%5Cn%20%20%20%20quickAssist%2C%5Cn%20%20%20%20activateMetric(anchor%2C%20metric)%20%7B%5Cn%20%20%20%20%20%20quickAssist.activate(%7B%5Cn%20%20%20%20%20%20%20%20source%3A%20'metric-card'%2C%5Cn%20%20%20%20%20%20%20%20text%3A%20%60%24%7Bmetric.title%7D%EF%BC%9A%24%7Bmetric.value%7D%EF%BC%88%24%7Bmetric.summary%7D%EF%BC%89%60%2C%5Cn%20%20%20%20%20%20%20%20anchor%2C%5Cn%20%20%20%20%20%20%20%20open%3A%20'popover'%2C%5Cn%20%20%20%20%20%20%20%20suggestions%3A%20metric.suggestions%2C%5Cn%20%20%20%20%20%20%7D)%5Cn%20%20%20%20%7D%2C%5Cn%20%20%20%20destroy%3A%20()%20%3D%3E%20quickAssist.destroy()%2C%5Cn%20%20%7D%5Cn%7D%5Cn%22%7D%2C%22mock-runtime.ts%22%3A%7B%22filename%22%3A%22..%2F..%2Fdemos%2Fbest-practices%2Fquick-assist-tr-chat%2Fmock-runtime.ts%22%2C%22code%22%3A%22import%20%7B%20createChatRuntime%2C%20type%20ChatRuntimeHandle%20%7D%20from%20'%40opentiny%2Ftiny-robot-chat'%5Cnimport%20type%20%7B%20ChatCompletion%2C%20MessageRequestBody%20%7D%20from%20'%40opentiny%2Ftiny-robot-kit'%5Cn%5Cnfunction%20lastUserText(requestBody%3A%20MessageRequestBody)%3A%20string%20%7B%5Cn%20%20const%20messages%20%3D%20requestBody.messages%20%3F%3F%20%5B%5D%5Cn%20%20for%20(let%20i%20%3D%20messages.length%20-%201%3B%20i%20%3E%3D%200%3B%20i--)%20%7B%5Cn%20%20%20%20const%20message%20%3D%20messages%5Bi%5D%5Cn%20%20%20%20if%20(message.role%20!%3D%3D%20'user')%20continue%5Cn%20%20%20%20if%20(typeof%20message.content%20%3D%3D%3D%20'string')%20return%20message.content%5Cn%20%20%7D%5Cn%20%20return%20''%5Cn%7D%5Cn%5Cnfunction%20buildReply(prompt%3A%20string)%3A%20string%20%7B%5Cn%20%20if%20(%2FCPU%7C94%25%2Fi.test(prompt))%20%7B%5Cn%20%20%20%20return%20%5B%5Cn%20%20%20%20%20%20'%23%23%23%20ECS%20%E9%9B%86%E7%BE%A4%20CPU%20%E4%BD%BF%E7%94%A8%E7%8E%87%EF%BC%8894%25%EF%BC%89%E6%8E%92%E6%9F%A5%E5%BB%BA%E8%AE%AE'%2C%5Cn%20%20%20%20%20%20''%2C%5Cn%20%20%20%20%20%20'1.%20**%E5%AE%9A%E4%BD%8D%E7%83%AD%E7%82%B9%E7%BA%BF%E7%A8%8B**%EF%BC%9A%E5%9C%A8%E7%9B%AE%E6%A0%87%E8%8A%82%E7%82%B9%E6%89%A7%E8%A1%8C%20%60top%20-H%20-p%20%3Cpid%3E%60%EF%BC%8C%E7%A1%AE%E8%AE%A4%E6%98%AF%E4%B8%9A%E5%8A%A1%E8%AE%A1%E7%AE%97%E8%BF%98%E6%98%AF%20GC%20%E6%8A%96%E5%8A%A8%E3%80%82'%2C%5Cn%20%20%20%20%20%20'2.%20**%E6%A0%B8%E5%AF%B9%E5%8F%98%E6%9B%B4%E8%AE%B0%E5%BD%95**%EF%BC%9A%E6%A3%80%E6%9F%A5%E6%9C%80%E8%BF%91%2030%20%E5%88%86%E9%92%9F%E5%8F%91%E5%B8%83%E3%80%81%E5%AE%9A%E6%97%B6%E4%BB%BB%E5%8A%A1%E4%B8%8E%E6%B5%81%E9%87%8F%E7%AA%81%E5%A2%9E%E3%80%82'%2C%5Cn%20%20%20%20%20%20'3.%20**%E4%B8%B4%E6%97%B6%E6%AD%A2%E8%A1%80**%EF%BC%9A%E5%BC%80%E5%90%AF%E5%BC%B9%E6%80%A7%E4%BC%B8%E7%BC%A9%E6%89%A9%E5%AE%B9%E6%88%96%E5%AF%B9%E9%9D%9E%E6%A0%B8%E5%BF%83%E6%8E%A5%E5%8F%A3%E9%99%90%E6%B5%81%E3%80%82'%2C%5Cn%20%20%20%20%5D.join('%5C%5Cn')%5Cn%20%20%7D%5Cn%20%20if%20(%2F5xx%7C%E7%BD%91%E5%85%B3%2Fi.test(prompt))%20%7B%5Cn%20%20%20%20return%20%5B%5Cn%20%20%20%20%20%20'%23%23%23%20%E7%BD%91%E5%85%B3%205xx%20%E5%BC%82%E5%B8%B8%E5%88%86%E5%B1%82%E6%8E%92%E6%9F%A5%E6%B8%85%E5%8D%95'%2C%5Cn%20%20%20%20%20%20''%2C%5Cn%20%20%20%20%20%20'-%20**%E7%BD%91%E5%85%B3%E5%B1%82**%EF%BC%9A%E6%A0%B8%E5%AF%B9%E4%B8%8A%E6%B8%B8%E8%BF%9E%E6%8E%A5%E6%B1%A0%E4%B8%8E%20%60502%2F504%60%20%E8%B6%85%E6%97%B6%E9%85%8D%E7%BD%AE%EF%BC%9B'%2C%5Cn%20%20%20%20%20%20'-%20**%E5%BA%94%E7%94%A8%E5%B1%82**%EF%BC%9A%E6%9F%A5%E7%9C%8B%E8%AE%A2%E5%8D%95%E6%9C%8D%E5%8A%A1%20Pod%20%E9%87%8D%E5%90%AF%E4%B8%8E%20OOM%20%E6%97%A5%E5%BF%97%EF%BC%9B'%2C%5Cn%20%20%20%20%20%20'-%20**%E4%BE%9D%E8%B5%96%E5%B1%82**%EF%BC%9A%E6%8E%92%E6%9F%A5%E6%95%B0%E6%8D%AE%E5%BA%93%E6%85%A2%E6%9F%A5%E8%AF%A2%E5%B9%B6%E5%90%AF%E7%94%A8%E4%B8%B4%E6%97%B6%E7%86%94%E6%96%AD%E9%99%8D%E7%BA%A7%E3%80%82'%2C%5Cn%20%20%20%20%5D.join('%5C%5Cn')%5Cn%20%20%7D%5Cn%20%20if%20(%2F%E7%AB%9E%E4%BB%B7%7C%E5%8C%85%E5%B9%B4%E5%8C%85%E6%9C%88%7C%E6%8C%89%E9%9C%80%2Fi.test(prompt))%20%7B%5Cn%20%20%20%20return%20%5B%5Cn%20%20%20%20%20%20'%23%23%23%20%E4%BA%91%E6%9C%8D%E5%8A%A1%E5%99%A8%E8%AE%A1%E8%B4%B9%E6%A8%A1%E5%BC%8F%E9%80%89%E5%9E%8B%E5%BB%BA%E8%AE%AE'%2C%5Cn%20%20%20%20%20%20''%2C%5Cn%20%20%20%20%20%20'-%20**%E5%8C%85%E5%B9%B4%E5%8C%85%E6%9C%88**%EF%BC%9A%E9%80%82%E5%90%88%207%C3%9724%20%E7%A8%B3%E5%AE%9A%E8%BF%90%E8%A1%8C%E7%9A%84%E6%A0%B8%E5%BF%83%E4%B8%9A%E5%8A%A1%EF%BC%9B'%2C%5Cn%20%20%20%20%20%20'-%20**%E6%8C%89%E9%9C%80%E8%AE%A1%E8%B4%B9**%EF%BC%9A%E9%80%82%E5%90%88%E5%8E%8B%E6%B5%8B%E3%80%81%E7%9F%AD%E6%9C%9F%E6%89%A9%E5%AE%B9%E4%B8%8E%E6%B3%A2%E5%8A%A8%E8%B4%9F%E8%BD%BD%EF%BC%9B'%2C%5Cn%20%20%20%20%20%20'-%20**%E7%AB%9E%E4%BB%B7%E8%AE%A1%E8%B4%B9**%EF%BC%9A%E6%88%90%E6%9C%AC%E6%9C%80%E4%BD%8E%E4%BD%86%E5%AD%98%E5%9C%A8%E5%9B%9E%E6%94%B6%E9%A3%8E%E9%99%A9%EF%BC%8C%E5%BB%BA%E8%AE%AE%E4%BB%85%E7%94%A8%E4%BA%8E%E6%97%A0%E7%8A%B6%E6%80%81%E7%A6%BB%E7%BA%BF%E4%BB%BB%E5%8A%A1%E6%88%96%20CI%20%E6%9E%84%E5%BB%BA%E3%80%82'%2C%5Cn%20%20%20%20%5D.join('%5C%5Cn')%5Cn%20%20%7D%5Cn%20%20if%20(%2F%E5%AE%89%E5%85%A8%E7%BB%84%7C%E6%9C%80%E5%B0%8F%E6%9D%83%E9%99%90%2Fi.test(prompt))%20%7B%5Cn%20%20%20%20return%20%5B%5Cn%20%20%20%20%20%20'%23%23%23%20%E5%AE%89%E5%85%A8%E7%BB%84%E6%9C%80%E5%B0%8F%E6%9D%83%E9%99%90%E5%9F%BA%E7%BA%BF'%2C%5Cn%20%20%20%20%20%20''%2C%5Cn%20%20%20%20%20%20'1.%20%E7%A6%81%E6%AD%A2%E5%AF%B9%20%600.0.0.0%2F0%60%20%E7%9B%B4%E6%8E%A5%E5%BC%80%E6%94%BE%E6%95%B0%E6%8D%AE%E5%BA%93%E4%B8%8E%20SSH%20%E7%AB%AF%E5%8F%A3%EF%BC%9B'%2C%5Cn%20%20%20%20%20%20'2.%20%E5%BA%94%E7%94%A8%E5%B1%82%E4%B8%8E%E6%95%B0%E6%8D%AE%E5%B1%82%E9%87%87%E7%94%A8%E5%AE%89%E5%85%A8%E7%BB%84%E4%BA%92%E4%BF%A1%E5%BC%95%E7%94%A8%E8%80%8C%E9%9D%9E%E5%85%A8%E7%BD%91%E6%AE%B5%E6%94%BE%E9%80%9A%EF%BC%9B'%2C%5Cn%20%20%20%20%20%20'3.%20%E5%AE%9A%E6%9C%9F%E5%AE%A1%E8%AE%A1%E4%B8%B4%E6%97%B6%E8%B0%83%E8%AF%95%E8%A7%84%E5%88%99%E5%B9%B6%E5%BC%80%E5%90%AF%20VPC%20%E6%B5%81%E6%97%A5%E5%BF%97%E3%80%82'%2C%5Cn%20%20%20%20%5D.join('%5C%5Cn')%5Cn%20%20%7D%5Cn%20%20return%20%60%E5%B7%B2%E6%94%B6%E5%88%B0%E6%9D%A5%E8%87%AA%E5%B7%A5%E4%BD%9C%E5%8F%B0%E7%9A%84%E6%8F%90%E9%97%AE%EF%BC%88%E5%B7%B2%E7%BB%93%E5%90%88%E8%84%B1%E6%95%8F%E4%B8%8A%E4%B8%8B%E6%96%87%EF%BC%89%EF%BC%9A%5C%5Cn%5C%5Cn%3E%20%24%7Bprompt.replace(%2F%5C%5Cn%2B%2Fg%2C%20'%5C%5Cn%3E%20')%7D%5C%5Cn%5C%5Cn%E4%BD%A0%E5%8F%AF%E4%BB%A5%E7%BB%A7%E7%BB%AD%E5%9C%A8%E4%B8%8B%E6%96%B9%E8%BE%93%E5%85%A5%E5%A4%9A%E8%BD%AE%E8%BF%BD%E9%97%AE%EF%BC%8C%E6%88%96%E5%9B%9E%E5%88%B0%E5%B7%A6%E4%BE%A7%E6%AD%A3%E6%96%87%E5%86%8D%E6%AC%A1%E5%88%92%E8%AF%8D%E3%80%82%60%5Cn%7D%5Cn%5Cnexport%20function%20createDemoChatRuntime()%3A%20ChatRuntimeHandle%20%7B%5Cn%20%20return%20createChatRuntime(%7B%5Cn%20%20%20%20conversation%3A%20%7B%5Cn%20%20%20%20%20%20autoSaveMessages%3A%20false%2C%5Cn%20%20%20%20%20%20useMessageOptions%3A%20%7B%5Cn%20%20%20%20%20%20%20%20responseProvider%3A%20async%20function*%20(requestBody%2C%20abortSignal)%3A%20AsyncGenerator%3CChatCompletion%3E%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20const%20reply%20%3D%20buildReply(lastUserText(requestBody))%5Cn%20%20%20%20%20%20%20%20%20%20const%20chunks%20%3D%20reply.match(%2F%5B%5C%5Cs%5C%5CS%5D%7B1%2C12%7D%2Fg)%20%3F%3F%20%5Breply%5D%5Cn%20%20%20%20%20%20%20%20%20%20const%20id%20%3D%20%60qa-trchat-%24%7BDate.now()%7D%60%5Cn%20%20%20%20%20%20%20%20%20%20const%20created%20%3D%20Math.floor(Date.now()%20%2F%201000)%5Cn%5Cn%20%20%20%20%20%20%20%20%20%20for%20(let%20i%20%3D%200%3B%20i%20%3C%20chunks.length%3B%20i%2B%2B)%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20if%20(abortSignal.aborted)%20return%5Cn%20%20%20%20%20%20%20%20%20%20%20%20await%20new%20Promise((resolve)%20%3D%3E%20setTimeout(resolve%2C%2026))%5Cn%20%20%20%20%20%20%20%20%20%20%20%20if%20(abortSignal.aborted)%20return%5Cn%20%20%20%20%20%20%20%20%20%20%20%20yield%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20id%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20object%3A%20'chat.completion.chunk'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20created%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20model%3A%20'local-demo'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20system_fingerprint%3A%20null%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20choices%3A%20%5B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20index%3A%200%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20message%3A%20undefined%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20delta%3A%20i%20%3D%3D%3D%200%20%3F%20%7B%20role%3A%20'assistant'%2C%20content%3A%20chunks%5Bi%5D%20%7D%20%3A%20%7B%20content%3A%20chunks%5Bi%5D%20%7D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20finish_reason%3A%20i%20%3D%3D%3D%20chunks.length%20-%201%20%3F%20'stop'%20%3A%20null%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20logprobs%3A%20null%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%5D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%7D%5Cn%20%20%20%20%20%20%20%20%20%20%7D%5Cn%20%20%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%7D%2C%5Cn%20%20%7D)%5Cn%7D%5Cn%22%7D%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:n[0]||(n[0]=()=>{s.value=!1}),vueCode:e(D)},A({_:2},[a.value?{name:"vue",fn:r(()=>[t(e(a))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),n[2]||(n[2]=E(`<h2 id="联合架构与数据流" tabindex="-1">联合架构与数据流 <a class="header-anchor" href="#联合架构与数据流" aria-label="Permalink to &quot;联合架构与数据流&quot;">​</a></h2><p>跨技术栈落地的关键，是将两个组件的联动逻辑抽成一层<strong>零框架依赖的桥接模块（Bridge）</strong>，各框架宿主只负责组件挂载、面板显隐状态与生命周期释放：</p><div class="language-mermaid vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">mermaid</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">flowchart LR</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  A[&quot;业务页面（划词 / 指标卡片点击）&quot;] --&gt; B[&quot;QuickAssist（vanilla）&quot;]</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  B --&gt;|&quot;include/exclude 隔离 + sanitizeContext 脱敏 + buildPrompt&quot;| C[&quot;adapter.submit(request)&quot;]</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  C --&gt; D[&quot;QuickAssistChatBridge（纯 TS 桥接层）&quot;]</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  D --&gt;|&quot;1. 更新 composer-before 引用条&quot;| E[&quot;宿主状态&quot;]</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  D --&gt;|&quot;2. openPanel() + whenTrChatReady(chat)&quot;| F[&quot;tr-chat Web Component&quot;]</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  D --&gt;|&quot;3. processing 时 abort() + chat.send() + focusInput()&quot;| F</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  F --&gt; G[&quot;ChatRuntime（本地流式模拟 / 真实大模型 + MCP）&quot;]</span></span></code></pre></div><h2 id="联合接入的-5-个关键要点" tabindex="-1">联合接入的 5 个关键要点 <a class="header-anchor" href="#联合接入的-5-个关键要点" aria-label="Permalink to &quot;联合接入的 5 个关键要点&quot;">​</a></h2><h3 id="_1-light-dom-选区防误触-shadowroot-false" tabindex="-1">1. Light DOM 选区防误触（<code>shadowRoot: false</code>） <a class="header-anchor" href="#_1-light-dom-选区防误触-shadowroot-false" aria-label="Permalink to &quot;1. Light DOM 选区防误触（\`shadowRoot: false\`）&quot;">​</a></h3><p><code>tr-chat</code> 与 <code>tr-chat-ui</code> 在 Light DOM 中渲染，对话气泡和历史列表里的文本同样属于当前 <code>Document</code>。如果不限制作用范围，用户在 AI 回复中划选复制文字会再次触发 QuickAssist。</p><p>最佳实践是同时使用 <code>include</code> 圈定业务正文区域，并在 <code>exclude</code> 中显式排除聊天元素与浮窗弹窗：</p><div class="language-ts vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">ts</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">const</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> quickAssist</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> =</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> createQuickAssist</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">({</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  include: [</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;[data-qa-scope]&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">],</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  exclude: [</span></span>
<span class="line"><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">    &#39;tr-chat&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span></span>
<span class="line"><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">    &#39;tr-chat-ui&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span></span>
<span class="line"><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">    &#39;.assistant-history&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span></span>
<span class="line"><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">    &#39;.assistant-launcher&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span></span>
<span class="line"><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">    &#39;[data-sensitive]&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span></span>
<span class="line"><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">    &#39;[data-ai-selection=&quot;false&quot;]&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  ],</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  adapter,</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">})</span></span></code></pre></div><h3 id="_2-面板冷启动与-whentrchatready-时序" tabindex="-1">2. 面板冷启动与 <code>whenTrChatReady</code> 时序 <a class="header-anchor" href="#_2-面板冷启动与-whentrchatready-时序" aria-label="Permalink to &quot;2. 面板冷启动与 \`whenTrChatReady\` 时序&quot;">​</a></h3><p>业务工作台中 <code>tr-chat</code> 通常默认收起（例如隐藏在悬浮窗或侧边抽屉中）。在未就绪前调用 <code>chat.send()</code> 会抛出 <code>tr-chat is not ready</code> 错误。桥接层应统一遵循以下顺序：</p><div class="language-ts vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">ts</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">await</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> openChatPanel</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">() </span><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">// 1. 通知宿主展开浮窗或抽屉</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">const</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> chatEl</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> =</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> await</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> waitForChatElement</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(getChatElement) </span><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">// 2. 等待元素挂载</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">await</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> whenTrChatReady</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(chatEl) </span><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">// 3. 等待 tr-chat 首次就绪</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">const</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> accepted</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> =</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> await</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> chatEl.</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">send</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">({ text: request.prompt }) </span><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">// 4. 发送并检查返回值</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">if</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> (</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">!</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">accepted) </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">throw</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> new</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> Error</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;tr-chat 未接受本次消息发送&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">)</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">void</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> chatEl.</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">focusInput</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">() </span><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">// 5. 聚焦输入框方便继续追问</span></span></code></pre></div><h3 id="_3-上下文脱敏与-buildprompt-构造" tabindex="-1">3. 上下文脱敏与 <code>buildPrompt</code> 构造 <a class="header-anchor" href="#_3-上下文脱敏与-buildprompt-构造" aria-label="Permalink to &quot;3. 上下文脱敏与 \`buildPrompt\` 构造&quot;">​</a></h3><p>QuickAssist 默认生成的 <code>request.prompt</code> 等于 <code>suggestion?.prompt ?? query</code>，<strong>不会自动拼接选中的原文 <code>context.text</code></strong>，且默认不会自动替换业务敏感编号。生产接入时应成对配置：</p><ul><li><code>sanitizeContext</code>：统一清洗 <code>text</code>、<code>selection.text</code>、<code>nearbyText</code> 与 <code>businessContext</code> 中的敏感标识（例如租户 ID、密钥）；</li><li><code>buildPrompt</code>：将脱敏后的模块信息、选中片段与用户提问组织成结构化文本，同时通过 <code>renderers[&#39;composer-before&#39;]</code> 在输入区上方展示轻量引用条（浮窗模式下界面会 Teleport 至 <code>body</code>，使用 <code>renderers[&#39;composer-before&#39;]</code> 在常规与浮窗模式下均能稳定渲染）。</li></ul><h3 id="_4-正在流式生成时的并发处理" tabindex="-1">4. 正在流式生成时的并发处理 <a class="header-anchor" href="#_4-正在流式生成时的并发处理" aria-label="Permalink to &quot;4. 正在流式生成时的并发处理&quot;">​</a></h3><p>如果用户在上一个回答尚未结束（<code>runtime.activeConversation.value?.requestState === &#39;processing&#39;</code>）时再次划词提交，直接调用 <code>chat.send()</code> 会因为回合未结束而返回 <code>false</code>。桥接层应明确处理策略：</p><div class="language-ts vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">ts</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">const</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> runtime</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> =</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> getRuntime</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">?.() </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">??</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> chatEl.runtime</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">if</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> (runtime?.activeConversation.value?.requestState </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">===</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> &#39;processing&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">) {</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">  // 策略 A：中止当前生成并发送新问题（默认）</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">  await</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> runtime.actions.</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">abort</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">?.()</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">  // 策略 B：或调用 await runtime.actions.createConversation() 在新会话中提问</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">}</span></span></code></pre></div><h3 id="_5-层级、主题联动与双生命周期释放" tabindex="-1">5. 层级、主题联动与双生命周期释放 <a class="header-anchor" href="#_5-层级、主题联动与双生命周期释放" aria-label="Permalink to &quot;5. 层级、主题联动与双生命周期释放&quot;">​</a></h3><ul><li><strong>层级</strong>：QuickAssist 浮层默认 <code>z-index: 1500</code>，天然高于 <code>tr-chat</code> 浮窗（<code>1000</code>）与历史弹窗（<code>1001</code>）。</li><li><strong>主题同步</strong>：QuickAssist 与 <code>tr-chat</code> 默认都监听 <code>html[data-tr-color-mode=&quot;light&quot; | &quot;dark&quot;]</code>，宿主只需维护同一属性即可让两者同步切换明暗色。</li><li><strong>双生命周期释放</strong>：路由切换时调用 <code>quickAssist.close()</code>；宿主卸载时成对执行 <code>quickAssist.destroy()</code> 与 <code>await ownedRuntime.dispose()</code>。</li></ul><h2 id="通用桥接层参考实现" tabindex="-1">通用桥接层参考实现 <a class="header-anchor" href="#通用桥接层参考实现" aria-label="Permalink to &quot;通用桥接层参考实现&quot;">​</a></h2><p>完整的 <a href="https://github.com/opentiny/tiny-robot/blob/demo/trchat-web-component-apps/examples/tr-chat-app-react/src/chat/quick-assist-bridge.ts" target="_blank" rel="noreferrer"><code>quick-assist-bridge.ts</code></a> 使用 TypeScript 实现，可用于原生 JS、React、Angular 或 Vue 项目。</p><h2 id="原生-html-接入" tabindex="-1">原生 HTML 接入 <a class="header-anchor" href="#原生-html-接入" aria-label="Permalink to &quot;原生 HTML 接入&quot;">​</a></h2><div class="language-html vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">html</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">&lt;!-- 适合已有传统页面：QuickAssist 通过全局脚本引入，提交后驱动页面里的 tr-chat 元素 --&gt;</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&lt;</span><span style="--shiki-light:#22863A;--shiki-dark:#85E89D;">script</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> src</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">=</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&quot;https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@0.5.2/dist/vanilla/vanilla.global.js&quot;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&gt;&lt;/</span><span style="--shiki-light:#22863A;--shiki-dark:#85E89D;">script</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&gt;</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&lt;</span><span style="--shiki-light:#22863A;--shiki-dark:#85E89D;">script</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> type</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">=</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&quot;module&quot;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&gt;</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">  import</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> { createChatRuntime } </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">from</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> &#39;@opentiny/tiny-robot-chat&#39;</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">  import</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> { defineTrChatElements, whenTrChatReady } </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">from</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> &#39;@opentiny/tiny-robot-chat/experimental&#39;</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">  import</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> &#39;@opentiny/tiny-robot-chat/experimental/web-component.css&#39;</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">  defineTrChatElements</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">()</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">  const</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> chat</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> =</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> document.</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">querySelector</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;tr-chat&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">)</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">  const</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> owned</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> =</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> createChatRuntime</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">({</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">    modelProviders: [</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">      {</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        type: </span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;openai&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        apiUrl: </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">new</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> URL</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;/api/chat/completions&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">, location.origin).href,</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        models: [{ id: </span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;your-model-id&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">, label: </span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;运维助手&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> }],</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">      },</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">    ],</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  })</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  chat.runtime </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> owned.runtime</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">  const</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> quickAssist</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> =</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> window.TinyRobotVanilla.</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">createQuickAssist</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">({</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">    include: [</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;[data-qa-scope]&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">],</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">    exclude: [</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;tr-chat&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">, </span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;tr-chat-ui&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">, </span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;[data-sensitive]&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">],</span></span>
<span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">    buildPrompt</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">: ({ </span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">query</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">, </span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">context</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> }) </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=&gt;</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> \`[选中内容] \${</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">context</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">.</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">text</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">}</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">\\n</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">[提问] \${</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">query</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">}\`</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">    adapter: {</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">      async</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> submit</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(</span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">request</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">) {</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        chat.hidden </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> false</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        await</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> whenTrChatReady</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(chat)</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        await</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> chat.</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">send</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">({ text: request.prompt })</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        void</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> chat.</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">focusInput</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">()</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">      },</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">    },</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  })</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  window.</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">addEventListener</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;pagehide&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">, () </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=&gt;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> {</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">    quickAssist.</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">destroy</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">()</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    void</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> owned.</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">dispose</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">()</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  })</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&lt;/</span><span style="--shiki-light:#22863A;--shiki-dark:#85E89D;">script</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&gt;</span></span></code></pre></div><h2 id="可独立运行的示例工程" tabindex="-1">可独立运行的示例工程 <a class="header-anchor" href="#可独立运行的示例工程" aria-label="Permalink to &quot;可独立运行的示例工程&quot;">​</a></h2><p>三个独立应用使用相同的 Runtime 配置方式。未设置模型服务时使用本地流式演示数据；配置密钥或代理地址后接入真实模型。工作台源码展示各宿主如何挂载 QuickAssist 并驱动聊天。</p><table tabindex="0"><thead><tr><th>技术栈</th><th>示例项目</th><th>工作台源码</th><th>开发访问地址</th></tr></thead><tbody><tr><td>原生 JS + Vite</td><td><a href="https://github.com/opentiny/tiny-robot/tree/demo/trchat-web-component-apps/examples/tr-chat-app-js" target="_blank" rel="noreferrer">项目目录</a></td><td><a href="https://github.com/opentiny/tiny-robot/blob/demo/trchat-web-component-apps/examples/tr-chat-app-js/src/pages/workspace-page.ts" target="_blank" rel="noreferrer">页面源码</a></td><td><code>http://127.0.0.1:4347/workspace</code></td></tr><tr><td>Angular 20</td><td><a href="https://github.com/opentiny/tiny-robot/tree/demo/trchat-web-component-apps/examples/tr-chat-app-angular" target="_blank" rel="noreferrer">项目目录</a></td><td><a href="https://github.com/opentiny/tiny-robot/blob/demo/trchat-web-component-apps/examples/tr-chat-app-angular/src/pages/workspace-page.component.ts" target="_blank" rel="noreferrer">页面源码</a></td><td><code>http://127.0.0.1:4348/workspace</code></td></tr><tr><td>React 19</td><td><a href="https://github.com/opentiny/tiny-robot/tree/demo/trchat-web-component-apps/examples/tr-chat-app-react" target="_blank" rel="noreferrer">项目目录</a></td><td><a href="https://github.com/opentiny/tiny-robot/blob/demo/trchat-web-component-apps/examples/tr-chat-app-react/src/pages/workspace-page.tsx" target="_blank" rel="noreferrer">页面源码</a></td><td><code>http://127.0.0.1:4349/workspace</code></td></tr><tr><td>Vue 3</td><td>文档内嵌示例</td><td>页面顶部的示例代码</td><td>当前页面</td></tr></tbody></table><h3 id="快速切换到真实大模型" tabindex="-1">快速切换到真实大模型 <a class="header-anchor" href="#快速切换到真实大模型" aria-label="Permalink to &quot;快速切换到真实大模型&quot;">​</a></h3><p>在任一示例目录中复制 <code>.env.example</code> 为 <code>.env</code>，填写至少一个服务密钥或自有后端代理地址，重启 <code>pnpm dev</code> 即可自动从「本地演示模式」切换为真实模型服务：</p><div class="language-env vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">env</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>VITE_DEEPSEEK_API_KEY=你的开发密钥</span></span>
<span class="line"><span># 或</span></span>
<span class="line"><span>VITE_ALIYUN_DASHSCOPE_KEY=你的开发密钥</span></span>
<span class="line"><span># 或配置免前端密钥的后端转发地址</span></span>
<span class="line"><span>VITE_DEEPSEEK_API_URL=/api/deepseek/chat/completions</span></span></code></pre></div><h2 id="相关文档" tabindex="-1">相关文档 <a class="header-anchor" href="#相关文档" aria-label="Permalink to &quot;相关文档&quot;">​</a></h2><ul><li><a href="/tiny-robot/latest/components/quick-assist.html">QuickAssist 智能帮助组件文档</a></li><li><a href="/tiny-robot/latest/web-component/">TrChat Web Component 使用指南</a></li><li><a href="/tiny-robot/latest/web-component/runtime.html">Runtime 创建与释放</a></li><li><a href="/tiny-robot/latest/web-component/customization.html">Web Component 内容定制</a></li></ul>`,31))])}}});export{f as __pageData,v as default};
