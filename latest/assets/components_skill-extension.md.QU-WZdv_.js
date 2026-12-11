const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/chunks/resolver-states.CdZ9zsKx.js","assets/chunks/theme.YS3V0SFc.js","assets/chunks/framework.BjOWTbVk.js","assets/chunks/archive-import.D4sOwdHM.js","assets/chunks/github-import.B0y0uIDO.js","assets/chunks/local-import.DCRxc2q_.js","assets/chunks/editing.DVRRVM_j.js","assets/chunks/index.B1cTa2Ef.js","assets/chunks/basic.g96WDp6s.js","assets/chunks/basic.f8N5U9sn.js"])))=>i.map(i=>d[i]);
import{aD as o,bQ as r,aZ as S,aL as C,v as A,H as l,bL as p,bB as h,J as i,bk as t,bJ as n,G as c,b7 as k,aU as x}from"./chunks/framework.BjOWTbVk.js";import{L as u,N as m}from"./chunks/index.CSYTpQ5f.js";const B=`<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { TrSkillImportForm } from '@opentiny/tiny-robot'
import type { SkillDefinition, SkillResolver } from '@opentiny/tiny-robot'

const exampleUrl = 'https://github.com/opentiny/tiny-robot/tree/main/skills/demo'
const example: SkillDefinition = {
  name: 'demo',
  description: '可重复演示异步解析的 Skill。',
  instructions: '总结输入文档。',
}

const formKey = ref(0)
const pending = ref(false)
const imported = ref<SkillDefinition>()
let resolvePending: ((definition: SkillDefinition) => void) | undefined
let rejectPending: ((error: Error) => void) | undefined

const resolveExample: SkillResolver = () =>
  new Promise((resolve, reject) => {
    pending.value = true
    resolvePending = resolve
    rejectPending = reject
  })

const finishSuccess = () => {
  resolvePending?.(example)
  pending.value = false
  resolvePending = undefined
  rejectPending = undefined
}

const finishError = () => {
  rejectPending?.(new Error('示例解析失败，请重试'))
  pending.value = false
  resolvePending = undefined
  rejectPending = undefined
}

const reset = () => {
  imported.value = undefined
  formKey.value += 1
}

onUnmounted(() => resolvePending?.(example))
<\/script>

<template>
  <section>
    <div class="demo-aux-controls">
      <button type="button" class="demo-aux-control" :disabled="!pending" @click="finishSuccess">让解析成功</button>
      <button type="button" class="demo-aux-control" :disabled="!pending" @click="finishError">让解析失败</button>
      <button type="button" class="demo-aux-control" :disabled="pending" @click="reset">重置示例</button>
    </div>
    <p>
      将示例地址粘贴到 URL 输入框并点击“导入”：<code>{{ exampleUrl }}</code>
    </p>
    <tr-skill-import-form
      :key="formKey"
      source="github"
      :resolve-timeout="0"
      :resolve-skill="resolveExample"
      @submit="imported = $event"
    />
    <p aria-live="polite">应用收到：{{ imported?.name ?? '尚未收到解析结果' }}</p>
  </section>
</template>
`,_=`<script setup lang="ts">
import { ref } from 'vue'
import { TrSkillExtensionDetail, TrSkillImportForm } from '@opentiny/tiny-robot'
import type { SkillDefinition } from '@opentiny/tiny-robot'

const imported = ref<SkillDefinition>()
<\/script>

<template>
  <section>
    <tr-skill-import-form source="archive" @submit="imported = $event" />
    <tr-skill-extension-detail v-if="imported" :definition="imported" />
  </section>
</template>
`,D=`<script setup lang="ts">
import { ref } from 'vue'
import { TrSkillExtensionDetail, TrSkillImportForm } from '@opentiny/tiny-robot'
import type { SkillDefinition } from '@opentiny/tiny-robot'

const exampleUrl = 'https://github.com/mattpocock/skills/tree/main/skills/productivity/grilling'
const formKey = ref(0)
const imported = ref<SkillDefinition>()

const reset = () => {
  imported.value = undefined
  formKey.value += 1
}
<\/script>

<template>
  <section>
    <div class="demo-aux-controls">
      <button type="button" class="demo-aux-control" @click="reset">重置示例</button>
    </div>
    <p>将这个真实 Skill 的目录地址复制到下方 URL 输入框：</p>
    <p class="example-url">
      <a :href="exampleUrl" target="_blank" rel="noopener noreferrer">{{ exampleUrl }}</a>
    </p>
    <TrSkillImportForm :key="formKey" source="github" @submit="imported = $event" />
    <div v-if="imported" class="imported-result">
      <p role="status">已导入：{{ imported.name }}</p>
      <TrSkillExtensionDetail :definition="imported" />
    </div>
    <p v-else aria-live="polite">尚未导入 Skill。</p>
  </section>
</template>

<style scoped>
.example-url {
  overflow-wrap: anywhere;
}
</style>
`,T=`<script setup lang="ts">
import { computed, ref } from 'vue'
import { TrSkillExtensionDetail, TrSkillImportForm } from '@opentiny/tiny-robot'
import type { SkillDefinition } from '@opentiny/tiny-robot'

const formKey = ref(0)
const imported = ref<SkillDefinition>()
const cancelled = ref(false)
const statusMessage = computed(() => {
  if (!imported.value) return cancelled.value ? '应用收到取消意图' : '请选择包含 SKILL.md 的文件夹'

  const hasStyleGuide = imported.value.resources?.some((resource) => resource.path === 'references/style.md')
  const files = hasStyleGuide ? 'SKILL.md 和 references/style.md' : 'SKILL.md'
  return \`应用收到 \${imported.value.name}，请在下方文件树打开 \${files}\`
})

const handleSubmit = (definition: SkillDefinition) => {
  imported.value = definition
  cancelled.value = false
}

const reset = () => {
  imported.value = undefined
  cancelled.value = false
  formKey.value += 1
}
<\/script>

<template>
  <section>
    <div class="demo-aux-controls">
      <button type="button" class="demo-aux-control" @click="reset">重置示例</button>
    </div>
    <p class="local-import-hint">
      准备 <code>example-skill/SKILL.md</code> 和 <code>example-skill/references/style.md</code>，选择或拖入
      <code>example-skill</code>，校验成功后点击“确定”。
    </p>
    <tr-skill-import-form :key="formKey" source="local" @submit="handleSubmit" @cancel="cancelled = true" />
    <p aria-live="polite">{{ statusMessage }}</p>
    <TrSkillExtensionDetail v-if="imported" :definition="imported" />
  </section>
</template>

<style scoped>
.local-import-hint {
  margin: 0 0 12px;
}
</style>
`,q=`<script setup lang="ts">
import { ref } from 'vue'
import { createMemorySkillStorage } from '@opentiny/tiny-robot-kit'
import { TrSkillExtensionDetail } from '@opentiny/tiny-robot'
import type { SkillDefinition, SkillFileAction } from '@opentiny/tiny-robot'

const definition = ref<SkillDefinition>({
  name: 'release-notes',
  description: '整理版本更新内容。',
  instructions: ['# 发布说明', '', '列出本次版本的重要变更。', '', '## 输出格式', '- 新增功能', '- 修复问题'].join(
    '\\n',
  ),
  resources: [
    {
      path: 'references/style.md',
      kind: 'text',
      resourceId: 'references/style.md',
      text: '# 写作规范\\n\\n使用简洁、清晰的语言。',
    },
  ],
})

const saveMessage = ref('')
const fileActionMessage = ref('')
const storage = createMemorySkillStorage()

const handleSave = async (nextDefinition: SkillDefinition) => {
  try {
    definition.value = await storage.add(nextDefinition)
    saveMessage.value = '已保存到当前示例 Storage。'
  } catch {
    saveMessage.value = '保存失败，请稍后重试。'
  }
}

const handleFileAction = (action: SkillFileAction) => {
  fileActionMessage.value = action.nextPath
    ? \`\${action.type}: \${action.path} -> \${action.nextPath}\`
    : \`\${action.type}: \${action.path}\`
}

const reload = async () => {
  try {
    const restored = await storage.get(definition.value.name)
    if (restored) definition.value = restored
    saveMessage.value = '已从 Storage 重新读取当前 Skill。'
  } catch {
    saveMessage.value = '读取失败，请稍后重试。'
  }
}

void storage.add(definition.value)
<\/script>

<template>
  <div class="skill-editing-demo">
    <p class="skill-editing-demo__hint">
      默认会选中入口文件。修改正文并保存，再用文件树新建一个空目录；确认新建文件夹后，点击“从 Storage
      重新读取”，确认修改后的正文和新建目录仍在。
    </p>
    <button type="button" class="skill-editing-demo__reload" @click="reload">从 Storage 重新读取</button>
    <TrSkillExtensionDetail mode="edit" :definition="definition" @save="handleSave" @file-action="handleFileAction" />
    <p v-if="saveMessage" class="skill-editing-demo__status" role="status">{{ saveMessage }}</p>
    <p v-if="fileActionMessage" class="skill-editing-demo__status" role="status">
      最近文件树操作：{{ fileActionMessage }}
    </p>
  </div>
</template>

<style scoped>
.skill-editing-demo__hint,
.skill-editing-demo__status {
  margin: 0 0 12px;
  color: var(--tr-text-secondary, #595959);
  font-size: 13px;
}

.skill-editing-demo__status {
  margin: 12px 0 0;
}

.skill-editing-demo__reload {
  margin-bottom: 12px;
}
</style>
`,I=`<script setup lang="ts">
import { TrSkillExtensionDetail } from '@opentiny/tiny-robot'
import type { SkillDefinition } from '@opentiny/tiny-robot'

const decodeBase64 = (value: string) => Uint8Array.from(atob(value), (character) => character.charCodeAt(0))

const examplePng = decodeBase64(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
)

const definition: SkillDefinition = {
  name: 'document-summary',
  description: '将长文档整理为摘要。',
  instructions: [
    '# 文档摘要',
    '',
    '先阅读文档，再列出三条要点和待办事项。',
    '',
    '## 输出格式',
    '- 摘要',
    '- 待办事项',
  ].join('\\n'),
  resources: [
    {
      path: 'references/style.md',
      kind: 'text',
      resourceId: 'references/style.md',
      size: 32,
      text: '# 摘要格式',
    },
    {
      path: 'assets/example.png',
      kind: 'binary',
      resourceId: 'assets/example.png',
      mimeType: 'image/png',
      size: examplePng.byteLength,
      binary: examplePng,
    },
  ],
}
<\/script>

<template>
  <tr-skill-extension-detail :definition="definition" updated-at="2026-07-10" />
</template>
`,L=`<script setup lang="ts">
import { TrSkillExtensionDetail } from '@opentiny/tiny-robot'
import type { SkillDefinition } from '@opentiny/tiny-robot'

const definition: SkillDefinition = {
  name: 'example-skill',
  description: '一个不依赖网络的最小 Skill 定义。',
  instructions: '# 使用说明\\n\\n先阅读输入，再输出三条重点。',
  resources: [
    {
      path: 'references/format.md',
      kind: 'text',
      resourceId: 'references/format.md',
      text: '# 输出格式\\n\\n先给结论，再列出依据。',
    },
  ],
}
<\/script>

<template>
  <section>
    <p>查看 Skill 正文和 <code>references/format.md</code> 文本资源。</p>
    <tr-skill-extension-detail :definition="definition" />
  </section>
</template>
`,X=JSON.parse('{"title":"Skill 扩展导入与详情","description":"","frontmatter":{"outline":[1,3]},"headers":[],"relativePath":"components/skill-extension.md","filePath":"components/skill-extension.md"}'),P={name:"components/skill-extension.md"},G=Object.assign(P,{setup(w){const y=k();o(async()=>{y.value=(await r(async()=>{const{default:a}=await import("./chunks/resolver-states.CdZ9zsKx.js");return{default:a}},__vite__mapDeps([0,1,2]))).default});const g=k();o(async()=>{g.value=(await r(async()=>{const{default:a}=await import("./chunks/archive-import.D4sOwdHM.js");return{default:a}},__vite__mapDeps([3,1,2]))).default});const E=k();o(async()=>{E.value=(await r(async()=>{const{default:a}=await import("./chunks/github-import.B0y0uIDO.js");return{default:a}},__vite__mapDeps([4,1,2]))).default});const b=k();o(async()=>{b.value=(await r(async()=>{const{default:a}=await import("./chunks/local-import.DCRxc2q_.js");return{default:a}},__vite__mapDeps([5,1,2]))).default});const f=k();o(async()=>{f.value=(await r(async()=>{const{default:a}=await import("./chunks/editing.DVRRVM_j.js");return{default:a}},__vite__mapDeps([6,7,2,1]))).default});const v=k();o(async()=>{v.value=(await r(async()=>{const{default:a}=await import("./chunks/basic.g96WDp6s.js");return{default:a}},__vite__mapDeps([8,1,2]))).default});const s=x(!0),F=k();return o(async()=>{F.value=(await r(async()=>{const{default:a}=await import("./chunks/basic.f8N5U9sn.js");return{default:a}},__vite__mapDeps([9,1,2]))).default}),(a,e)=>{const d=S("ClientOnly");return C(),A("div",null,[e[7]||(e[7]=l('<h1 id="skill-扩展导入与详情" tabindex="-1">Skill 扩展导入与详情 <a class="header-anchor" href="#skill-扩展导入与详情" aria-label="Permalink to &quot;Skill 扩展导入与详情&quot;">​</a></h1><p><code>SkillImportForm</code> 提供本地文件夹、ZIP/TAR 系列压缩包和 GitHub 三种 Skill 导入界面，并在解析成功后把 Skill 定义交给应用；<code>SkillExtensionDetail</code> 展示已取得的定义、说明和资源，并允许编辑 Skill 正文或文本资源。应用可以将两者放在自己的页面、Dialog 或 Drawer 中，并自行决定数据来源、保存方式及容器行为。</p><h2 id="概览" tabindex="-1">概览 <a class="header-anchor" href="#概览" aria-label="Permalink to &quot;概览&quot;">​</a></h2><h3 id="适用场景" tabindex="-1">适用场景 <a class="header-anchor" href="#适用场景" aria-label="Permalink to &quot;适用场景&quot;">​</a></h3><ul><li>从本地文件夹、ZIP/TAR 系列压缩包或 GitHub 仓库路径取得一个 Skill 定义。</li><li>展示 Skill 的说明与资源清单，让用户了解已加载的内容。</li><li>与 <a href="./extension-manager.html">ExtensionManager</a> 组合时，由应用处理通用操作事件，打开对应界面并更新扩展列表。</li></ul><h3 id="职责边界" tabindex="-1">职责边界 <a class="header-anchor" href="#职责边界" aria-label="Permalink to &quot;职责边界&quot;">​</a></h3><p>导入表单管理输入、校验、解析中的加载状态和错误反馈；默认解析器由 kit 提供。<strong>解析不等于持久化</strong>：应用收到 Skill 定义后，仍需自行保存并更新扩展列表。详情组件负责读取定义提供的文本、二进制或懒加载资源，维护编辑状态并通过 <code>save</code> 输出新定义；长期持久化、弹窗标题、关闭和焦点管理由应用负责。</p><p>若要把组件接入自己的扩展列表，可查看<a href="./../best-practices/extension-manager-integration.html">扩展管理最佳实践</a>。</p><h2 id="快速开始" tabindex="-1">快速开始 <a class="header-anchor" href="#快速开始" aria-label="Permalink to &quot;快速开始&quot;">​</a></h2><p><code>@opentiny/tiny-robot-kit</code> 是组件库的 peer dependency。使用默认解析器前应安装两个包：</p><div class="vp-code-group vp-adaptive-theme"><div class="tabs"><input type="radio" name="group-tXgjj" id="tab-eKGvmo-" checked><label data-title="pnpm" for="tab-eKGvmo-">pnpm</label><input type="radio" name="group-tXgjj" id="tab-JqRS1yW"><label data-title="yarn" for="tab-JqRS1yW">yarn</label><input type="radio" name="group-tXgjj" id="tab-CNU7kke"><label data-title="npm" for="tab-CNU7kke">npm</label></div><div class="blocks"><div class="language-bash vp-adaptive-theme active"><button title="Copy Code" class="copy"></button><span class="lang">bash</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">pnpm</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> add</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> @opentiny/tiny-robot</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> @opentiny/tiny-robot-kit</span></span></code></pre></div><div class="language-bash vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">bash</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">yarn</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> add</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> @opentiny/tiny-robot</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> @opentiny/tiny-robot-kit</span></span></code></pre></div><div class="language-bash vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">bash</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">npm</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> install</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> @opentiny/tiny-robot</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> @opentiny/tiny-robot-kit</span></span></code></pre></div></div></div><p>下面的示例在代码中直接定义一个 Skill，展示正文和文本资源。</p><p><code>SkillDefinition</code> 是详情组件接收的数据：<code>instructions</code> 对应 <code>SKILL.md</code> YAML 头部之后的正文，<code>resources</code> 对应文件树中的附加文件。文本资源通过 <code>path</code>、<code>kind</code>、<code>resourceId</code> 和 <code>text</code> 描述。</p>',13)),p(i(t(u),null,null,512),[[h,s.value]]),i(d,null,{default:n(()=>[i(t(m),{title:"最小 Skill 定义",description:"查看 Skill 正文和文本资源。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[0]||(e[0]=()=>{s.value=!1}),vueCode:t(L)},c({_:2},[F.value?{name:"vue",fn:n(()=>[i(t(F))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[8]||(e[8]=l('<p>实际应用通常把 <code>SkillDefinition</code> 放在应用状态或 Storage 中，再传给 <code>SkillExtensionDetail</code>。导入表单和详情组件通过 <code>submit</code> 事件连接，不由组件自动持久化。</p><h2 id="查看-skill-详情" tabindex="-1">查看 Skill 详情 <a class="header-anchor" href="#查看-skill-详情" aria-label="Permalink to &quot;查看 Skill 详情&quot;">​</a></h2><p>将 <code>SkillDefinition</code> 传给 <code>SkillExtensionDetail</code>，即可查看 Skill 名称、描述、正文和资源。Markdown 文件会渲染为格式化内容，文本资源支持按需读取；图片资源可预览，其他二进制资源可下载。组件不会自动获取远程资源，内容由定义中的 <code>text</code>、<code>binary</code> 或惰性读取器提供。</p><p>下面的示例包含正文、文本资源和图片资源。图片预览要求提供有效的二进制图片内容和 <code>image/*</code> 类型的 <code>mimeType</code>；缺少图片 MIME 类型时，详情组件提供下载入口。</p><p>本地文件夹导入沿用浏览器提供的 <code>File.type</code>，该值可能为空。默认 GitHub 和归档导入不会设置图片资源的 <code>mimeType</code>；如需预览，应用应在将定义传给 <code>SkillExtensionDetail</code> 前，为对应图片资源补充正确的 MIME 类型，例如 <code>image/png</code>。</p>',5)),p(i(t(u),null,null,512),[[h,s.value]]),i(d,null,{default:n(()=>[i(t(m),{title:"查看 Skill 详情",description:"浏览 Skill 文件树、说明正文、文本资源和图片资源。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[1]||(e[1]=()=>{s.value=!1}),vueCode:t(I)},c({_:2},[v.value?{name:"vue",fn:n(()=>[i(t(v))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[9]||(e[9]=l('<h2 id="编辑、管理与保存-skill" tabindex="-1">编辑、管理与保存 Skill <a class="header-anchor" href="#编辑、管理与保存-skill" aria-label="Permalink to &quot;编辑、管理与保存 Skill&quot;">​</a></h2><p><code>SkillExtensionDetail</code> 默认使用 <code>mode=&quot;view&quot;</code>。传入 <code>mode=&quot;edit&quot;</code> 后可以编辑 Skill 正文和文本资源，并使用文件树新增、删除、重命名文件或文件夹。二进制资源保持只读。</p><div class="language-vue vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">vue</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&lt;</span><span style="--shiki-light:#22863A;--shiki-dark:#85E89D;">tr-skill-extension-detail</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> mode</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">=</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&quot;edit&quot;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> :</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">definition</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">=</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&quot;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">definition</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&quot;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> @</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">save</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">=</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&quot;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">handleSave</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&quot;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> /&gt;</span></span></code></pre></div><p>点击“编辑”后，Markdown 默认进入可视化编辑，也可以切换到源码模式；其他文本文件进入文本编辑框。点击“保存”或完成文件树操作时，组件通过 <code>save</code> 发出新的 <code>SkillDefinition</code>。应用负责持久化并将保存后的定义传回组件；如果持久化失败，应用应显示错误并保留可恢复的状态。</p><p>示例默认选中 <code>SKILL.md</code>，按下面步骤验证保存和恢复：</p><ol><li>点击正文右侧“编辑”，修改内容并点击“保存”；等待“已保存到当前示例 Storage”的提示。</li><li>在文件树中选择一个目录，打开操作菜单并选择“新增文件夹”；输入名称并点击“确定”。确认新建文件夹时组件会发出 <code>save</code>，Demo 会自动保存更新后的定义，不需要再点正文编辑器里的“保存”。</li><li>确认新建文件夹后，点击“从 Storage 重新读取”，确认修改后的正文和新建目录仍在。</li></ol><p>示例使用 Memory Storage，刷新整页会重置；真实应用应替换为自己的持久化实现。Demo 也展示了如何处理保存和读取失败，以及如何监听 <code>file-action</code>。</p>',7)),p(i(t(u),null,null,512),[[h,s.value]]),i(d,null,{default:n(()=>[i(t(m),{title:"编辑并恢复 Skill",description:"编辑正文、创建空目录，保存到 Memory Storage 后重新读取。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[2]||(e[2]=()=>{s.value=!1}),vueCode:t(q)},c({_:2},[f.value?{name:"vue",fn:n(()=>[i(t(f))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[10]||(e[10]=l(`<p><code>file-action</code> 用于获知文件树发生了什么，适合审计、刷新外部 UI 或响应业务逻辑；它不替代 <code>save</code>。需要统一保存编辑内容和文件树变更时，在 <code>save</code> 中处理即可。<code>SkillDefinition.directories</code> 用于显式保留目录路径，常用于空目录。</p><p>Loader 和 Storage 的完整闭环见 <a href="./../tools/skill.html#导入和保存-skill">导入和保存 Skill</a>。需要将 Skill 接入模型请求时，可继续阅读 <a href="./../tools/skill.html#vue-skillplugin">Vue skillPlugin（按轮）</a>或<a href="./../tools/skill.html#skill-turn">按轮接入指南</a>。</p><p>如果当前文件有未保存修改，切换文件或执行文件树操作会先询问如何处理。桌面宽度下可以选择“取消”“放弃修改”或“保存并切换”；视口宽度不超过 450px 时，底部显示“放弃修改”和“保存并切换”。窄屏右上角 × 会取消当前操作并保留草稿，390px 下有对应测试。</p><h2 id="导入-skill" tabindex="-1">导入 Skill <a class="header-anchor" href="#导入-skill" aria-label="Permalink to &quot;导入 Skill&quot;">​</a></h2><h3 id="从本地文件夹导入" tabindex="-1">从本地文件夹导入 <a class="header-anchor" href="#从本地文件夹导入" aria-label="Permalink to &quot;从本地文件夹导入&quot;">​</a></h3><p><code>source=&quot;local&quot;</code> 接受包含根目录 <code>SKILL.md</code> 的文件夹。可以选择或拖入文件夹；解析成功后点击“确定”才触发 <code>submit</code>。默认文件总大小上限为 10 MB，可通过 <code>max-upload-size</code> 调整。</p><p>本地表单的选择和拖放都只提供文件列表，因此空目录不会导入。</p><p>可准备下面的目录体验 Demo。选择或拖入 <code>example-skill</code>，等待校验成功后点击“确定”；详情文件树应出现 <code>SKILL.md</code> 和 <code>references/style.md</code>，打开两项分别查看正文和资源。</p><div class="language-text vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">text</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>example-skill/</span></span>
<span class="line"><span>├── SKILL.md</span></span>
<span class="line"><span>└── references/</span></span>
<span class="line"><span>    └── style.md</span></span></code></pre></div><p><code>example-skill/SKILL.md</code>：</p><div class="language-md vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">md</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;">---</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">name: example-skill</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">description: 用于试用 Skill 导入。</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;">---</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;"># 使用说明</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">请总结输入文档的要点。</span></span></code></pre></div><p><code>example-skill/references/style.md</code>：</p><div class="language-md vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">md</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#005CC5;--shiki-light-font-weight:bold;--shiki-dark:#79B8FF;--shiki-dark-font-weight:bold;"># 写作规范</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">使用简洁、清晰的语言。</span></span></code></pre></div>`,13)),p(i(t(u),null,null,512),[[h,s.value]]),i(d,null,{default:n(()=>[i(t(m),{title:"本地文件夹与默认解析器",description:"选择或拖入 Skill 文件夹，确认后在详情文件树中查看正文和资源。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[3]||(e[3]=()=>{s.value=!1}),vueCode:t(T)},c({_:2},[b.value?{name:"vue",fn:n(()=>[i(t(b))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[11]||(e[11]=l(`<p>浏览器 <code>directoryHandle</code>、GitHub、归档和 Node Loader 的目录保留规则见下方<a href="#各导入入口的空目录支持">各导入入口的空目录支持</a>；Kit 的浏览器目录加载和 Node 文件系统 Loader 用法见<a href="./../tools/skill.html#浏览器加载">浏览器加载</a>及<a href="./../tools/skill.html#node-js-加载和存储">Node.js 加载和存储</a>。</p><h3 id="从-github-导入" tabindex="-1">从 GitHub 导入 <a class="header-anchor" href="#从-github-导入" aria-label="Permalink to &quot;从 GitHub 导入&quot;">​</a></h3><p><code>source=&quot;github&quot;</code> 要求 URL 指向包含 <code>SKILL.md</code> 的 Skill 子目录，接受 GitHub <code>tree</code> 目录地址或直接指向该目录下 <code>SKILL.md</code> 的 <code>blob</code> 文件地址。例如：</p><div class="language-text vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">text</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>https://github.com/owner/repo/tree/main/skills/demo</span></span>
<span class="line"><span>https://github.com/owner/repo/blob/main/skills/demo/SKILL.md</span></span></code></pre></div><p>URL 必须在仓库真实分支、标签或 commit SHA 后继续包含 Skill 子目录；因此仓库根目录的 <code>tree/main</code> 和根目录入口文件的 <code>blob/main/SKILL.md</code> 会被拒绝。对于名称包含 <code>/</code> 的分支，分支名会整体作为 ref 匹配，不能把分支名剩余部分误当成 Skill 子目录。解析和下载需要访问 GitHub。GitHub Loader 只读取文件，不返回空目录；此外，遍历 Skill 内容时会跳过名称以点开头的子目录，例如 <code>.config</code>，因此 <code>.config/settings.json</code> 等目录内资源也会被静默忽略。各入口的空目录差异见下方<a href="#各导入入口的空目录支持">各导入入口的空目录支持</a>。若直接使用 Kit GitHub Loader，见 <a href="./../tools/skill.html#github-加载">GitHub 加载</a>。</p>`,5)),p(i(t(u),null,null,512),[[h,s.value]]),i(d,null,{default:n(()=>[i(t(m),{title:"从 GitHub 地址导入并查看",description:"导入成功后查看 Skill 正文和资源。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[4]||(e[4]=()=>{s.value=!1}),vueCode:t(D)},c({_:2},[E.value?{name:"vue",fn:n(()=>[i(t(E))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[12]||(e[12]=l(`<h3 id="从压缩包导入" tabindex="-1">从压缩包导入 <a class="header-anchor" href="#从压缩包导入" aria-label="Permalink to &quot;从压缩包导入&quot;">​</a></h3><p><code>source=&quot;archive&quot;</code> 时，选择或拖入 Skill 压缩包，解析成功后点击“确定”提交。可<a href="/tiny-robot/latest/skill-import-example.zip">下载 Skill 示例压缩包</a>体验下方 Demo；支持的格式、入口文件和限制见<a href="#归档格式、布局与限制">归档格式、布局与限制</a>。</p><h4 id="归档格式、布局与限制" tabindex="-1">归档格式、布局与限制 <a class="header-anchor" href="#归档格式、布局与限制" aria-label="Permalink to &quot;归档格式、布局与限制&quot;">​</a></h4><p>Kit 归档 Loader 支持 <code>.zip</code>、<code>.tar</code>、<code>.tar.gz</code> 和 <code>.tgz</code>。默认入口文件为 <code>SKILL.md</code>；直接使用 Kit Loader 时可通过 <code>entryFile</code> 指定其他入口文件（例如 <code>ENTRY.md</code>），根目录或唯一顶层目录的布局规则同样适用于配置后的入口文件。</p><p>通过 <code>SkillImportForm</code> 导入时，<code>max-upload-size</code> 默认是 10 MiB，同时限制压缩包文件本身的大小；默认 Kit resolver 也将该值作为解压内容上限。因此表单默认最多接收 10 MiB 的压缩包，并将解压内容限制在 10 MiB。默认有效文件数上限为 10,000，归档总条目另有 10,000 项硬上限。只有直接调用 Kit <code>loadSkill({ source: &#39;archive&#39;, file })</code> 且未单独设置 <code>maxArchiveSize</code> 时，压缩输入上限才默认为 <code>maxUncompressedSize</code> 加 10 MiB（默认 <code>maxUncompressedSize</code> 为 10 MiB，因此压缩输入上限为 20 MiB）。包含 <code>__MACOSX</code> 路径段的条目和 <code>.DS_Store</code> 元数据会被过滤。</p><p>归档目录可以直接在根目录包含入口文件，也可以只包一层目录：</p><div class="language-text vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">text</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>根目录入口</span></span>
<span class="line"><span>├── SKILL.md</span></span>
<span class="line"><span>└── references/</span></span>
<span class="line"><span>    └── 说明.md</span></span>
<span class="line"><span></span></span>
<span class="line"><span>单层包装目录入口</span></span>
<span class="line"><span>example-skill/</span></span>
<span class="line"><span>├── SKILL.md</span></span>
<span class="line"><span>└── references/</span></span>
<span class="line"><span>    └── 说明.md</span></span></code></pre></div>`,7)),p(i(t(u),null,null,512),[[h,s.value]]),i(d,null,{default:n(()=>[i(t(m),{title:"导入 Skill 压缩包",description:"选择或拖入归档，解析成功后点击确定查看 Skill 定义。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[5]||(e[5]=()=>{s.value=!1}),vueCode:t(_)},c({_:2},[g.value?{name:"vue",fn:n(()=>[i(t(g))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[13]||(e[13]=l(`<h3 id="各导入入口的空目录支持" tabindex="-1">各导入入口的空目录支持 <a class="header-anchor" href="#各导入入口的空目录支持" aria-label="Permalink to &quot;各导入入口的空目录支持&quot;">​</a></h3><table tabindex="0"><thead><tr><th>入口</th><th>空目录行为</th></tr></thead><tbody><tr><td><code>SkillImportForm source=&quot;local&quot;</code></td><td>选择和拖放都只提供文件列表，不能保留空目录。</td></tr><tr><td>浏览器 Kit <code>directoryHandle</code></td><td>可以枚举目录并保留目录结构，适合需要空目录的场景。</td></tr><tr><td>GitHub Loader</td><td>只读取文件，不返回空目录。</td></tr><tr><td>归档 Loader</td><td>归档中显式列出且没有子文件的目录会保留；有资源文件的目录由资源路径表示。包含 <code>__MACOSX</code> 路径段的条目和 <code>.DS_Store</code> 元数据会被过滤。</td></tr><tr><td>Node 文件系统 Loader</td><td>可以保留可见的空目录；会跳过点开头目录（如 <code>.config</code>），并默认忽略 <code>node_modules</code>。<code>ignoredDirectories</code> 可调整忽略目录，但不会取消点目录过滤。</td></tr></tbody></table><p><code>directories</code> 保存和恢复规则见 <a href="./../tools/skill.html#skilldefinition">SkillDefinition 目录说明</a>；浏览器目录句柄的加载示例见<a href="./../tools/skill.html#浏览器加载">浏览器加载</a>。Node Loader 的忽略规则也适用于通过它导入的 Skill。</p><h2 id="进阶解析配置" tabindex="-1">进阶解析配置 <a class="header-anchor" href="#进阶解析配置" aria-label="Permalink to &quot;进阶解析配置&quot;">​</a></h2><h3 id="归档解析器配置" tabindex="-1">归档解析器配置 <a class="header-anchor" href="#归档解析器配置" aria-label="Permalink to &quot;归档解析器配置&quot;">​</a></h3><p>自定义归档 resolver 收到 <code>{ source: &#39;archive&#39;, file, maxUncompressedSize }</code>，应遵守传入的展开上限。Kit 的 <code>maxArchiveSize</code>、<code>maxUncompressedSize</code> 和 <code>maxFileCount</code> 配置及其他限制见 <a href="./../tools/skill.html#归档加载">归档加载</a>。</p><h3 id="github-ref-解析与重试" tabindex="-1">GitHub ref 解析与重试 <a class="header-anchor" href="#github-ref-解析与重试" aria-label="Permalink to &quot;GitHub ref 解析与重试&quot;">​</a></h3><p>默认解析器会查询仓库真实的分支和标签，并按最长匹配从 GitHub URL 中识别 <code>ref</code> 与 Skill 目录边界；40 位 commit SHA 可直接作为 <code>ref</code>。分支和标签 refs 会并行查询；每个 refs API 请求最多尝试 5 次（包括首次请求，即最多重试 4 次），网络错误、HTTP 429 和 5xx 会重试，间隔从 200 ms 起按指数增长。其他状态错误会显示在导入表单中。链接格式和权限错误可先检查仓库、分支/标签及目录路径。</p><h3 id="自定义解析器与超时" tabindex="-1">自定义解析器与超时 <a class="header-anchor" href="#自定义解析器与超时" aria-label="Permalink to &quot;自定义解析器与超时&quot;">​</a></h3><p>自定义 <code>resolve-skill</code> 接收规范化后的 <code>SkillImportFormInput</code>，其中 GitHub 输入包含原始 <code>url</code> 和解析出的 <code>repo</code>，不包含 <code>ref</code> 或 <code>path</code>。失败时表单显示错误。本地文件夹和压缩包在选择文件后开始解析；解析成功后表单保留定义，等待用户点击“确定”才发出 <code>submit</code>。GitHub 地址在用户点击“导入”后开始解析，成功后直接发出 <code>submit</code>。</p><p>如果自定义 GitHub resolver 调用 Kit 的 <code>loadSkill</code>，需要先从 URL 中确定仓库实际的 <code>ref</code> 和 Skill 目录 <code>path</code>。例如 <code>tree/main/skills/demo</code> 中，<code>ref</code> 是 <code>main</code>，<code>path</code> 是 <code>skills/demo</code>；若分支名包含 <code>/</code>，不能固定按某一段切分，应像默认 resolver 一样匹配仓库真实 refs。Kit 接收的参数形状如下：</p><div class="language-ts vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">ts</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">import</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> { loadSkill } </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">from</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> &#39;@opentiny/tiny-robot-kit&#39;</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">const</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> skill</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> =</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> await</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> loadSkill</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">({</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  source: </span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;github&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  repo: </span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;owner/repo&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  ref: </span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;main&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  path: </span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;skills/demo&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">})</span></span></code></pre></div><p>本地 resolver 收到 <code>{ source: &#39;local&#39;, files }</code>。各输入的完整类型见下方 API。</p><p>下面的 Demo 使用可手动完成的本地 Promise 展示解析中、成功、失败和重试，不依赖网络。失败后可以再次点击导入；外部“重置示例”会清空结果。</p>`,14)),p(i(t(u),null,null,512),[[h,s.value]]),i(d,null,{default:n(()=>[i(t(m),{title:"自定义解析状态与重试",description:"控制解析结果，观察加载、错误、成功和再次尝试。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[6]||(e[6]=()=>{s.value=!1}),vueCode:t(B)},c({_:2},[y.value?{name:"vue",fn:n(()=>[i(t(y))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[14]||(e[14]=l(`<p>默认解析超时为 30 秒，可通过 <code>resolve-timeout</code> 调整；设为 <code>0</code> 表示不超时。超时后组件停止等待并忽略晚到结果，但不会取消已发出的请求。切换 <code>source</code> 会清空组件内的文件选择、GitHub 地址和错误；容器关闭后若任务仍要继续，应用应自行持有任务并提供后续通知。组件卸载后不再显示解析反馈。</p><h2 id="可访问性与设计约束" tabindex="-1">可访问性与设计约束 <a class="header-anchor" href="#可访问性与设计约束" aria-label="Permalink to &quot;可访问性与设计约束&quot;">​</a></h2><p>本地文件选择区支持键盘访问；移除文件夹后焦点回到上传入口。GitHub 地址无效时输入框会标记错误并获得焦点，解析错误以可见提示呈现。解析期间提交按钮不可用，用户可以在失败后修改输入并重试。</p><p>查看模式下，文件树中的文件和文件夹按钮支持键盘操作；内容预览区域可聚焦并在自身区域内滚动，适合阅读和复制长文本。不要把预览区域的 Ctrl+A/Command+A 当作“只选正文”的契约；需要精确编辑或全选正文时，请切换到源码编辑或文本编辑控件。文件树和内容预览区域在自身区域内滚动，不会无限拉长详情。文件浏览区域默认最小高度为 <code>500px</code>、最大高度为 <code>600px</code>，可用下方 CSS 变量调整。导入器将 YAML 头部解析为名称和描述，因此此处展示的是 <code>instructions</code> 正文。资源路径允许换行。查看模式下详情只展示内容；页面或弹窗的标题、关闭按钮、焦点返回和持久化由宿主及应用负责。</p><h2 id="api" tabindex="-1">API <a class="header-anchor" href="#api" aria-label="Permalink to &quot;API&quot;">​</a></h2><p>组件和以下类型均从 <code>@opentiny/tiny-robot</code> 导入；示例使用 <code>TrSkillImportForm</code>、<code>TrSkillExtensionDetail</code> 及对应的 <code>&lt;tr-skill-import-form&gt;</code>、<code>&lt;tr-skill-extension-detail&gt;</code> 标签。组件没有公开 Expose 方法。</p><h3 id="skillimportform" tabindex="-1">SkillImportForm <a class="header-anchor" href="#skillimportform" aria-label="Permalink to &quot;SkillImportForm&quot;">​</a></h3><h4 id="props" tabindex="-1">Props <a class="header-anchor" href="#props" aria-label="Permalink to &quot;Props&quot;">​</a></h4><table tabindex="0"><thead><tr><th>属性名</th><th>说明</th><th>类型</th><th>默认值</th><th>必填</th></tr></thead><tbody><tr><td><code>source</code></td><td>导入来源；切换时重置组件内的草稿、解析结果和错误。</td><td><code>SkillImportFormSource</code></td><td><code>&#39;local&#39;</code></td><td>否</td></tr><tr><td><code>max-upload-size</code></td><td>文件夹文件总大小及所选压缩包大小上限；默认 Kit 解析器也将其作为解压内容上限。自定义解析器应遵守传入值。</td><td><code>number</code></td><td><code>10485760</code>（10 MB）</td><td>否</td></tr><tr><td><code>resolve-timeout</code></td><td>解析超时毫秒数；<code>0</code> 表示不超时。超时不取消在途请求，但组件会忽略其晚到结果。</td><td><code>number</code></td><td><code>30000</code>（30 秒）</td><td>否</td></tr><tr><td><code>resolve-skill</code></td><td>自定义异步解析器；未提供时使用 kit 默认解析器，并在线解析 GitHub URL 中的真实 ref 与目录边界。</td><td><code>SkillResolver</code></td><td>kit 默认解析器</td><td>否</td></tr></tbody></table><h4 id="events" tabindex="-1">Events <a class="header-anchor" href="#events" aria-label="Permalink to &quot;Events&quot;">​</a></h4><table tabindex="0"><thead><tr><th>事件名</th><th>触发时机</th><th>回调参数</th></tr></thead><tbody><tr><td><code>submit</code></td><td>本地文件夹或压缩包解析成功且用户点击“确定”，或 GitHub 地址解析成功后；应用需自行保存定义。</td><td><code>(definition: SkillDefinition) =&gt; void</code></td></tr><tr><td><code>cancel</code></td><td>用户在本地文件夹或压缩包导入界面点击“取消”时；组件不自行关闭宿主或清空草稿。</td><td><code>() =&gt; void</code></td></tr></tbody></table><h4 id="css-variables" tabindex="-1">CSS Variables <a class="header-anchor" href="#css-variables" aria-label="Permalink to &quot;CSS Variables&quot;">​</a></h4><table tabindex="0"><thead><tr><th>变量名</th><th>说明</th><th>默认值</th></tr></thead><tbody><tr><td><code>--tr-skill-import-form-primary-color</code></td><td>导入表单的强调色；未设置时跟随主题主文本色。</td><td><code>var(--tr-text-primary, #191919)</code></td></tr><tr><td><code>--tr-skill-import-form-primary-text-color</code></td><td>导入表单主按钮的文字色。</td><td><code>var(--tr-container-bg-default, #fff)</code></td></tr></tbody></table><h4 id="types" tabindex="-1">Types <a class="header-anchor" href="#types" aria-label="Permalink to &quot;Types&quot;">​</a></h4><table tabindex="0"><thead><tr><th>类型名</th><th>类型或签名</th><th>说明</th></tr></thead><tbody><tr><td><code>SkillFileKind</code></td><td>union</td><td><code>&#39;text&#39; | &#39;binary&#39;</code>。</td></tr><tr><td><code>SkillResourceDescriptor</code></td><td>union</td><td>资源路径、标识、元数据及按种类区分的内容读取方式。</td></tr><tr><td><code>SkillDefinition</code></td><td>interface</td><td>解析完成的 Skill 定义。</td></tr><tr><td><code>SkillImportFormSource</code></td><td>union</td><td><code>&#39;local&#39; | &#39;archive&#39; | &#39;github&#39;</code>。</td></tr><tr><td><code>SkillImportFormInput</code></td><td>union</td><td>解析器收到的本地文件、归档文件，或 GitHub URL 与仓库标识。</td></tr><tr><td><code>SkillResolver</code></td><td>function</td><td>接收 <code>SkillImportFormInput</code>，异步返回 <code>SkillDefinition</code>。</td></tr><tr><td><code>SkillImportFormProps</code></td><td>interface</td><td>导入组件的公开 Props。</td></tr><tr><td><code>SkillImportFormEmits</code></td><td>interface</td><td><code>submit</code> 和 <code>cancel</code> 的公开事件签名。</td></tr></tbody></table><p>以下是 <code>SkillDefinition</code>、<code>SkillImportFormInput</code> 与 <code>SkillResolver</code> 的完整定义：</p><div class="language-ts vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">ts</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">interface</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> SkillDefinition</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> {</span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">  name</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> string</span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">  description</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> string</span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">  instructions</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> string</span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">  resources</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">?:</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> SkillResourceDescriptor</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">[]</span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">  directories</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">?:</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> string</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">[]</span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">  metadata</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">?:</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> Record</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&lt;</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">string</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">, </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">unknown</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&gt;</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">}</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">type</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> SkillImportFormInput</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> =</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">  |</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> { </span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">source</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> &#39;local&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">; </span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">files</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> File</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">[] }</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">  |</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> { </span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">source</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> &#39;archive&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">; </span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">file</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> File</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">; </span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">maxUncompressedSize</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> number</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> }</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">  |</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> { </span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">source</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> &#39;github&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">; </span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">url</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> string</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">; </span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">repo</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> string</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> }</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">type</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> SkillResolver</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> =</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> (</span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">input</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> SkillImportFormInput</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">) </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=&gt;</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> Promise</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&lt;</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">SkillDefinition</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&gt;</span></span></code></pre></div><p><code>SkillResourceDescriptor</code> 的公共字段与按种类区分的内容要求如下。资源需要稳定的 <code>resourceId</code> 和相对路径 <code>path</code>；文本资源至少提供 <code>text</code> 或 <code>readText()</code>，二进制资源至少提供 <code>binary</code> 或 <code>readBinary()</code>。两种资源均可补充另一种内容表示。</p><table tabindex="0"><thead><tr><th>字段</th><th>类型</th><th>说明</th><th>必填</th></tr></thead><tbody><tr><td><code>path</code></td><td><code>string</code></td><td>资源相对路径。</td><td>是</td></tr><tr><td><code>kind</code></td><td><code>SkillFileKind</code></td><td>文本或二进制种类。</td><td>是</td></tr><tr><td><code>resourceId</code></td><td><code>string</code></td><td>稳定的资源标识。</td><td>是</td></tr><tr><td><code>text</code> / <code>readText</code></td><td><code>string</code> / <code>() =&gt; Promise&lt;string&gt;</code></td><td>文本资源至少提供一种。</td><td>文本资源是</td></tr><tr><td><code>binary</code> / <code>readBinary</code></td><td><code>Uint8Array</code> / <code>() =&gt; Promise&lt;Uint8Array&gt;</code></td><td>二进制资源至少提供一种。</td><td>二进制资源是</td></tr><tr><td><code>mimeType</code></td><td><code>string</code></td><td>MIME 类型。</td><td>否</td></tr><tr><td><code>size</code></td><td><code>number</code></td><td>文件大小，字节。</td><td>否</td></tr><tr><td><code>lastModified</code></td><td><code>number</code></td><td>最后修改时间数值。</td><td>否</td></tr><tr><td><code>metadata</code></td><td><code>Record&lt;string, unknown&gt;</code></td><td>附加元数据。</td><td>否</td></tr></tbody></table><h3 id="skillextensiondetail" tabindex="-1">SkillExtensionDetail <a class="header-anchor" href="#skillextensiondetail" aria-label="Permalink to &quot;SkillExtensionDetail&quot;">​</a></h3><h4 id="props-1" tabindex="-1">Props <a class="header-anchor" href="#props-1" aria-label="Permalink to &quot;Props&quot;">​</a></h4><table tabindex="0"><thead><tr><th>属性名</th><th>说明</th><th>类型</th><th>默认值</th><th>必填</th></tr></thead><tbody><tr><td><code>definition</code></td><td>要展示的完整 Skill 定义；组件不加载或修改它。</td><td><code>SkillDefinition</code></td><td>—</td><td>是</td></tr><tr><td><code>updated-at</code></td><td>已格式化的更新时间文本；未提供时不显示。</td><td><code>string</code></td><td>—</td><td>否</td></tr><tr><td><code>mode</code></td><td>详情模式。<code>view</code> 只查看；<code>edit</code> 显示编辑和文件树操作入口。</td><td><code>&#39;view&#39; | &#39;edit&#39;</code></td><td><code>&#39;view&#39;</code></td><td>否</td></tr></tbody></table><h4 id="types-1" tabindex="-1">Types <a class="header-anchor" href="#types-1" aria-label="Permalink to &quot;Types&quot;">​</a></h4><table tabindex="0"><thead><tr><th>类型名</th><th>类型或签名</th><th>说明</th></tr></thead><tbody><tr><td><code>SkillExtensionDetailProps</code></td><td>interface</td><td>详情的公开 Props。</td></tr><tr><td><code>SkillFileActionType</code></td><td>union</td><td><code>&#39;create-file&#39; | &#39;create-folder&#39; | &#39;delete-file&#39; | &#39;delete-folder&#39; | &#39;rename&#39;</code>。</td></tr><tr><td><code>SkillFileAction</code></td><td>interface</td><td>文件树操作的完整载荷：<code>type</code>、<code>target</code>、<code>path</code> 和可选的 <code>nextPath</code>。</td></tr><tr><td><code>SkillResourceDescriptor</code></td><td>union</td><td>资源文件描述，区分文本/二进制内容，并支持直接或懒加载读取。</td></tr><tr><td><code>SkillExtensionDetailSlots</code></td><td>interface</td><td>Skill 详情组件插槽的类型。</td></tr><tr><td><code>SkillVisualEditorSlotProps</code></td><td>interface</td><td>可视化编辑器插槽接收的草稿、当前文件路径和更新方法。</td></tr></tbody></table><h4 id="slots" tabindex="-1">Slots <a class="header-anchor" href="#slots" aria-label="Permalink to &quot;Slots&quot;">​</a></h4><table tabindex="0"><thead><tr><th>插槽名</th><th>说明</th><th>作用域参数</th></tr></thead><tbody><tr><td><code>visual-editor</code></td><td>自定义 Markdown 可视化编辑器；未提供时使用内置 Tiptap 编辑器。</td><td><code>SkillVisualEditorSlotProps</code></td></tr></tbody></table><p><code>visual-editor</code> 插槽参数：</p><div class="language-ts vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">ts</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">interface</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> SkillVisualEditorSlotProps</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> {</span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">  content</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> string</span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">  filePath</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> string</span></span>
<span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">  updateContent</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> (</span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">content</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> string</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">) </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=&gt;</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> void</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">}</span></span></code></pre></div><p>在已启用编辑的详情组件中，可用 <code>visual-editor</code> 插槽替换内置可视化编辑器。插槽需要把编辑器内容写回 <code>updateContent</code>；<code>filePath</code> 用于判断当前编辑的是哪个文件：</p><div class="language-vue vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">vue</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&lt;</span><span style="--shiki-light:#22863A;--shiki-dark:#85E89D;">tr-skill-extension-detail</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> mode</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">=</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&quot;edit&quot;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> :</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">definition</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">=</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&quot;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">definition</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&quot;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> @</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">save</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">=</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&quot;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">handleSave</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&quot;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&gt;</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  &lt;template #visual-editor=&quot;{ content, filePath, updateContent }&quot;&gt;</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">    &lt;MyMarkdownEditor :file-path=&quot;filePath&quot; :model-value=&quot;content&quot; @update:model-value=&quot;updateContent&quot; /&gt;</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  &lt;/template&gt;</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&lt;/</span><span style="--shiki-light:#22863A;--shiki-dark:#85E89D;">tr-skill-extension-detail</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&gt;</span></span></code></pre></div><p>文件树操作事件的载荷示例：</p><div class="language-ts vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">ts</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">interface</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> SkillFileAction</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> {</span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">  type</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> SkillFileActionType</span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">  target</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> &#39;file&#39;</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> |</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> &#39;folder&#39;</span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">  path</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> string</span></span>
<span class="line"><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">  nextPath</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">?:</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> string</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">}</span></span></code></pre></div><p>例如重命名文件时，<code>file-action</code> 的载荷是：</p><div class="language-ts vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">ts</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">const</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> action</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">:</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> SkillFileAction</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> =</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> {</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  type: </span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;rename&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  target: </span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;file&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  path: </span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;references/style.md&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  nextPath: </span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;references/writing-style.md&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">}</span></span></code></pre></div><h4 id="events-1" tabindex="-1">Events <a class="header-anchor" href="#events-1" aria-label="Permalink to &quot;Events&quot;">​</a></h4><table tabindex="0"><thead><tr><th>事件名</th><th>什么时候触发</th><th>参数</th></tr></thead><tbody><tr><td><code>save</code></td><td>编辑内容或文件树操作产生新定义时；应用应保存定义并更新传入的 <code>definition</code>。</td><td><code>(definition: SkillDefinition) =&gt; void</code></td></tr><tr><td><code>file-action</code></td><td>用户执行新增、删除或重命名文件/文件夹后触发；组件同时通过 <code>save</code> 提供更新后的定义。该事件用于获知操作，持久化仍由应用在 <code>save</code> 中完成。</td><td><code>(action: SkillFileAction) =&gt; void</code></td></tr></tbody></table><p>文件树中的文件夹支持新增文件夹、新增文件、删除和重命名；文件支持删除和重命名。名称只能包含英文字母、数字、下划线、中划线和点号；新增文本文件及文本文件重命名仅支持 <code>.md</code>、<code>.txt</code>、<code>.json</code> 后缀。删除操作会显示危险色菜单项，根目录 <code>SKILL.md</code> 不提供这些操作。文件树操作会立即反映在组件中，并通过 <code>save</code> 事件提供更新后的定义，同时通过 <code>file-action</code> 事件通知业务。删除目录中的最后一个文件不会自动删除该目录；<code>directories</code> 可显式保留这一目录项。</p><p><code>updated-at</code> 只展示传入文本，不自行格式化日期。选择资源文件时，组件会读取定义提供的内容；Markdown 文本按格式化内容显示，其他文本显示为纯文本，图片可预览，其他二进制文件提供下载。图片预览要求二进制内容有效且 <code>mimeType</code> 以 <code>image/</code> 开头；二进制资源缺少图片 MIME 类型时不会强制预览，而是提供下载。</p><h4 id="css-variables-1" tabindex="-1">CSS Variables <a class="header-anchor" href="#css-variables-1" aria-label="Permalink to &quot;CSS Variables&quot;">​</a></h4><table tabindex="0"><thead><tr><th>变量名</th><th>说明</th><th>默认值</th></tr></thead><tbody><tr><td><code>--tr-skill-extension-detail-content-min-height</code></td><td>文件浏览区域的最小高度，避免切换到编辑态时页面跳动。</td><td><code>500px</code></td></tr><tr><td><code>--tr-skill-extension-detail-content-max-height</code></td><td>文件浏览区域（目录树和内容预览）的最大高度。</td><td><code>600px</code></td></tr></tbody></table><p>开发者可在组件或外层容器上设置此变量，例如：</p><div class="language-vue vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">vue</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">&lt;</span><span style="--shiki-light:#22863A;--shiki-dark:#85E89D;">tr-skill-extension-detail</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">  :</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">definition</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">=</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&quot;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">definition</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&quot;</span></span>
<span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">  style</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">=</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&quot;</span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">--tr-skill-extension-detail-content-min-height</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">: </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">500</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">px</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">; </span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">--tr-skill-extension-detail-content-max-height</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">: </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">600</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">px</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&quot;</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">/&gt;</span></span></code></pre></div>`,42))])}}});export{X as __pageData,G as default};
