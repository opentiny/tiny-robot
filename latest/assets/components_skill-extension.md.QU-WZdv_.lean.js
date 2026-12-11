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
`,X=JSON.parse('{"title":"Skill 扩展导入与详情","description":"","frontmatter":{"outline":[1,3]},"headers":[],"relativePath":"components/skill-extension.md","filePath":"components/skill-extension.md"}'),P={name:"components/skill-extension.md"},G=Object.assign(P,{setup(w){const y=k();o(async()=>{y.value=(await r(async()=>{const{default:a}=await import("./chunks/resolver-states.CdZ9zsKx.js");return{default:a}},__vite__mapDeps([0,1,2]))).default});const g=k();o(async()=>{g.value=(await r(async()=>{const{default:a}=await import("./chunks/archive-import.D4sOwdHM.js");return{default:a}},__vite__mapDeps([3,1,2]))).default});const E=k();o(async()=>{E.value=(await r(async()=>{const{default:a}=await import("./chunks/github-import.B0y0uIDO.js");return{default:a}},__vite__mapDeps([4,1,2]))).default});const b=k();o(async()=>{b.value=(await r(async()=>{const{default:a}=await import("./chunks/local-import.DCRxc2q_.js");return{default:a}},__vite__mapDeps([5,1,2]))).default});const f=k();o(async()=>{f.value=(await r(async()=>{const{default:a}=await import("./chunks/editing.DVRRVM_j.js");return{default:a}},__vite__mapDeps([6,7,2,1]))).default});const v=k();o(async()=>{v.value=(await r(async()=>{const{default:a}=await import("./chunks/basic.g96WDp6s.js");return{default:a}},__vite__mapDeps([8,1,2]))).default});const s=x(!0),F=k();return o(async()=>{F.value=(await r(async()=>{const{default:a}=await import("./chunks/basic.f8N5U9sn.js");return{default:a}},__vite__mapDeps([9,1,2]))).default}),(a,e)=>{const d=S("ClientOnly");return C(),A("div",null,[e[7]||(e[7]=l("",13)),p(i(t(u),null,null,512),[[h,s.value]]),i(d,null,{default:n(()=>[i(t(m),{title:"最小 Skill 定义",description:"查看 Skill 正文和文本资源。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[0]||(e[0]=()=>{s.value=!1}),vueCode:t(L)},c({_:2},[F.value?{name:"vue",fn:n(()=>[i(t(F))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[8]||(e[8]=l("",5)),p(i(t(u),null,null,512),[[h,s.value]]),i(d,null,{default:n(()=>[i(t(m),{title:"查看 Skill 详情",description:"浏览 Skill 文件树、说明正文、文本资源和图片资源。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[1]||(e[1]=()=>{s.value=!1}),vueCode:t(I)},c({_:2},[v.value?{name:"vue",fn:n(()=>[i(t(v))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[9]||(e[9]=l("",7)),p(i(t(u),null,null,512),[[h,s.value]]),i(d,null,{default:n(()=>[i(t(m),{title:"编辑并恢复 Skill",description:"编辑正文、创建空目录，保存到 Memory Storage 后重新读取。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[2]||(e[2]=()=>{s.value=!1}),vueCode:t(q)},c({_:2},[f.value?{name:"vue",fn:n(()=>[i(t(f))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[10]||(e[10]=l("",13)),p(i(t(u),null,null,512),[[h,s.value]]),i(d,null,{default:n(()=>[i(t(m),{title:"本地文件夹与默认解析器",description:"选择或拖入 Skill 文件夹，确认后在详情文件树中查看正文和资源。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[3]||(e[3]=()=>{s.value=!1}),vueCode:t(T)},c({_:2},[b.value?{name:"vue",fn:n(()=>[i(t(b))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[11]||(e[11]=l("",5)),p(i(t(u),null,null,512),[[h,s.value]]),i(d,null,{default:n(()=>[i(t(m),{title:"从 GitHub 地址导入并查看",description:"导入成功后查看 Skill 正文和资源。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[4]||(e[4]=()=>{s.value=!1}),vueCode:t(D)},c({_:2},[E.value?{name:"vue",fn:n(()=>[i(t(E))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[12]||(e[12]=l("",7)),p(i(t(u),null,null,512),[[h,s.value]]),i(d,null,{default:n(()=>[i(t(m),{title:"导入 Skill 压缩包",description:"选择或拖入归档，解析成功后点击确定查看 Skill 定义。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[5]||(e[5]=()=>{s.value=!1}),vueCode:t(_)},c({_:2},[g.value?{name:"vue",fn:n(()=>[i(t(g))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[13]||(e[13]=l("",14)),p(i(t(u),null,null,512),[[h,s.value]]),i(d,null,{default:n(()=>[i(t(m),{title:"自定义解析状态与重试",description:"控制解析结果，观察加载、错误、成功和再次尝试。",locale:"",select:"vue",order:"vue,react,html",github:"",gitlab:"",theme:"",lightTheme:"",darkTheme:"",stackblitz:"%7B%22show%22%3Afalse%7D",codesandbox:"%7B%22show%22%3Afalse%7D",codeplayer:"%7B%22show%22%3Afalse%7D",playground:"%7B%22show%22%3Atrue%7D",files:"%7B%22vue%22%3A%7B%7D%2C%22react%22%3A%7B%7D%2C%22html%22%3A%7B%7D%7D",scope:"",htmlWriteWay:"write",background:"undefined",visible:!0,onMount:e[6]||(e[6]=()=>{s.value=!1}),vueCode:t(B)},c({_:2},[y.value?{name:"vue",fn:n(()=>[i(t(y))]),key:"0"}:void 0]),1032,["vueCode"])]),_:1}),e[14]||(e[14]=l("",42))])}}});export{X as __pageData,G as default};
