---
outline: [1, 3]
---

# Sender 迁移指南

:::info 组件定位
`SenderCompat` 是为 v0.3.x 用户提供的**过渡期兼容组件**。

它保留了 v0.3.x 的大部分 API，让你：
- ✅ 快速升级到 v0.4 的底层实现
- ✅ 保持现有代码最小改动
- ✅ 为将来完全升级到 v0.4 Sender 做准备

**推荐迁移路径：** v0.3.x Sender → SenderCompat (快速) → v0.4 Sender (最终)
:::

## 快速开始

### 第一步：修改导入语句

```typescript
// ❌ 旧代码 (v0.3.x)
import { TrSender } from '@opentiny/tiny-robot'

// ✅ 新代码 (使用 SenderCompat)
import { TrSenderCompat as TrSender } from '@opentiny/tiny-robot'
```

### 第二步：处理破坏性变更 {#第二步-处理破坏性变更}

:::warning 重要提示
虽然大部分 API 保持兼容，但以下 5 个破坏性变更**必须处理**才能正常工作：
:::

#### 1. 紧凑模式实现方式

**v0.3.x 用法：**
```vue
<tr-sender class="tr-sender-compact" mode="single" />
```

**SenderCompat 用法：**
```vue
<tr-sender-compat size="small" mode="single" />
<!-- 或使用别名 -->
<tr-sender size="small" mode="single" />
```

---

#### 2. 装饰性内容插槽

**v0.3.x 用法：**
```vue
<tr-sender :allow-speech="false">
  <template #decorativeContent>
    缴费服务正在进行中，<a href="#">点击前往</a>
  </template>
</tr-sender>
```

**SenderCompat 用法：**
```vue
<tr-sender-compat :disabled="true">
  <template #content>
    缴费服务正在进行中，<a href="#">点击前往</a>
  </template>
</tr-sender-compat>
```

---

#### 3. 模板数据设置方法

**v0.3.x 用法：**
```typescript
// 推荐：修改 templateData 的值
templateData.value = data
senderRef.value?.activateTemplateFirstField()
```

**SenderCompat 用法：**
```typescript
// 推荐：使用新增的便捷方法
senderRef.value?.setTemplateData(data)
```

:::tip 数据结构说明
SenderCompat 保持 v0.3.x 的数据结构：
```typescript
// ✅ SenderCompat 使用
{ type: 'template', content: '...' }

// ⚠️ v0.4 Sender 使用（注意类型名变更）
{ type: 'block', content: '...' }
```
详见 [模板填充迁移](#模板迁移)
:::

---

#### 4. 插槽名称变更

| v0.3.x 插槽 | SenderCompat 替代方案 | 说明 |
|------------|----------------------|------|
| `#actions` | `#actions-inline` | 单行模式操作按钮区域 |
| `#footer-left` | `#footer` | 底部左侧区域 |
| `#decorativeContent` | `#content` (需配合 `disabled`) | 自定义编辑器内容 |

**示例：**

```vue
<!-- ❌ v0.3.x -->
<tr-sender>
  <template #actions>
    <custom-button />
  </template>
</tr-sender>

<!-- ✅ SenderCompat -->
<tr-sender-compat>
  <template #actions-inline>
    <custom-button />
  </template>
</tr-sender-compat>
```

---

#### 5. 移除不必要的 key 绑定

**v0.3.x 用法：**
```vue
<!-- 模式切换时需要强制重新渲染 -->
<tr-sender :key="mode" :mode="mode" />
```

**SenderCompat 用法：**
```vue
<!-- 内部已优化，无需 key -->
<tr-sender-compat :mode="mode" />
```

---

## 完整迁移方案 {#完整迁移方案}

如果你准备好完全升级到 v0.4 Sender，这里是详细的迁移方案。

### 迁移路径对比

```
方案 A：快速迁移（当前）
v0.3.x Sender → SenderCompat (改导入，小调整)

方案 B：完全升级（目标）
SenderCompat → v0.4 Sender (使用新 API)
```

---

### 1. 语音输入迁移 {#语音输入迁移}

**SenderCompat（当前）：**
```vue
<template>
  <tr-sender-compat
    :allow-speech="true"
    :speech="{ lang: 'zh-CN', continuous: true }"
    @speech-start="onStart"
    @speech-end="onEnd"
    @speech-error="onError"
  />
</template>

<script setup>
const onStart = () => { console.log('开始录音') }
const onEnd = (transcript) => { console.log('识别结果:', transcript) }
const onError = (error) => { console.error('识别错误:', error) }
</script>
```

**v0.4 Sender（目标）：**
```vue
<template>
  <tr-sender>
    <template #footer>
      <voice-button
        :speech-config="{ lang: 'zh-CN', continuous: true }"
        @speech-start="onStart"
        @speech-end="onEnd"
        @speech-error="onError"
      />
    </template>
  </tr-sender>
</template>

<script setup>
import { VoiceButton } from '@opentiny/tiny-robot'

const onStart = () => { console.log('开始录音') }
const onEnd = (transcript) => { console.log('识别结果:', transcript) }
const onError = (error) => { console.error('识别错误:', error) }
</script>
```

**变更说明：**
- ❌ 移除 `allow-speech` prop
- ❌ 移除 `speech` prop
- ❌ 移除 `@speech-*` 事件
- ✅ 导入并使用独立的 `VoiceButton` 组件
- ✅ 通过 `footer` 插槽添加
- ✅ 使用 `speech-config` prop 替代 `speech`
- ✅ 事件绑定在 `VoiceButton` 上

---

### 2. 文件上传迁移 {#文件上传迁移}

**SenderCompat（当前）：**
```vue
<template>
  <tr-sender-compat
    :allow-files="true"
    :button-group="{ file: { accept: 'image/*', multiple: true } }"
    @files-selected="onFilesSelected"
  />
</template>

<script setup>
const onFilesSelected = (files) => {
  console.log('选择的文件:', files)
}
</script>
```

**v0.4 Sender（目标）：**
```vue
<template>
  <tr-sender>
    <template #footer>
      <upload-button
        accept="image/*"
        :multiple="true"
        @select="onFilesSelected"
      />
    </template>
  </tr-sender>
</template>

<script setup>
import { UploadButton } from '@opentiny/tiny-robot'

const onFilesSelected = (files) => {
  console.log('选择的文件:', files)
}
</script>
```

**变更说明：**
- ❌ 移除 `allow-files` prop
- ❌ 移除 `button-group.file` 配置
- ❌ 移除 `@files-selected` 事件
- ✅ 导入并使用独立的 `UploadButton` 组件
- ✅ 配置项扁平化（accept、multiple 作为独立 prop）
- ✅ 使用 `@select` 事件替代 `@files-selected`

---

### 3. 按钮配置迁移 {#按钮配置迁移}

**SenderCompat（当前）：**
```vue
<tr-sender-compat
  :button-group="{
    submit: { disabled: true, tooltip: '请先输入内容' },
    voice: { icon: customIcon }
  }"
/>
```

**v0.4 Sender（目标）：**
```vue
<tr-sender
  :default-actions="{
    submit: { disabled: true, tooltip: '请先输入内容' }
  }"
>
  <template #footer>
    <voice-button :icon="customIcon" />
  </template>
</tr-sender>
```

**变更说明：**
- ❌ 移除 `button-group` prop
- ✅ 使用 `default-actions` 配置默认按钮（clear、submit）
- ✅ 增强按钮（voice、upload）通过插槽添加

---

### 4. 智能联想迁移 {#联想迁移}

**SenderCompat（当前）：**
```vue
<template>
  <tr-sender-compat
    v-model="inputText"
    :suggestions="filteredSuggestions"
    :suggestion-popup-width="500"
    :active-suggestion-keys="['Enter']"
    @suggestion-select="onSelect"
  />
</template>

<script setup>
import { ref, computed } from 'vue'

const inputText = ref('')
const allSuggestions = [
  { content: 'ECS-云服务器卡顿问题' },
  { content: 'CDN-权限管理' }
]

const filteredSuggestions = computed(() => {
  if (!inputText.value) return []
  return allSuggestions.filter(s =>
    s.content.includes(inputText.value)
  )
})

const onSelect = (value) => {
  console.log('选中:', value)
}
</script>
```

**v0.4 Sender（目标）：**
```vue
<template>
  <tr-sender
    v-model="inputText"
    :extensions="extensions"
  />
</template>

<script setup>
import { ref } from 'vue'
import { Sender } from '@opentiny/tiny-robot'

const inputText = ref('')
const allSuggestions = [
  { content: 'ECS-云服务器卡顿问题' },
  { content: 'CDN-权限管理' }
]

const extensions = [
  Sender.Suggestion.configure({
    items: allSuggestions,
    filterFn: (items, query) => {
      if (!query) return []
      return items.filter(s => s.content.includes(query))
    },
    popupWidth: 500,
    activeSuggestionKeys: ['Enter'],
    onSelect: (item) => {
      console.log('选中:', item.content)
    }
  })
]
</script>
```

**变更说明：**
- ❌ 移除 `suggestions` prop
- ❌ 移除 `suggestion-popup-width` prop
- ❌ 移除 `active-suggestion-keys` prop
- ❌ 移除 `@suggestion-select` 事件
- ✅ 使用 `extensions` + `Suggestion.configure()` 配置
- ✅ 过滤逻辑通过 `filterFn` 实现
- ✅ 使用 `onSelect` 回调替代事件

---

### 5. 模板填充迁移 {#模板迁移}

**SenderCompat（当前）：**
```vue
<template>
  <tr-sender-compat
    ref="senderRef"
    v-model:template-data="templateData"
  />
  <button @click="setTemplate">设置模板</button>
</template>

<script setup>
import { ref } from 'vue'

const senderRef = ref()
const templateData = ref([])

const setTemplate = () => {
  senderRef.value?.setTemplateData([
    { type: 'text', content: '请帮我' },
    { type: 'template', content: '翻译' }
  ])
}
</script>
```

**v0.4 Sender（目标）：**
```vue
<template>
  <tr-sender :extensions="extensions" />
  <button @click="setTemplate">设置模板</button>
</template>

<script setup>
import { ref } from 'vue'
import { Sender } from '@opentiny/tiny-robot'

const templateData = ref([])

const extensions = [
  Sender.Template.configure({
    items: templateData  // 响应式 ref，自动同步
  })
]

const setTemplate = () => {
  templateData.value = [
    { type: 'text', content: '请帮我' },
    { type: 'block', content: '翻译' }  // ⚠️ 注意：type 从 'template' 改为 'block'
  ]
  // ✅ 自动激活第一个字段，无需手动调用
}
</script>
```

**变更说明：**
- ❌ 移除 `v-model:template-data`
- ❌ 移除 `activateTemplateFirstField()` 方法
- ❌ 移除 `setTemplateData()` 便捷方法
- ✅ 使用 `extensions` + `Template.configure()` 配置
- ✅ 支持响应式 ref，数据变化自动更新
- ✅ 自动激活第一个可编辑字段
- ⚠️ **数据结构变更**：`type: 'template'` → `type: 'block'`

---

### 6. 主题配置迁移 {#主题迁移}

**v0.4 Sender（目标）：**
```vue
<template>
  <theme-provider theme="dark">
    <tr-sender />
  </theme-provider>
</template>

<script setup>
import { ThemeProvider } from '@opentiny/tiny-robot'
</script>
```

**变更说明：**
- ❌ 移除 `theme` prop
- ✅ 使用 `ThemeProvider` 包裹组件
- ✅ 支持全局主题配置，所有子组件自动继承

---

## v0.4 已移除的 API {#已移除的-api}

以下列表集中记录 v0.4 已移除的入口及替代方案。

### Props

| 属性名               | 原说明           | 替代方案                                                         |
| -------------------- | ---------------- | ---------------------------------------------------------------- |
| allowSpeech          | 是否开启语音输入 | [使用 VoiceButton 组件](./sender#语音输入迁移)         |
| speech               | 语音识别配置     | [使用 VoiceButton.speechConfig](./sender#语音输入迁移) |
| allowFiles           | 是否允许文件上传 | [使用 UploadButton 组件](./sender#文件上传迁移)        |
| buttonGroup          | 按钮组配置       | [使用 defaultActions 和插槽](./sender#按钮配置迁移)    |
| theme                | 主题样式         | [使用 ThemeProvider 包裹](./sender#主题迁移)           |
| suggestions          | 输入建议列表     | [使用 Suggestion 扩展](./sender#联想迁移)              |
| suggestionPopupWidth | 建议弹窗宽度     | [使用 Suggestion 扩展配置](./sender#联想迁移)          |
| activeSuggestionKeys | 激活建议项的按键 | [使用 Suggestion 扩展配置](./sender#联想迁移)          |
| templateData         | 模板数据         | [使用 Template 扩展](./sender#模板迁移)                |

### Slots

| 插槽名称          | 替代方案                    |
| ----------------- | --------------------------- |
| actions           | 改用 `actions-inline`       |
| footer-left       | 改用 `footer`               |
| decorativeContent | 改用 `disabled` + `content` |

### Events

| 事件名            | 替代方案                                    |
| ----------------- | ------------------------------------------- |
| change            | 使用 `blur` 事件                            |
| files-selected    | 使用 `UploadButton` 的 `select` 事件        |
| speech-start      | 使用 `VoiceButton` 的 `speech-start` 事件   |
| speech-end        | 使用 `VoiceButton` 的 `speech-end` 事件     |
| speech-interim    | 使用 `VoiceButton` 的 `speech-interim` 事件 |
| speech-error      | 使用 `VoiceButton` 的 `speech-error` 事件   |
| suggestion-select | 使用 `Suggestion` 扩展的 `onSelect` 回调    |

### Methods

| 方法名                     | 替代方案                   |
| -------------------------- | -------------------------- |
| startSpeech                | 使用 `VoiceButton.start()` |
| stopSpeech                 | 使用 `VoiceButton.stop()`  |
| activateTemplateFirstField | 自动处理，无需调用         |
