const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/chunks/QuickAssistTrChatDemo.CkyQvSPE.js","assets/chunks/framework.DzQ3WQwd.js","assets/chunks/index.BIZRUmRh.js","assets/chunks/theme.DZRolj4H.js","assets/chunks/index.CucJo_NK.js","assets/chunks/index.IdiEnivR.js"])))=>i.map(i=>d[i]);
import{A as d,_ as g,u as y,H as c,o as F,e as C,a4 as p,ah as o,ai as B,J as t,x as a,i as E,ak as A,q as s,g as n,s as u,r as D}from"./chunks/framework.DzQ3WQwd.js";import{L as m,N as x}from"./chunks/index.Bn6mIVG-.js";const b=`<template>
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
`,f={tabindex:"0"},v=["href"],q=["href"],_=["href"],P=JSON.parse('{"title":"QuickAssist 与 TrChat 联合实践","description":"","frontmatter":{"outline":[1,3]},"headers":[],"relativePath":"best-practices/quick-assist-with-tr-chat.md","filePath":"best-practices/quick-assist-with-tr-chat.md"}'),w={name:"best-practices/quick-assist-with-tr-chat.md"},S=Object.assign(w,{setup(T){const k=D(!0),h=u();d(async()=>{h.value=(await g(async()=>{const{default:e}=await import("./chunks/QuickAssistTrChatDemo.CkyQvSPE.js");return{default:e}},__vite__mapDeps([0,1,2,3,4,5]))).default});const{theme:l}=y();return(e,i)=>{const r=c("ClientOnly");return F(),C("div",null,[i[15]||(i[15]=p("",6)),o(t(a(m),null,null,512),[[B,k.value]]),t(r,null,{default:E(()=>[t(a(x),{title:"QuickAssist × tr-chat 联合工作台（Vue 3 内嵌示例）",description:"划词、点击指标卡片主动激活、上下文脱敏并驱动 tr-chat 流式回复。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%22QuickAssistTrChatDemo.vue%22%3A%7B%22filename%22%3A%22..%2F..%2Fdemos%2Fbest-practices%2Fquick-assist-tr-chat%2FQuickAssistTrChatDemo.vue%22%2C%22code%22%3A%22%3Ctemplate%3E%5Cn%20%20%3Cdiv%20class%3D%5C%22qa-trchat-demo%5C%22%3E%5Cn%20%20%20%20%3Cheader%20class%3D%5C%22qa-trchat-demo__bar%5C%22%3E%5Cn%20%20%20%20%20%20%3Cdiv%20class%3D%5C%22qa-trchat-demo__title%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%3Cstrong%3E%E4%BA%91%E8%BF%90%E7%BB%B4%E5%B7%A5%E4%BD%9C%E5%8F%B0%20%C2%B7%20QuickAssist%20%C3%97%20tr-chat%3C%2Fstrong%3E%5Cn%20%20%20%20%20%20%20%20%3Cspan%20class%3D%5C%22qa-trchat-demo__badge%5C%22%3E%E6%9C%AC%E5%9C%B0%E6%B5%81%E5%BC%8F%E6%A8%A1%E6%8B%9F%3C%2Fspan%3E%5Cn%20%20%20%20%20%20%3C%2Fdiv%3E%5Cn%20%20%20%20%20%20%3Cdiv%20class%3D%5C%22qa-trchat-demo__actions%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%3Cbutton%20type%3D%5C%22button%5C%22%20class%3D%5C%22qa-trchat-demo__btn%5C%22%20%40click%3D%5C%22panelOpen%20%3D%20!panelOpen%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%20%20%7B%7B%20panelOpen%20%3F%20'%E6%94%B6%E8%B5%B7%20AI%20%E5%8A%A9%E6%89%8B'%20%3A%20'%E5%B1%95%E5%BC%80%20AI%20%E5%8A%A9%E6%89%8B'%20%7D%7D%5Cn%20%20%20%20%20%20%20%20%3C%2Fbutton%3E%5Cn%20%20%20%20%20%20%3C%2Fdiv%3E%5Cn%20%20%20%20%3C%2Fheader%3E%5Cn%5Cn%20%20%20%20%3Cdiv%20class%3D%5C%22qa-trchat-demo__body%5C%22%20%3Aclass%3D%5C%22%7B%20'is-panel-open'%3A%20panelOpen%20%7D%5C%22%3E%5Cn%20%20%20%20%20%20%3Csection%20class%3D%5C%22qa-trchat-demo__workspace%5C%22%20aria-label%3D%5C%22%E4%B8%9A%E5%8A%A1%E5%B7%A5%E4%BD%9C%E5%8F%B0%E7%A4%BA%E4%BE%8B%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%3Cdiv%20class%3D%5C%22qa-trchat-demo__metrics%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3Carticle%20v-for%3D%5C%22metric%20in%20DEMO_METRICS%5C%22%20%3Akey%3D%5C%22metric.id%5C%22%20class%3D%5C%22qa-trchat-demo__metric%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%3Cdiv%20class%3D%5C%22qa-trchat-demo__metric-head%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%3Cspan%20class%3D%5C%22qa-trchat-demo__tag%5C%22%20%3Adata-level%3D%5C%22metric.level%5C%22%3E%7B%7B%20metric.status%20%7D%7D%3C%2Fspan%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%3Cbutton%20type%3D%5C%22button%5C%22%20class%3D%5C%22qa-trchat-demo__ask%5C%22%20%40click%3D%5C%22onAskMetric(%24event%2C%20metric)%5C%22%3E%E9%97%AE%20AI%3C%2Fbutton%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%3C%2Fdiv%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%3Ch4%3E%7B%7B%20metric.title%20%7D%7D%3C%2Fh4%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%3Cp%20class%3D%5C%22qa-trchat-demo__metric-value%5C%22%3E%7B%7B%20metric.value%20%7D%7D%3C%2Fp%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%3Cp%20class%3D%5C%22qa-trchat-demo__metric-desc%5C%22%3E%7B%7B%20metric.summary%20%7D%7D%3C%2Fp%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3C%2Farticle%3E%5Cn%20%20%20%20%20%20%20%20%3C%2Fdiv%3E%5Cn%5Cn%20%20%20%20%20%20%20%20%3Cdiv%20class%3D%5C%22qa-trchat-demo__docs%5C%22%20data-qa-docs-scope%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3Ch4%3E%E8%BF%90%E7%BB%B4%E8%A7%84%E8%8C%83%E6%AD%A3%E6%96%87%EF%BC%88%E6%AD%A3%E5%90%91%E5%88%92%E8%AF%8D%E8%A7%A6%E5%8F%91%20QuickAssist%EF%BC%89%3C%2Fh4%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3Cp%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%E8%AE%A1%E8%B4%B9%E6%A8%A1%E5%BC%8F%E5%86%B3%E5%AE%9A%E4%BA%86%E4%BA%91%E6%9C%8D%E5%8A%A1%E5%99%A8%E8%B5%84%E6%BA%90%E7%9A%84%E4%BB%98%E8%B4%B9%E6%96%B9%E5%BC%8F%EF%BC%9A%E5%8C%85%E5%B9%B4%E5%8C%85%E6%9C%88%E9%80%82%E5%90%88%E7%A8%B3%E5%AE%9A%E8%BF%90%E8%A1%8C%E7%9A%84%E6%A0%B8%E5%BF%83%E4%B8%9A%E5%8A%A1%EF%BC%8C%E6%8C%89%E9%9C%80%E8%AE%A1%E8%B4%B9%E9%80%82%E5%90%88%E5%BC%B9%E6%80%A7%E6%B3%A2%E5%8A%A8%E8%B4%9F%E8%BD%BD%EF%BC%9B%E7%AB%9E%E4%BB%B7%E8%AE%A1%E8%B4%B9%E5%88%A9%E7%94%A8%E9%97%B2%E7%BD%AE%E7%AE%97%E5%8A%9B%E9%99%8D%E4%BD%8E%E6%88%90%E6%9C%AC%EF%BC%8C%E4%BD%86%E5%AE%9E%E4%BE%8B%E5%8F%AF%E8%83%BD%E5%9B%A0%E8%B5%84%E6%BA%90%E4%BE%9B%E9%9C%80%E5%8F%98%E5%8C%96%E8%A2%AB%E5%9B%9E%E6%94%B6%E3%80%82%5Cn%20%20%20%20%20%20%20%20%20%20%3C%2Fp%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3Cp%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%E7%BD%91%E7%BB%9C%E5%AE%89%E5%85%A8%E7%BB%84%E7%94%A8%E4%BA%8E%E6%8E%A7%E5%88%B6%E5%85%A5%E7%AB%99%E4%B8%8E%E5%87%BA%E7%AB%99%E8%AE%BF%E9%97%AE%E8%A7%84%E5%88%99%E3%80%82%E7%94%9F%E4%BA%A7%E7%8E%AF%E5%A2%83%E5%BA%94%E9%81%B5%E5%BE%AA%E6%9C%80%E5%B0%8F%E6%9D%83%E9%99%90%E5%8E%9F%E5%88%99%EF%BC%8C%E9%81%BF%E5%85%8D%E5%AF%B9%E5%85%AC%E7%BD%91%E7%9B%B4%E6%8E%A5%E5%BC%80%E6%94%BE%E6%95%B0%E6%8D%AE%E5%BA%93%E6%88%96%E8%BF%90%E7%BB%B4%E7%AE%A1%E7%90%86%E7%AB%AF%E5%8F%A3%E3%80%82%5Cn%20%20%20%20%20%20%20%20%20%20%3C%2Fp%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3Cp%20class%3D%5C%22qa-trchat-demo__guard%5C%22%20data-sensitive%3D%5C%22true%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%E6%95%8F%E6%84%9F%E5%87%AD%E6%8D%AE%E5%8C%BA%EF%BC%88%E4%B8%8D%E8%A7%A6%E5%8F%91%E5%88%92%E8%AF%8D%EF%BC%89%EF%BC%9AtenantId%3D%7B%7B%20DEMO_TENANT_ID%20%7D%7D%EF%BC%8CaccessKey%3Dsk-demo-9f3a8c%5Cn%20%20%20%20%20%20%20%20%20%20%3C%2Fp%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3Cp%20class%3D%5C%22qa-trchat-demo__guard%5C%22%20data-ai-selection%3D%5C%22false%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%E5%8F%97%E6%8E%A7%E5%8F%AA%E8%AF%BB%E5%8C%BA%EF%BC%88%E9%80%9A%E8%BF%87%20data-ai-selection%3D%5C%22false%5C%22%20%E6%8E%92%E9%99%A4%E5%88%92%E8%AF%8D%EF%BC%89%E3%80%82%5Cn%20%20%20%20%20%20%20%20%20%20%3C%2Fp%3E%5Cn%20%20%20%20%20%20%20%20%3C%2Fdiv%3E%5Cn%5Cn%20%20%20%20%20%20%20%20%3Cdetails%20v-if%3D%5C%22latestContext%5C%22%20class%3D%5C%22qa-trchat-demo__inspector%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3Csummary%3E%E6%9F%A5%E7%9C%8B%E6%9C%80%E8%BF%91%E4%B8%80%E6%AC%A1%E4%BA%A4%E7%BB%99%20tr-chat%20%E7%9A%84%E8%84%B1%E6%95%8F%E4%B8%8A%E4%B8%8B%E6%96%87%E4%B8%8E%20Prompt%3C%2Fsummary%3E%5Cn%20%20%20%20%20%20%20%20%20%20%3Cpre%3E%7B%7B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20JSON.stringify(%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%7B%20query%3A%20latestContext.query%2C%20prompt%3A%20latestContext.prompt%2C%20context%3A%20latestContext.context%20%7D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20null%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%202%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20)%5Cn%20%20%20%20%20%20%20%20%20%20%7D%7D%3C%2Fpre%3E%5Cn%20%20%20%20%20%20%20%20%3C%2Fdetails%3E%5Cn%20%20%20%20%20%20%3C%2Fsection%3E%5Cn%5Cn%20%20%20%20%20%20%3Caside%20v-show%3D%5C%22panelOpen%5C%22%20class%3D%5C%22qa-trchat-demo__chat-panel%5C%22%20aria-label%3D%5C%22tr-chat%20%E5%AF%B9%E8%AF%9D%E9%9D%A2%E6%9D%BF%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%3Cdiv%20ref%3D%5C%22chatMountRef%5C%22%20class%3D%5C%22qa-trchat-demo__chat-mount%5C%22%3E%3C%2Fdiv%3E%5Cn%20%20%20%20%20%20%3C%2Faside%3E%5Cn%5Cn%20%20%20%20%20%20%3Cdiv%20v-if%3D%5C%22!panelOpen%5C%22%20class%3D%5C%22qa-trchat-demo__placeholder%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%3Cp%20class%3D%5C%22qa-trchat-demo__placeholder-title%5C%22%3Etr-chat%20%E5%AF%B9%E8%AF%9D%E9%9D%A2%E6%9D%BF%E5%B7%B2%E6%94%B6%E8%B5%B7%3C%2Fp%3E%5Cn%20%20%20%20%20%20%20%20%3Cp%20class%3D%5C%22qa-trchat-demo__placeholder-desc%5C%22%3E%5Cn%20%20%20%20%20%20%20%20%20%20%E5%9C%A8%E5%B7%A6%E4%BE%A7%E6%AD%A3%E6%96%87%E5%88%92%E8%AF%8D%E6%8F%90%E4%BA%A4%EF%BC%8C%E6%88%96%E7%82%B9%E5%87%BB%E6%8C%87%E6%A0%87%E5%8D%A1%E7%89%87%E7%9A%84%E3%80%8C%E9%97%AE%20AI%E3%80%8D%EF%BC%8C%E9%9D%A2%E6%9D%BF%E5%B0%86%E8%87%AA%E5%8A%A8%E5%B1%95%E5%BC%80%E5%B9%B6%E6%B5%81%E5%BC%8F%E5%9B%9E%E5%A4%8D%E3%80%82%5Cn%20%20%20%20%20%20%20%20%3C%2Fp%3E%5Cn%20%20%20%20%20%20%3C%2Fdiv%3E%5Cn%20%20%20%20%3C%2Fdiv%3E%5Cn%20%20%3C%2Fdiv%3E%5Cn%3C%2Ftemplate%3E%5Cn%5Cn%3Cscript%20setup%20lang%3D%5C%22ts%5C%22%3E%5Cnimport%20%7B%20nextTick%2C%20onBeforeUnmount%2C%20onMounted%2C%20ref%20%7D%20from%20'vue'%5Cnimport%20type%20%7B%20ChatRuntimeHandle%20%7D%20from%20'%40opentiny%2Ftiny-robot-chat'%5Cnimport%20type%20%7B%20TrChatHTMLElement%20%7D%20from%20'%40opentiny%2Ftiny-robot-chat%2Fexperimental'%5Cnimport%20'%40opentiny%2Ftiny-robot%2Fvanilla%2Fstyle.css'%5Cnimport%20'%40opentiny%2Ftiny-robot-chat%2Fexperimental%2Fweb-component.css'%5Cnimport%20%7B%5Cn%20%20DEMO_METRICS%2C%5Cn%20%20DEMO_TENANT_ID%2C%5Cn%20%20createQuickAssistTrChatBridge%2C%5Cn%20%20type%20AssistContextSummary%2C%5Cn%20%20type%20MetricItem%2C%5Cn%7D%20from%20'.%2Fbridge'%5Cnimport%20%7B%20createDemoChatRuntime%20%7D%20from%20'.%2Fmock-runtime'%5Cn%5Cnconst%20chatMountRef%20%3D%20ref%3CHTMLElement%20%7C%20null%3E(null)%5Cnconst%20panelOpen%20%3D%20ref(true)%5Cnconst%20latestContext%20%3D%20ref%3CAssistContextSummary%20%7C%20null%3E(null)%5Cn%5Cnlet%20chatElement%3A%20TrChatHTMLElement%20%7C%20null%20%3D%20null%5Cnlet%20ownedRuntime%3A%20ChatRuntimeHandle%20%7C%20undefined%5Cnlet%20bridge%3A%20Awaited%3CReturnType%3Ctypeof%20createQuickAssistTrChatBridge%3E%3E%20%7C%20undefined%5Cn%5Cnfunction%20renderContextBar(summary%3A%20AssistContextSummary%20%7C%20null)%20%7B%5Cn%20%20if%20(!chatElement)%20return%5Cn%20%20chatElement.renderers%20%3D%20summary%5Cn%20%20%20%20%3F%20%7B%5Cn%20%20%20%20%20%20%20%20'composer-before'%3A%20(_scope%2C%20%7B%20signal%20%7D)%20%3D%3E%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20const%20bar%20%3D%20document.createElement('div')%5Cn%20%20%20%20%20%20%20%20%20%20bar.className%20%3D%20'qa-trchat-demo__ctx-bar'%5Cn%20%20%20%20%20%20%20%20%20%20const%20label%20%3D%20document.createElement('span')%5Cn%20%20%20%20%20%20%20%20%20%20label.className%20%3D%20'qa-trchat-demo__ctx-text'%5Cn%20%20%20%20%20%20%20%20%20%20label.textContent%20%3D%20%60%E5%BC%95%E7%94%A8%EF%BC%9A%24%7Bsummary.selectedText%7D%EF%BC%88%E7%A7%9F%E6%88%B7%EF%BC%9A%24%7Bsummary.sanitizedTenant%7D%EF%BC%89%60%5Cn%20%20%20%20%20%20%20%20%20%20const%20clearBtn%20%3D%20document.createElement('button')%5Cn%20%20%20%20%20%20%20%20%20%20clearBtn.type%20%3D%20'button'%5Cn%20%20%20%20%20%20%20%20%20%20clearBtn.className%20%3D%20'qa-trchat-demo__ctx-clear'%5Cn%20%20%20%20%20%20%20%20%20%20clearBtn.textContent%20%3D%20'%E6%B8%85%E9%99%A4'%5Cn%20%20%20%20%20%20%20%20%20%20clearBtn.addEventListener('click'%2C%20()%20%3D%3E%20renderContextBar(null)%2C%20%7B%20signal%20%7D)%5Cn%20%20%20%20%20%20%20%20%20%20bar.append(label%2C%20clearBtn)%5Cn%20%20%20%20%20%20%20%20%20%20return%20bar%5Cn%20%20%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%7D%5Cn%20%20%20%20%3A%20%7B%7D%5Cn%7D%5Cn%5Cnfunction%20onAskMetric(event%3A%20MouseEvent%2C%20metric%3A%20MetricItem)%20%7B%5Cn%20%20const%20target%20%3D%20event.currentTarget%5Cn%20%20if%20(target%20instanceof%20Element)%20%7B%5Cn%20%20%20%20bridge%3F.activateMetric(target%2C%20metric)%5Cn%20%20%7D%5Cn%7D%5Cn%5CnonMounted(async%20()%20%3D%3E%20%7B%5Cn%20%20const%20%7B%20defineTrChatElements%20%7D%20%3D%20await%20import('%40opentiny%2Ftiny-robot-chat%2Fexperimental')%5Cn%20%20defineTrChatElements()%5Cn%5Cn%20%20ownedRuntime%20%3D%20createDemoChatRuntime()%5Cn%20%20const%20el%20%3D%20document.createElement('tr-chat')%20as%20TrChatHTMLElement%5Cn%20%20el.runtime%20%3D%20ownedRuntime.runtime%5Cn%20%20el.ui%20%3D%20%7B%5Cn%20%20%20%20history%3A%20false%2C%5Cn%20%20%20%20model%3A%20false%2C%5Cn%20%20%20%20mcp%3A%20false%2C%5Cn%20%20%20%20prompts%3A%20false%2C%5Cn%20%20%20%20welcome%3A%20%7B%5Cn%20%20%20%20%20%20title%3A%20'TinyRobot%20%E8%BF%90%E7%BB%B4%E5%8A%A9%E6%89%8B'%2C%5Cn%20%20%20%20%20%20description%3A%20'%E5%9C%A8%E5%B7%A6%E4%BE%A7%E5%88%92%E8%AF%8D%E6%88%96%E7%82%B9%E5%87%BB%E6%8C%87%E6%A0%87%E5%8D%A1%E7%9A%84%E3%80%8C%E9%97%AE%20AI%E3%80%8D%EF%BC%8C%E6%88%91%E4%BC%9A%E7%BB%93%E5%90%88%E8%84%B1%E6%95%8F%E4%B8%8A%E4%B8%8B%E6%96%87%E4%B8%BA%E4%BD%A0%E6%B5%81%E5%BC%8F%E8%A7%A3%E7%AD%94%E3%80%82'%2C%5Cn%20%20%20%20%7D%2C%5Cn%20%20%20%20layout%3A%20%7B%5Cn%20%20%20%20%20%20leftAside%3A%20false%2C%5Cn%20%20%20%20%20%20rightAside%3A%20false%2C%5Cn%20%20%20%20%20%20surface%3A%20%7B%20mode%3A%20'normal'%20%7D%2C%5Cn%20%20%20%20%20%20panelPadding%3A%200%2C%5Cn%20%20%20%20%20%20panelGap%3A%200%2C%5Cn%20%20%20%20%7D%2C%5Cn%20%20%20%20sender%3A%20%7B%5Cn%20%20%20%20%20%20mode%3A%20'multiple'%2C%5Cn%20%20%20%20%20%20placeholder%3A%20'%E4%B9%9F%E5%8F%AF%E4%BB%A5%E5%9C%A8%E8%BF%99%E9%87%8C%E7%BB%A7%E7%BB%AD%E5%A4%9A%E8%BD%AE%E8%BF%BD%E9%97%AE%E2%80%A6'%2C%5Cn%20%20%20%20%7D%2C%5Cn%20%20%7D%5Cn%20%20chatElement%20%3D%20el%5Cn%20%20chatMountRef.value%3F.replaceChildren(el)%5Cn%5Cn%20%20bridge%20%3D%20await%20createQuickAssistTrChatBridge(%7B%5Cn%20%20%20%20scopeSelector%3A%20'%5Bdata-qa-docs-scope%5D'%2C%5Cn%20%20%20%20openPanel%3A%20async%20()%20%3D%3E%20%7B%5Cn%20%20%20%20%20%20panelOpen.value%20%3D%20true%5Cn%20%20%20%20%20%20await%20nextTick()%5Cn%20%20%20%20%7D%2C%5Cn%20%20%20%20getChatElement%3A%20()%20%3D%3E%20chatElement%2C%5Cn%20%20%20%20getRuntime%3A%20()%20%3D%3E%20ownedRuntime%3F.runtime%2C%5Cn%20%20%20%20onContextChange%3A%20(summary)%20%3D%3E%20%7B%5Cn%20%20%20%20%20%20latestContext.value%20%3D%20summary%5Cn%20%20%20%20%20%20renderContextBar(summary)%5Cn%20%20%20%20%7D%2C%5Cn%20%20%7D)%5Cn%7D)%5Cn%5CnonBeforeUnmount(()%20%3D%3E%20%7B%5Cn%20%20bridge%3F.destroy()%5Cn%20%20chatElement%3F.remove()%5Cn%20%20chatElement%20%3D%20null%5Cn%20%20if%20(ownedRuntime)%20%7B%5Cn%20%20%20%20void%20ownedRuntime.dispose().catch(console.error)%5Cn%20%20%20%20ownedRuntime%20%3D%20undefined%5Cn%20%20%7D%5Cn%7D)%5Cn%3C%2Fscript%3E%5Cn%5Cn%3Cstyle%20scoped%3E%5Cn.qa-trchat-demo%20%7B%5Cn%20%20border%3A%201px%20solid%20var(--vp-c-divider%2C%20%23dfe3e8)%3B%5Cn%20%20border-radius%3A%2012px%3B%5Cn%20%20overflow%3A%20hidden%3B%5Cn%20%20background%3A%20var(--vp-c-bg%2C%20%23fff)%3B%5Cn%20%20color%3A%20var(--vp-c-text-1%2C%20%23213547)%3B%5Cn%7D%5Cn.qa-trchat-demo__bar%20%7B%5Cn%20%20display%3A%20flex%3B%5Cn%20%20align-items%3A%20center%3B%5Cn%20%20justify-content%3A%20space-between%3B%5Cn%20%20gap%3A%2012px%3B%5Cn%20%20padding%3A%2010px%2016px%3B%5Cn%20%20border-bottom%3A%201px%20solid%20var(--vp-c-divider%2C%20%23dfe3e8)%3B%5Cn%20%20background%3A%20var(--vp-c-bg-soft%2C%20%23f7f8fa)%3B%5Cn%7D%5Cn.qa-trchat-demo__title%20%7B%5Cn%20%20display%3A%20flex%3B%5Cn%20%20align-items%3A%20center%3B%5Cn%20%20gap%3A%208px%3B%5Cn%20%20font-size%3A%2014px%3B%5Cn%7D%5Cn.qa-trchat-demo__badge%20%7B%5Cn%20%20padding%3A%202px%208px%3B%5Cn%20%20border-radius%3A%20999px%3B%5Cn%20%20background%3A%20var(--vp-c-brand-soft%2C%20%23e8f2ff)%3B%5Cn%20%20color%3A%20var(--vp-c-brand-1%2C%20%231768ac)%3B%5Cn%20%20font-size%3A%2011px%3B%5Cn%7D%5Cn.qa-trchat-demo__btn%20%7B%5Cn%20%20padding%3A%204px%2010px%3B%5Cn%20%20border%3A%201px%20solid%20var(--vp-c-divider%2C%20%23cbd3dd)%3B%5Cn%20%20border-radius%3A%206px%3B%5Cn%20%20background%3A%20var(--vp-c-bg%2C%20%23fff)%3B%5Cn%20%20color%3A%20inherit%3B%5Cn%20%20font-size%3A%2012px%3B%5Cn%20%20cursor%3A%20pointer%3B%5Cn%7D%5Cn.qa-trchat-demo__body%20%7B%5Cn%20%20display%3A%20grid%3B%5Cn%20%20grid-template-columns%3A%20minmax(0%2C%201fr)%20minmax(300px%2C%20380px)%3B%5Cn%20%20height%3A%20540px%3B%5Cn%7D%5Cn.qa-trchat-demo__workspace%20%7B%5Cn%20%20min-width%3A%200%3B%5Cn%20%20overflow%3A%20auto%3B%5Cn%20%20padding%3A%2016px%3B%5Cn%20%20border-right%3A%201px%20solid%20var(--vp-c-divider%2C%20%23dfe3e8)%3B%5Cn%20%20display%3A%20flex%3B%5Cn%20%20flex-direction%3A%20column%3B%5Cn%20%20gap%3A%2014px%3B%5Cn%7D%5Cn.qa-trchat-demo__metrics%20%7B%5Cn%20%20display%3A%20grid%3B%5Cn%20%20grid-template-columns%3A%20repeat(2%2C%20minmax(0%2C%201fr))%3B%5Cn%20%20gap%3A%2010px%3B%5Cn%7D%5Cn.qa-trchat-demo__metric%20%7B%5Cn%20%20padding%3A%2012px%3B%5Cn%20%20border%3A%201px%20solid%20var(--vp-c-divider%2C%20%23dfe3e8)%3B%5Cn%20%20border-radius%3A%2010px%3B%5Cn%20%20background%3A%20var(--vp-c-bg-soft%2C%20%23fafbfc)%3B%5Cn%7D%5Cn.qa-trchat-demo__metric-head%20%7B%5Cn%20%20display%3A%20flex%3B%5Cn%20%20align-items%3A%20center%3B%5Cn%20%20justify-content%3A%20space-between%3B%5Cn%20%20gap%3A%206px%3B%5Cn%7D%5Cn.qa-trchat-demo__tag%20%7B%5Cn%20%20padding%3A%201px%206px%3B%5Cn%20%20border-radius%3A%204px%3B%5Cn%20%20font-size%3A%2011px%3B%5Cn%20%20font-weight%3A%20500%3B%5Cn%7D%5Cn.qa-trchat-demo__tag%5Bdata-level%3D'alert'%5D%20%7B%5Cn%20%20background%3A%20%23ffece8%3B%5Cn%20%20color%3A%20%23cb2634%3B%5Cn%7D%5Cn.qa-trchat-demo__tag%5Bdata-level%3D'warning'%5D%20%7B%5Cn%20%20background%3A%20%23fff7e8%3B%5Cn%20%20color%3A%20%23d25f00%3B%5Cn%7D%5Cn.qa-trchat-demo__ask%20%7B%5Cn%20%20padding%3A%202px%208px%3B%5Cn%20%20border%3A%201px%20solid%20var(--vp-c-brand-1%2C%20%233b64d9)%3B%5Cn%20%20border-radius%3A%20999px%3B%5Cn%20%20background%3A%20transparent%3B%5Cn%20%20color%3A%20var(--vp-c-brand-1%2C%20%233b64d9)%3B%5Cn%20%20font-size%3A%2012px%3B%5Cn%20%20cursor%3A%20pointer%3B%5Cn%7D%5Cn.qa-trchat-demo__metric%20h4%20%7B%5Cn%20%20margin%3A%206px%200%202px%3B%5Cn%20%20font-size%3A%2013px%3B%5Cn%7D%5Cn.qa-trchat-demo__metric-value%20%7B%5Cn%20%20margin%3A%200%3B%5Cn%20%20font-size%3A%2020px%3B%5Cn%20%20font-weight%3A%20700%3B%5Cn%7D%5Cn.qa-trchat-demo__metric-desc%20%7B%5Cn%20%20margin%3A%204px%200%200%3B%5Cn%20%20font-size%3A%2012px%3B%5Cn%20%20color%3A%20var(--vp-c-text-2%2C%20%23697586)%3B%5Cn%20%20line-height%3A%201.5%3B%5Cn%7D%5Cn.qa-trchat-demo__docs%20h4%20%7B%5Cn%20%20margin%3A%200%200%208px%3B%5Cn%20%20font-size%3A%2014px%3B%5Cn%7D%5Cn.qa-trchat-demo__docs%20p%20%7B%5Cn%20%20margin%3A%200%200%2010px%3B%5Cn%20%20font-size%3A%2013px%3B%5Cn%20%20line-height%3A%201.7%3B%5Cn%7D%5Cn.qa-trchat-demo__guard%20%7B%5Cn%20%20padding%3A%207px%2010px%3B%5Cn%20%20border-radius%3A%206px%3B%5Cn%20%20background%3A%20var(--vp-c-warning-soft%2C%20%23fff4e5)%3B%5Cn%20%20color%3A%20var(--vp-c-warning-1%2C%20%23744c12)%3B%5Cn%20%20font-size%3A%2012px%3B%5Cn%7D%5Cn.qa-trchat-demo__inspector%20%7B%5Cn%20%20font-size%3A%2012px%3B%5Cn%20%20border%3A%201px%20solid%20var(--vp-c-divider%2C%20%23dfe3e8)%3B%5Cn%20%20border-radius%3A%208px%3B%5Cn%20%20padding%3A%208px%2010px%3B%5Cn%7D%5Cn.qa-trchat-demo__inspector%20pre%20%7B%5Cn%20%20margin%3A%208px%200%200%3B%5Cn%20%20max-height%3A%20140px%3B%5Cn%20%20overflow%3A%20auto%3B%5Cn%20%20white-space%3A%20pre-wrap%3B%5Cn%20%20overflow-wrap%3A%20anywhere%3B%5Cn%20%20font-size%3A%2011px%3B%5Cn%7D%5Cn.qa-trchat-demo__chat-panel%20%7B%5Cn%20%20min-width%3A%200%3B%5Cn%20%20min-height%3A%200%3B%5Cn%20%20height%3A%20100%25%3B%5Cn%20%20overflow%3A%20hidden%3B%5Cn%7D%5Cn.qa-trchat-demo__chat-mount%2C%5Cn.qa-trchat-demo__chat-mount%20%3Adeep(tr-chat)%20%7B%5Cn%20%20display%3A%20block%3B%5Cn%20%20width%3A%20100%25%3B%5Cn%20%20height%3A%20100%25%3B%5Cn%20%20--tr-layout-height%3A%20100%25%3B%5Cn%7D%5Cn.qa-trchat-demo__placeholder%20%7B%5Cn%20%20display%3A%20flex%3B%5Cn%20%20flex-direction%3A%20column%3B%5Cn%20%20justify-content%3A%20center%3B%5Cn%20%20align-items%3A%20center%3B%5Cn%20%20padding%3A%2024px%3B%5Cn%20%20text-align%3A%20center%3B%5Cn%20%20background%3A%20var(--vp-c-bg-soft%2C%20%23fafbfc)%3B%5Cn%7D%5Cn.qa-trchat-demo__placeholder-title%20%7B%5Cn%20%20margin%3A%200%200%206px%3B%5Cn%20%20font-weight%3A%20600%3B%5Cn%20%20font-size%3A%2014px%3B%5Cn%7D%5Cn.qa-trchat-demo__placeholder-desc%20%7B%5Cn%20%20margin%3A%200%3B%5Cn%20%20max-width%3A%2024ch%3B%5Cn%20%20font-size%3A%2012px%3B%5Cn%20%20color%3A%20var(--vp-c-text-2%2C%20%23697586)%3B%5Cn%7D%5Cn%3Adeep(.qa-trchat-demo__ctx-bar)%20%7B%5Cn%20%20display%3A%20flex%3B%5Cn%20%20align-items%3A%20center%3B%5Cn%20%20justify-content%3A%20space-between%3B%5Cn%20%20gap%3A%208px%3B%5Cn%20%20padding%3A%206px%2010px%3B%5Cn%20%20border-bottom%3A%201px%20solid%20var(--vp-c-divider%2C%20%23e3e8f1)%3B%5Cn%20%20background%3A%20var(--vp-c-brand-soft%2C%20%23f2f5ff)%3B%5Cn%20%20font-size%3A%2012px%3B%5Cn%7D%5Cn%3Adeep(.qa-trchat-demo__ctx-text)%20%7B%5Cn%20%20min-width%3A%200%3B%5Cn%20%20overflow%3A%20hidden%3B%5Cn%20%20text-overflow%3A%20ellipsis%3B%5Cn%20%20white-space%3A%20nowrap%3B%5Cn%7D%5Cn%3Adeep(.qa-trchat-demo__ctx-clear)%20%7B%5Cn%20%20flex%3A%20none%3B%5Cn%20%20padding%3A%202px%206px%3B%5Cn%20%20border%3A%201px%20solid%20var(--vp-c-divider%2C%20%23cbd3dd)%3B%5Cn%20%20border-radius%3A%204px%3B%5Cn%20%20background%3A%20var(--vp-c-bg%2C%20%23fff)%3B%5Cn%20%20font-size%3A%2011px%3B%5Cn%20%20cursor%3A%20pointer%3B%5Cn%7D%5Cn%40media%20(max-width%3A%20820px)%20%7B%5Cn%20%20.qa-trchat-demo__body%20%7B%5Cn%20%20%20%20grid-template-columns%3A%201fr%3B%5Cn%20%20%20%20grid-template-rows%3A%20minmax(0%2C%201fr)%20minmax(320px%2C%201fr)%3B%5Cn%20%20%20%20height%3A%20780px%3B%5Cn%20%20%7D%5Cn%20%20.qa-trchat-demo__workspace%20%7B%5Cn%20%20%20%20border-right%3A%200%3B%5Cn%20%20%20%20border-bottom%3A%201px%20solid%20var(--vp-c-divider%2C%20%23dfe3e8)%3B%5Cn%20%20%7D%5Cn%20%20.qa-trchat-demo__metrics%20%7B%5Cn%20%20%20%20grid-template-columns%3A%201fr%3B%5Cn%20%20%7D%5Cn%7D%5Cn%3C%2Fstyle%3E%5Cn%22%7D%2C%22bridge.ts%22%3A%7B%22filename%22%3A%22..%2F..%2Fdemos%2Fbest-practices%2Fquick-assist-tr-chat%2Fbridge.ts%22%2C%22code%22%3A%22import%20type%20%7B%5Cn%20%20AIRequest%2C%5Cn%20%20BuildPromptInput%2C%5Cn%20%20QuickAssistContext%2C%5Cn%20%20QuickAssistInstance%2C%5Cn%20%20Suggestion%2C%5Cn%7D%20from%20'%40opentiny%2Ftiny-robot%2Fvanilla'%5Cnimport%20type%20%7B%20ChatRuntime%20%7D%20from%20'%40opentiny%2Ftiny-robot-chat'%5Cnimport%20type%20%7B%20TrChatHTMLElement%20%7D%20from%20'%40opentiny%2Ftiny-robot-chat%2Fexperimental'%5Cn%5Cnexport%20const%20DEMO_TENANT_ID%20%3D%20'tenant-demo-4812'%5Cn%5Cnexport%20interface%20MetricItem%20%7B%5Cn%20%20id%3A%20string%5Cn%20%20title%3A%20string%5Cn%20%20value%3A%20string%5Cn%20%20status%3A%20string%5Cn%20%20level%3A%20'alert'%20%7C%20'warning'%5Cn%20%20summary%3A%20string%5Cn%20%20suggestions%3A%20Suggestion%5B%5D%5Cn%7D%5Cn%5Cnexport%20const%20DEMO_METRICS%3A%20readonly%20MetricItem%5B%5D%20%3D%20%5B%5Cn%20%20%7B%5Cn%20%20%20%20id%3A%20'ecs-cpu'%2C%5Cn%20%20%20%20title%3A%20'ECS%20%E9%9B%86%E7%BE%A4%20CPU%20%E4%BD%BF%E7%94%A8%E7%8E%87'%2C%5Cn%20%20%20%20value%3A%20'94%25'%2C%5Cn%20%20%20%20status%3A%20'%E5%91%8A%E8%AD%A6'%2C%5Cn%20%20%20%20level%3A%20'alert'%2C%5Cn%20%20%20%20summary%3A%20'%E5%8D%8E%E4%B8%9C%E6%A0%B8%E5%BF%83%E9%9B%86%E7%BE%A4%E8%BF%91%2015%20%E5%88%86%E9%92%9F%20CPU%20%E6%8C%81%E7%BB%AD%E9%AB%98%E4%BA%8E%2090%25%EF%BC%8C%E5%AD%98%E5%9C%A8%E6%8E%92%E9%98%9F%E9%A3%8E%E9%99%A9%E3%80%82'%2C%5Cn%20%20%20%20suggestions%3A%20%5B%5Cn%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20id%3A%20'cpu-root-cause'%2C%5Cn%20%20%20%20%20%20%20%20label%3A%20'%E5%88%86%E6%9E%90%20CPU%20%E9%A3%99%E5%8D%87%E6%8E%92%E6%9F%A5%E6%AD%A5%E9%AA%A4'%2C%5Cn%20%20%20%20%20%20%20%20prompt%3A%20'ECS%20%E9%9B%86%E7%BE%A4%20CPU%20%E4%BD%BF%E7%94%A8%E7%8E%87%E8%BE%BE%E5%88%B0%2094%25%EF%BC%8C%E8%AF%B7%E7%BB%99%E5%87%BA%E6%8C%89%E4%BC%98%E5%85%88%E7%BA%A7%E6%8E%92%E5%BA%8F%E7%9A%84%E6%8E%92%E6%9F%A5%E6%AD%A5%E9%AA%A4%E4%B8%8E%E6%AD%A2%E8%A1%80%E5%BB%BA%E8%AE%AE%E3%80%82'%2C%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20id%3A%20'cpu-scale'%2C%5Cn%20%20%20%20%20%20%20%20label%3A%20'%E7%BB%99%E5%87%BA%E5%BC%B9%E6%80%A7%E6%89%A9%E5%AE%B9%E9%98%88%E5%80%BC%E5%BB%BA%E8%AE%AE'%2C%5Cn%20%20%20%20%20%20%20%20prompt%3A%20'%E9%92%88%E5%AF%B9%20CPU%20%E4%BD%BF%E7%94%A8%E7%8E%87%2094%25%20%E7%9A%84%E5%9C%BA%E6%99%AF%EF%BC%8C%E5%BA%94%E8%AF%A5%E5%A6%82%E4%BD%95%E9%85%8D%E7%BD%AE%E5%90%88%E7%90%86%E7%9A%84%E5%BC%B9%E6%80%A7%E4%BC%B8%E7%BC%A9%E8%A7%84%E5%88%99%EF%BC%9F'%2C%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%5D%2C%5Cn%20%20%7D%2C%5Cn%20%20%7B%5Cn%20%20%20%20id%3A%20'gateway-5xx'%2C%5Cn%20%20%20%20title%3A%20'%E7%BD%91%E5%85%B3%205xx%20%E9%94%99%E8%AF%AF%E7%8E%87'%2C%5Cn%20%20%20%20value%3A%20'2.4%25'%2C%5Cn%20%20%20%20status%3A%20'%E5%BC%82%E5%B8%B8'%2C%5Cn%20%20%20%20level%3A%20'warning'%2C%5Cn%20%20%20%20summary%3A%20'API%20%E7%BD%91%E5%85%B3%20502%2F504%20%E5%8D%A0%E6%AF%94%E4%B8%8A%E5%8D%87%EF%BC%8C%E9%9B%86%E4%B8%AD%E5%9C%A8%E8%AE%A2%E5%8D%95%E6%9F%A5%E8%AF%A2%E4%B8%8A%E6%B8%B8%E6%9C%8D%E5%8A%A1%E3%80%82'%2C%5Cn%20%20%20%20suggestions%3A%20%5B%5Cn%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20id%3A%20'gateway-triage'%2C%5Cn%20%20%20%20%20%20%20%20label%3A%20'%E7%94%9F%E6%88%90%E7%BD%91%E5%85%B3%205xx%20%E5%88%86%E5%B1%82%E6%8E%92%E6%9F%A5%E6%B8%85%E5%8D%95'%2C%5Cn%20%20%20%20%20%20%20%20prompt%3A%20'API%20%E7%BD%91%E5%85%B3%205xx%20%E9%94%99%E8%AF%AF%E7%8E%87%E5%8D%87%E8%87%B3%202.4%25%EF%BC%8C%E8%AF%B7%E6%8F%90%E4%BE%9B%E4%BB%8E%E5%85%A5%E5%8F%A3%E5%88%B0%E4%B8%8A%E6%B8%B8%E6%9C%8D%E5%8A%A1%E7%9A%84%E5%88%86%E5%B1%82%E6%8E%92%E6%9F%A5%E6%B8%85%E5%8D%95%E3%80%82'%2C%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20id%3A%20'gateway-degrade'%2C%5Cn%20%20%20%20%20%20%20%20label%3A%20'%E7%BB%99%E5%87%BA%E7%86%94%E6%96%AD%E4%B8%8E%E9%99%8D%E7%BA%A7%E7%AD%96%E7%95%A5'%2C%5Cn%20%20%20%20%20%20%20%20prompt%3A%20'%E4%B8%8A%E6%B8%B8%E6%9C%8D%E5%8A%A1%E5%BC%82%E5%B8%B8%E8%A7%A6%E5%8F%91%E7%BD%91%E5%85%B3%205xx%20%E6%97%B6%EF%BC%8C%E6%8E%A8%E8%8D%90%E9%85%8D%E7%BD%AE%E5%93%AA%E4%BA%9B%E7%86%94%E6%96%AD%E4%B8%8E%E8%B6%85%E6%97%B6%E7%AD%96%E7%95%A5%EF%BC%9F'%2C%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%5D%2C%5Cn%20%20%7D%2C%5Cn%5D%5Cn%5Cnexport%20interface%20AssistContextSummary%20%7B%5Cn%20%20source%3A%20string%5Cn%20%20selectedText%3A%20string%5Cn%20%20query%3A%20string%5Cn%20%20sanitizedTenant%3A%20string%5Cn%20%20prompt%3A%20string%5Cn%20%20context%3A%20QuickAssistContext%5Cn%7D%5Cn%5Cnconst%20SENSITIVE_PATTERN%20%3D%20%2F(tenant-%5Ba-z0-9-%5D%2B%7Csk-%5Ba-z0-9-%5D%2B)%2Fgi%5Cn%5Cnexport%20function%20sanitizeText(value%3A%20string)%3A%20string%20%7B%5Cn%20%20return%20value.replace(SENSITIVE_PATTERN%2C%20'%5B%E5%B7%B2%E8%84%B1%E6%95%8F%5D')%5Cn%7D%5Cn%5Cnexport%20function%20sanitizeContext(context%3A%20QuickAssistContext)%3A%20QuickAssistContext%20%7B%5Cn%20%20const%20businessContext%20%3D%20context.businessContext%5Cn%20%20%20%20%3F%20Object.fromEntries(%5Cn%20%20%20%20%20%20%20%20Object.entries(context.businessContext).map((%5Bkey%2C%20value%5D)%20%3D%3E%20%5B%5Cn%20%20%20%20%20%20%20%20%20%20key%2C%5Cn%20%20%20%20%20%20%20%20%20%20typeof%20value%20%3D%3D%3D%20'string'%20%3F%20sanitizeText(value)%20%3A%20value%2C%5Cn%20%20%20%20%20%20%20%20%5D)%2C%5Cn%20%20%20%20%20%20)%5Cn%20%20%20%20%3A%20undefined%5Cn%5Cn%20%20return%20%7B%5Cn%20%20%20%20...context%2C%5Cn%20%20%20%20text%3A%20sanitizeText(context.text)%2C%5Cn%20%20%20%20selection%3A%20context.selection%20%3F%20%7B%20text%3A%20sanitizeText(context.selection.text)%20%7D%20%3A%20undefined%2C%5Cn%20%20%20%20nearbyText%3A%20typeof%20context.nearbyText%20%3D%3D%3D%20'string'%20%3F%20sanitizeText(context.nearbyText)%20%3A%20undefined%2C%5Cn%20%20%20%20businessContext%2C%5Cn%20%20%7D%5Cn%7D%5Cn%5Cnexport%20function%20buildDemoPrompt(%7B%20query%2C%20context%2C%20suggestion%20%7D%3A%20BuildPromptInput)%3A%20string%20%7B%5Cn%20%20const%20basePrompt%20%3D%20sanitizeText((suggestion%3F.prompt%20%3F%3F%20query).trim())%5Cn%20%20const%20selected%20%3D%20sanitizeText(context.text.trim())%5Cn%20%20const%20moduleName%20%3D%5Cn%20%20%20%20typeof%20context.businessContext%3F.module%20%3D%3D%3D%20'string'%20%3F%20context.businessContext.module%20%3A%20'%E4%BA%91%E8%BF%90%E7%BB%B4%E5%B7%A5%E4%BD%9C%E5%8F%B0'%5Cn%20%20const%20tenant%20%3D%20typeof%20context.businessContext%3F.tenantId%20%3D%3D%3D%20'string'%20%3F%20context.businessContext.tenantId%20%3A%20'%5B%E5%B7%B2%E8%84%B1%E6%95%8F%5D'%5Cn%5Cn%20%20const%20lines%20%3D%20%5B%60%5B%E4%B8%8A%E4%B8%8B%E6%96%87%5D%20%E6%A8%A1%E5%9D%97%EF%BC%9A%24%7BmoduleName%7D%EF%BD%9C%E7%A7%9F%E6%88%B7%EF%BC%9A%24%7Btenant%7D%60%5D%5Cn%20%20if%20(selected%20%26%26%20!basePrompt.includes(selected))%20%7B%5Cn%20%20%20%20lines.push(%60%5B%E9%80%89%E4%B8%AD%E5%86%85%E5%AE%B9%5D%20%24%7Bselected%7D%60)%5Cn%20%20%7D%5Cn%20%20lines.push(%60%5B%E6%8F%90%E9%97%AE%5D%20%24%7BbasePrompt%7D%60)%5Cn%20%20return%20lines.join('%5C%5Cn')%5Cn%7D%5Cn%5Cnasync%20function%20waitForChatElement(getChatElement%3A%20()%20%3D%3E%20TrChatHTMLElement%20%7C%20null)%3A%20Promise%3CTrChatHTMLElement%3E%20%7B%5Cn%20%20const%20existing%20%3D%20getChatElement()%5Cn%20%20if%20(existing)%20return%20existing%5Cn%20%20for%20(let%20i%20%3D%200%3B%20i%20%3C%2020%3B%20i%2B%2B)%20%7B%5Cn%20%20%20%20await%20new%20Promise%3Cvoid%3E((resolve)%20%3D%3E%20requestAnimationFrame(()%20%3D%3E%20resolve()))%5Cn%20%20%20%20const%20el%20%3D%20getChatElement()%5Cn%20%20%20%20if%20(el)%20return%20el%5Cn%20%20%7D%5Cn%20%20throw%20new%20Error('%E6%9C%AA%E6%89%BE%E5%88%B0%E5%B7%B2%E6%8C%82%E8%BD%BD%E7%9A%84%20tr-chat%20%E5%85%83%E7%B4%A0')%5Cn%7D%5Cn%5Cnexport%20interface%20CreateBridgeParams%20%7B%5Cn%20%20scopeSelector%3A%20string%5Cn%20%20openPanel%3A%20()%20%3D%3E%20void%20%7C%20Promise%3Cvoid%3E%5Cn%20%20getChatElement%3A%20()%20%3D%3E%20TrChatHTMLElement%20%7C%20null%5Cn%20%20getRuntime%3A%20()%20%3D%3E%20ChatRuntime%20%7C%20undefined%5Cn%20%20onContextChange%3A%20(summary%3A%20AssistContextSummary)%20%3D%3E%20void%5Cn%7D%5Cn%5Cnexport%20async%20function%20createQuickAssistTrChatBridge(params%3A%20CreateBridgeParams)%3A%20Promise%3C%7B%5Cn%20%20quickAssist%3A%20QuickAssistInstance%5Cn%20%20activateMetric%3A%20(anchor%3A%20Element%2C%20metric%3A%20MetricItem)%20%3D%3E%20void%5Cn%20%20destroy%3A%20()%20%3D%3E%20void%5Cn%7D%3E%20%7B%5Cn%20%20const%20%5B%7B%20createQuickAssist%20%7D%2C%20%7B%20whenTrChatReady%20%7D%5D%20%3D%20await%20Promise.all(%5B%5Cn%20%20%20%20import('%40opentiny%2Ftiny-robot%2Fvanilla')%2C%5Cn%20%20%20%20import('%40opentiny%2Ftiny-robot-chat%2Fexperimental')%2C%5Cn%20%20%5D)%5Cn%5Cn%20%20const%20quickAssist%20%3D%20createQuickAssist(%7B%5Cn%20%20%20%20include%3A%20%5Bparams.scopeSelector%5D%2C%5Cn%20%20%20%20exclude%3A%20%5B'tr-chat'%2C%20'tr-chat-ui'%2C%20'%5Bdata-sensitive%5D'%2C%20'%5Bdata-ai-selection%3D%5C%22false%5C%22%5D'%5D%2C%5Cn%20%20%20%20selection%3A%20%7B%20maxTextLength%3A%20260%20%7D%2C%5Cn%20%20%20%20trigger%3A%20%7B%20label%3A%20'%E6%99%BA%E8%83%BD%E5%B8%AE%E5%8A%A9'%2C%20placement%3A%20'bottom-end'%20%7D%2C%5Cn%20%20%20%20input%3A%20%7B%20placeholder%3A%20'%E8%BE%93%E5%85%A5%E9%97%AE%E9%A2%98%EF%BC%8C%E8%87%AA%E5%8A%A8%E5%8F%91%E9%80%81%E5%88%B0%E5%8F%B3%E4%BE%A7%20tr-chat%E2%80%A6'%2C%20maxRows%3A%203%20%7D%2C%5Cn%20%20%20%20getContext%3A%20()%20%3D%3E%20(%7B%5Cn%20%20%20%20%20%20product%3A%20'TinyRobot%20%E4%BA%91%E8%BF%90%E7%BB%B4%E5%B7%A5%E4%BD%9C%E5%8F%B0'%2C%5Cn%20%20%20%20%20%20module%3A%20'%E4%BA%91%E4%B8%BB%E6%9C%BA%E4%B8%8E%E5%AE%89%E5%85%A8%E7%BB%84%E6%8E%A7%E5%88%B6%E5%8F%B0'%2C%5Cn%20%20%20%20%20%20tenantId%3A%20DEMO_TENANT_ID%2C%5Cn%20%20%20%20%7D)%2C%5Cn%20%20%20%20sanitizeContext%2C%5Cn%20%20%20%20suggestions%3A%20%5B%5Cn%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20id%3A%20'explain'%2C%5Cn%20%20%20%20%20%20%20%20getLabel%3A%20(ctx)%20%3D%3E%20%60%E8%A7%A3%E9%87%8A%E3%80%8C%24%7Bctx.text.slice(0%2C%2014)%7D%24%7Bctx.text.length%20%3E%2014%20%3F%20'%E2%80%A6'%20%3A%20''%7D%E3%80%8D%60%2C%5Cn%20%20%20%20%20%20%20%20getPrompt%3A%20(ctx)%20%3D%3E%20%60%E8%AF%B7%E7%BB%93%E5%90%88%E4%BA%91%E8%BF%90%E7%BB%B4%E5%B7%A5%E4%BD%9C%E5%8F%B0%E5%9C%BA%E6%99%AF%EF%BC%8C%E8%A7%A3%E9%87%8A%E3%80%8C%24%7Bctx.text%7D%E3%80%8D%E7%9A%84%E6%A0%B8%E5%BF%83%E8%A6%81%E7%82%B9%E4%B8%8E%E6%B3%A8%E6%84%8F%E4%BA%8B%E9%A1%B9%E3%80%82%60%2C%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20id%3A%20'checklist'%2C%5Cn%20%20%20%20%20%20%20%20getLabel%3A%20()%20%3D%3E%20'%E7%94%9F%E6%88%90%E6%8E%92%E6%9F%A5%E6%B8%85%E5%8D%95'%2C%5Cn%20%20%20%20%20%20%20%20getPrompt%3A%20(ctx)%20%3D%3E%20%60%E5%9B%B4%E7%BB%95%E3%80%8C%24%7Bctx.text%7D%E3%80%8D%EF%BC%8C%E7%BB%99%E5%87%BA%E5%8F%AF%E6%89%A7%E8%A1%8C%E7%9A%84%E6%A3%80%E6%9F%A5%E4%B8%8E%E6%93%8D%E4%BD%9C%E6%AD%A5%E9%AA%A4%E3%80%82%60%2C%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%5D%2C%5Cn%20%20%20%20buildPrompt%3A%20buildDemoPrompt%2C%5Cn%20%20%20%20adapter%3A%20%7B%5Cn%20%20%20%20%20%20submit%3A%20async%20(request%3A%20AIRequest)%20%3D%3E%20%7B%5Cn%20%20%20%20%20%20%20%20params.onContextChange(%7B%5Cn%20%20%20%20%20%20%20%20%20%20source%3A%20request.source%2C%5Cn%20%20%20%20%20%20%20%20%20%20selectedText%3A%20request.context.text%2C%5Cn%20%20%20%20%20%20%20%20%20%20query%3A%20request.query%2C%5Cn%20%20%20%20%20%20%20%20%20%20sanitizedTenant%3A%5Cn%20%20%20%20%20%20%20%20%20%20%20%20typeof%20request.context.businessContext%3F.tenantId%20%3D%3D%3D%20'string'%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%3F%20request.context.businessContext.tenantId%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%3A%20'%5B%E5%B7%B2%E8%84%B1%E6%95%8F%5D'%2C%5Cn%20%20%20%20%20%20%20%20%20%20prompt%3A%20request.prompt%2C%5Cn%20%20%20%20%20%20%20%20%20%20context%3A%20request.context%2C%5Cn%20%20%20%20%20%20%20%20%7D)%5Cn%5Cn%20%20%20%20%20%20%20%20await%20params.openPanel()%5Cn%20%20%20%20%20%20%20%20const%20chatEl%20%3D%20await%20waitForChatElement(params.getChatElement)%5Cn%20%20%20%20%20%20%20%20await%20whenTrChatReady(chatEl)%5Cn%5Cn%20%20%20%20%20%20%20%20const%20runtime%20%3D%20params.getRuntime()%20%3F%3F%20chatEl.runtime%5Cn%20%20%20%20%20%20%20%20if%20(runtime%3F.activeConversation.value%3F.requestState%20%3D%3D%3D%20'processing')%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20await%20runtime.actions.abort%3F.()%5Cn%20%20%20%20%20%20%20%20%7D%5Cn%5Cn%20%20%20%20%20%20%20%20const%20accepted%20%3D%20await%20chatEl.send(%7B%20text%3A%20request.prompt%20%7D)%5Cn%20%20%20%20%20%20%20%20if%20(!accepted)%20throw%20new%20Error('tr-chat%20%E6%9C%AA%E6%8E%A5%E5%8F%97%E6%9C%AC%E6%AC%A1%E5%8F%91%E9%80%81%E8%AF%B7%E6%B1%82')%5Cn%20%20%20%20%20%20%20%20void%20chatEl.focusInput()%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%7D%2C%5Cn%20%20%7D)%5Cn%5Cn%20%20return%20%7B%5Cn%20%20%20%20quickAssist%2C%5Cn%20%20%20%20activateMetric(anchor%2C%20metric)%20%7B%5Cn%20%20%20%20%20%20quickAssist.activate(%7B%5Cn%20%20%20%20%20%20%20%20source%3A%20'metric-card'%2C%5Cn%20%20%20%20%20%20%20%20text%3A%20%60%24%7Bmetric.title%7D%EF%BC%9A%24%7Bmetric.value%7D%EF%BC%88%24%7Bmetric.summary%7D%EF%BC%89%60%2C%5Cn%20%20%20%20%20%20%20%20anchor%2C%5Cn%20%20%20%20%20%20%20%20open%3A%20'popover'%2C%5Cn%20%20%20%20%20%20%20%20suggestions%3A%20metric.suggestions%2C%5Cn%20%20%20%20%20%20%7D)%5Cn%20%20%20%20%7D%2C%5Cn%20%20%20%20destroy%3A%20()%20%3D%3E%20quickAssist.destroy()%2C%5Cn%20%20%7D%5Cn%7D%5Cn%22%7D%2C%22mock-runtime.ts%22%3A%7B%22filename%22%3A%22..%2F..%2Fdemos%2Fbest-practices%2Fquick-assist-tr-chat%2Fmock-runtime.ts%22%2C%22code%22%3A%22import%20%7B%20createChatRuntime%2C%20type%20ChatRuntimeHandle%20%7D%20from%20'%40opentiny%2Ftiny-robot-chat'%5Cnimport%20type%20%7B%20ChatCompletion%2C%20MessageRequestBody%20%7D%20from%20'%40opentiny%2Ftiny-robot-kit'%5Cn%5Cnfunction%20lastUserText(requestBody%3A%20MessageRequestBody)%3A%20string%20%7B%5Cn%20%20const%20messages%20%3D%20requestBody.messages%20%3F%3F%20%5B%5D%5Cn%20%20for%20(let%20i%20%3D%20messages.length%20-%201%3B%20i%20%3E%3D%200%3B%20i--)%20%7B%5Cn%20%20%20%20const%20message%20%3D%20messages%5Bi%5D%5Cn%20%20%20%20if%20(message.role%20!%3D%3D%20'user')%20continue%5Cn%20%20%20%20if%20(typeof%20message.content%20%3D%3D%3D%20'string')%20return%20message.content%5Cn%20%20%7D%5Cn%20%20return%20''%5Cn%7D%5Cn%5Cnfunction%20buildReply(prompt%3A%20string)%3A%20string%20%7B%5Cn%20%20if%20(%2FCPU%7C94%25%2Fi.test(prompt))%20%7B%5Cn%20%20%20%20return%20%5B%5Cn%20%20%20%20%20%20'%23%23%23%20ECS%20%E9%9B%86%E7%BE%A4%20CPU%20%E4%BD%BF%E7%94%A8%E7%8E%87%EF%BC%8894%25%EF%BC%89%E6%8E%92%E6%9F%A5%E5%BB%BA%E8%AE%AE'%2C%5Cn%20%20%20%20%20%20''%2C%5Cn%20%20%20%20%20%20'1.%20**%E5%AE%9A%E4%BD%8D%E7%83%AD%E7%82%B9%E7%BA%BF%E7%A8%8B**%EF%BC%9A%E5%9C%A8%E7%9B%AE%E6%A0%87%E8%8A%82%E7%82%B9%E6%89%A7%E8%A1%8C%20%60top%20-H%20-p%20%3Cpid%3E%60%EF%BC%8C%E7%A1%AE%E8%AE%A4%E6%98%AF%E4%B8%9A%E5%8A%A1%E8%AE%A1%E7%AE%97%E8%BF%98%E6%98%AF%20GC%20%E6%8A%96%E5%8A%A8%E3%80%82'%2C%5Cn%20%20%20%20%20%20'2.%20**%E6%A0%B8%E5%AF%B9%E5%8F%98%E6%9B%B4%E8%AE%B0%E5%BD%95**%EF%BC%9A%E6%A3%80%E6%9F%A5%E6%9C%80%E8%BF%91%2030%20%E5%88%86%E9%92%9F%E5%8F%91%E5%B8%83%E3%80%81%E5%AE%9A%E6%97%B6%E4%BB%BB%E5%8A%A1%E4%B8%8E%E6%B5%81%E9%87%8F%E7%AA%81%E5%A2%9E%E3%80%82'%2C%5Cn%20%20%20%20%20%20'3.%20**%E4%B8%B4%E6%97%B6%E6%AD%A2%E8%A1%80**%EF%BC%9A%E5%BC%80%E5%90%AF%E5%BC%B9%E6%80%A7%E4%BC%B8%E7%BC%A9%E6%89%A9%E5%AE%B9%E6%88%96%E5%AF%B9%E9%9D%9E%E6%A0%B8%E5%BF%83%E6%8E%A5%E5%8F%A3%E9%99%90%E6%B5%81%E3%80%82'%2C%5Cn%20%20%20%20%5D.join('%5C%5Cn')%5Cn%20%20%7D%5Cn%20%20if%20(%2F5xx%7C%E7%BD%91%E5%85%B3%2Fi.test(prompt))%20%7B%5Cn%20%20%20%20return%20%5B%5Cn%20%20%20%20%20%20'%23%23%23%20%E7%BD%91%E5%85%B3%205xx%20%E5%BC%82%E5%B8%B8%E5%88%86%E5%B1%82%E6%8E%92%E6%9F%A5%E6%B8%85%E5%8D%95'%2C%5Cn%20%20%20%20%20%20''%2C%5Cn%20%20%20%20%20%20'-%20**%E7%BD%91%E5%85%B3%E5%B1%82**%EF%BC%9A%E6%A0%B8%E5%AF%B9%E4%B8%8A%E6%B8%B8%E8%BF%9E%E6%8E%A5%E6%B1%A0%E4%B8%8E%20%60502%2F504%60%20%E8%B6%85%E6%97%B6%E9%85%8D%E7%BD%AE%EF%BC%9B'%2C%5Cn%20%20%20%20%20%20'-%20**%E5%BA%94%E7%94%A8%E5%B1%82**%EF%BC%9A%E6%9F%A5%E7%9C%8B%E8%AE%A2%E5%8D%95%E6%9C%8D%E5%8A%A1%20Pod%20%E9%87%8D%E5%90%AF%E4%B8%8E%20OOM%20%E6%97%A5%E5%BF%97%EF%BC%9B'%2C%5Cn%20%20%20%20%20%20'-%20**%E4%BE%9D%E8%B5%96%E5%B1%82**%EF%BC%9A%E6%8E%92%E6%9F%A5%E6%95%B0%E6%8D%AE%E5%BA%93%E6%85%A2%E6%9F%A5%E8%AF%A2%E5%B9%B6%E5%90%AF%E7%94%A8%E4%B8%B4%E6%97%B6%E7%86%94%E6%96%AD%E9%99%8D%E7%BA%A7%E3%80%82'%2C%5Cn%20%20%20%20%5D.join('%5C%5Cn')%5Cn%20%20%7D%5Cn%20%20if%20(%2F%E7%AB%9E%E4%BB%B7%7C%E5%8C%85%E5%B9%B4%E5%8C%85%E6%9C%88%7C%E6%8C%89%E9%9C%80%2Fi.test(prompt))%20%7B%5Cn%20%20%20%20return%20%5B%5Cn%20%20%20%20%20%20'%23%23%23%20%E4%BA%91%E6%9C%8D%E5%8A%A1%E5%99%A8%E8%AE%A1%E8%B4%B9%E6%A8%A1%E5%BC%8F%E9%80%89%E5%9E%8B%E5%BB%BA%E8%AE%AE'%2C%5Cn%20%20%20%20%20%20''%2C%5Cn%20%20%20%20%20%20'-%20**%E5%8C%85%E5%B9%B4%E5%8C%85%E6%9C%88**%EF%BC%9A%E9%80%82%E5%90%88%207%C3%9724%20%E7%A8%B3%E5%AE%9A%E8%BF%90%E8%A1%8C%E7%9A%84%E6%A0%B8%E5%BF%83%E4%B8%9A%E5%8A%A1%EF%BC%9B'%2C%5Cn%20%20%20%20%20%20'-%20**%E6%8C%89%E9%9C%80%E8%AE%A1%E8%B4%B9**%EF%BC%9A%E9%80%82%E5%90%88%E5%8E%8B%E6%B5%8B%E3%80%81%E7%9F%AD%E6%9C%9F%E6%89%A9%E5%AE%B9%E4%B8%8E%E6%B3%A2%E5%8A%A8%E8%B4%9F%E8%BD%BD%EF%BC%9B'%2C%5Cn%20%20%20%20%20%20'-%20**%E7%AB%9E%E4%BB%B7%E8%AE%A1%E8%B4%B9**%EF%BC%9A%E6%88%90%E6%9C%AC%E6%9C%80%E4%BD%8E%E4%BD%86%E5%AD%98%E5%9C%A8%E5%9B%9E%E6%94%B6%E9%A3%8E%E9%99%A9%EF%BC%8C%E5%BB%BA%E8%AE%AE%E4%BB%85%E7%94%A8%E4%BA%8E%E6%97%A0%E7%8A%B6%E6%80%81%E7%A6%BB%E7%BA%BF%E4%BB%BB%E5%8A%A1%E6%88%96%20CI%20%E6%9E%84%E5%BB%BA%E3%80%82'%2C%5Cn%20%20%20%20%5D.join('%5C%5Cn')%5Cn%20%20%7D%5Cn%20%20if%20(%2F%E5%AE%89%E5%85%A8%E7%BB%84%7C%E6%9C%80%E5%B0%8F%E6%9D%83%E9%99%90%2Fi.test(prompt))%20%7B%5Cn%20%20%20%20return%20%5B%5Cn%20%20%20%20%20%20'%23%23%23%20%E5%AE%89%E5%85%A8%E7%BB%84%E6%9C%80%E5%B0%8F%E6%9D%83%E9%99%90%E5%9F%BA%E7%BA%BF'%2C%5Cn%20%20%20%20%20%20''%2C%5Cn%20%20%20%20%20%20'1.%20%E7%A6%81%E6%AD%A2%E5%AF%B9%20%600.0.0.0%2F0%60%20%E7%9B%B4%E6%8E%A5%E5%BC%80%E6%94%BE%E6%95%B0%E6%8D%AE%E5%BA%93%E4%B8%8E%20SSH%20%E7%AB%AF%E5%8F%A3%EF%BC%9B'%2C%5Cn%20%20%20%20%20%20'2.%20%E5%BA%94%E7%94%A8%E5%B1%82%E4%B8%8E%E6%95%B0%E6%8D%AE%E5%B1%82%E9%87%87%E7%94%A8%E5%AE%89%E5%85%A8%E7%BB%84%E4%BA%92%E4%BF%A1%E5%BC%95%E7%94%A8%E8%80%8C%E9%9D%9E%E5%85%A8%E7%BD%91%E6%AE%B5%E6%94%BE%E9%80%9A%EF%BC%9B'%2C%5Cn%20%20%20%20%20%20'3.%20%E5%AE%9A%E6%9C%9F%E5%AE%A1%E8%AE%A1%E4%B8%B4%E6%97%B6%E8%B0%83%E8%AF%95%E8%A7%84%E5%88%99%E5%B9%B6%E5%BC%80%E5%90%AF%20VPC%20%E6%B5%81%E6%97%A5%E5%BF%97%E3%80%82'%2C%5Cn%20%20%20%20%5D.join('%5C%5Cn')%5Cn%20%20%7D%5Cn%20%20return%20%60%E5%B7%B2%E6%94%B6%E5%88%B0%E6%9D%A5%E8%87%AA%E5%B7%A5%E4%BD%9C%E5%8F%B0%E7%9A%84%E6%8F%90%E9%97%AE%EF%BC%88%E5%B7%B2%E7%BB%93%E5%90%88%E8%84%B1%E6%95%8F%E4%B8%8A%E4%B8%8B%E6%96%87%EF%BC%89%EF%BC%9A%5C%5Cn%5C%5Cn%3E%20%24%7Bprompt.replace(%2F%5C%5Cn%2B%2Fg%2C%20'%5C%5Cn%3E%20')%7D%5C%5Cn%5C%5Cn%E4%BD%A0%E5%8F%AF%E4%BB%A5%E7%BB%A7%E7%BB%AD%E5%9C%A8%E4%B8%8B%E6%96%B9%E8%BE%93%E5%85%A5%E5%A4%9A%E8%BD%AE%E8%BF%BD%E9%97%AE%EF%BC%8C%E6%88%96%E5%9B%9E%E5%88%B0%E5%B7%A6%E4%BE%A7%E6%AD%A3%E6%96%87%E5%86%8D%E6%AC%A1%E5%88%92%E8%AF%8D%E3%80%82%60%5Cn%7D%5Cn%5Cnexport%20function%20createDemoChatRuntime()%3A%20ChatRuntimeHandle%20%7B%5Cn%20%20return%20createChatRuntime(%7B%5Cn%20%20%20%20conversation%3A%20%7B%5Cn%20%20%20%20%20%20autoSaveMessages%3A%20false%2C%5Cn%20%20%20%20%20%20useMessageOptions%3A%20%7B%5Cn%20%20%20%20%20%20%20%20responseProvider%3A%20async%20function*%20(requestBody%2C%20abortSignal)%3A%20AsyncGenerator%3CChatCompletion%3E%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20const%20reply%20%3D%20buildReply(lastUserText(requestBody))%5Cn%20%20%20%20%20%20%20%20%20%20const%20chunks%20%3D%20reply.match(%2F%5B%5C%5Cs%5C%5CS%5D%7B1%2C12%7D%2Fg)%20%3F%3F%20%5Breply%5D%5Cn%20%20%20%20%20%20%20%20%20%20const%20id%20%3D%20%60qa-trchat-%24%7BDate.now()%7D%60%5Cn%20%20%20%20%20%20%20%20%20%20const%20created%20%3D%20Math.floor(Date.now()%20%2F%201000)%5Cn%5Cn%20%20%20%20%20%20%20%20%20%20for%20(let%20i%20%3D%200%3B%20i%20%3C%20chunks.length%3B%20i%2B%2B)%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20if%20(abortSignal.aborted)%20return%5Cn%20%20%20%20%20%20%20%20%20%20%20%20await%20new%20Promise((resolve)%20%3D%3E%20setTimeout(resolve%2C%2026))%5Cn%20%20%20%20%20%20%20%20%20%20%20%20if%20(abortSignal.aborted)%20return%5Cn%20%20%20%20%20%20%20%20%20%20%20%20yield%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20id%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20object%3A%20'chat.completion.chunk'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20created%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20model%3A%20'local-demo'%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20system_fingerprint%3A%20null%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20choices%3A%20%5B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%7B%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20index%3A%200%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20message%3A%20undefined%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20delta%3A%20i%20%3D%3D%3D%200%20%3F%20%7B%20role%3A%20'assistant'%2C%20content%3A%20chunks%5Bi%5D%20%7D%20%3A%20%7B%20content%3A%20chunks%5Bi%5D%20%7D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20finish_reason%3A%20i%20%3D%3D%3D%20chunks.length%20-%201%20%3F%20'stop'%20%3A%20null%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20logprobs%3A%20null%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%20%20%5D%2C%5Cn%20%20%20%20%20%20%20%20%20%20%20%20%7D%5Cn%20%20%20%20%20%20%20%20%20%20%7D%5Cn%20%20%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%20%20%7D%2C%5Cn%20%20%20%20%7D%2C%5Cn%20%20%7D)%5Cn%7D%5Cn%22%7D%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:i[0]||(i[0]=()=>{k.value=!1}),vueCode:a(b)},A({_:2},[h.value?{name:"vue",fn:E(()=>[t(a(h))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),i[16]||(i[16]=p("",26)),s("table",f,[i[14]||(i[14]=s("thead",null,[s("tr",null,[s("th",null,"技术栈"),s("th",null,"示例目录"),s("th",null,"开发访问地址"),s("th",null,"说明")])],-1)),s("tbody",null,[s("tr",null,[i[2]||(i[2]=s("td",null,"原生 JS + Vite",-1)),s("td",null,[s("a",{href:`${a(l).sourceLinks.treeBase}/examples/tr-chat-app-js`,target:"_blank",rel:"noreferrer"},[...i[1]||(i[1]=[s("code",null,"examples/tr-chat-app-js",-1)])],8,v)]),i[3]||(i[3]=s("td",null,[s("code",null,"http://127.0.0.1:4347/workspace")],-1)),i[4]||(i[4]=s("td",null,"零框架依赖，原生 DOM 实现浮窗助手与 QuickAssist 联动",-1))]),s("tr",null,[i[6]||(i[6]=s("td",null,"Angular 20",-1)),s("td",null,[s("a",{href:`${a(l).sourceLinks.treeBase}/examples/tr-chat-app-angular`,target:"_blank",rel:"noreferrer"},[...i[5]||(i[5]=[s("code",null,"examples/tr-chat-app-angular",-1)])],8,q)]),i[7]||(i[7]=s("td",null,[s("code",null,"http://127.0.0.1:4348/workspace")],-1)),i[8]||(i[8]=s("td",null,[n("Standalone 组件 + "),s("code",null,"afterNextRender"),n(" + "),s("code",null,"DestroyRef"),n(" + Angular Template Renderer")],-1))]),s("tr",null,[i[10]||(i[10]=s("td",null,"React 19",-1)),s("td",null,[s("a",{href:`${a(l).sourceLinks.treeBase}/examples/tr-chat-app-react`,target:"_blank",rel:"noreferrer"},[...i[9]||(i[9]=[s("code",null,"examples/tr-chat-app-react",-1)])],8,_)]),i[11]||(i[11]=s("td",null,[s("code",null,"http://127.0.0.1:4349/workspace")],-1)),i[12]||(i[12]=s("td",null,[s("code",null,"useEffect"),n(" / "),s("code",null,"useImperativeHandle"),n(" + JSX "),s("code",null,"composer-before"),n(" Renderer 与浮窗联动")],-1))]),i[13]||(i[13]=s("tr",null,[s("td",null,"Vue 3"),s("td",null,[s("code",null,"docs/demos/best-practices/quick-assist-tr-chat/")]),s("td",null,"当前文档页顶部"),s("td",null,[n("文档站直接交互，支持 SSR 安全懒加载 "),s("code",null,"<tr-chat>")])],-1))])]),i[17]||(i[17]=p("",5))])}}});export{P as __pageData,S as default};
