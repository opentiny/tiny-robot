<script setup lang="ts">
import { computed } from 'vue'
import { resolveBubbleTools } from '@opentiny/tiny-robot-core/bubble'
import { useContentResolver, useBubbleContentRenderer, useOmitMessageFields } from '../composables'
import AskUser from './AskUser.vue'
import { BubbleContentRendererProps } from '../index.type'
import Tool from './Tool.vue'

defineOptions({
  inheritAttrs: false,
})

const props = defineProps<BubbleContentRendererProps>()

const { restMessage, restProps } = useOmitMessageFields(props, ['tool_calls'])
const resolveContent = useContentResolver()
const tools = computed(() => resolveBubbleTools(props.message, resolveContent(props.message), props.contentIndex))
const renderer = useBubbleContentRenderer(restMessage, props.contentIndex)
</script>

<template>
  <component :is="renderer.renderer" v-bind="{ ...renderer.attributes, ...restProps }" />
  <AskUser v-if="tools.syntheticAskUser" v-bind="{ ...$attrs, ...props }" />
  <div v-if="tools.toolCalls.length" class="tr-bubble__tools" v-bind="tools.askUserOwnsAttributes ? {} : $attrs">
    <Tool v-for="{ toolCall, index } in tools.toolCalls" :key="toolCall.id" v-bind="props" :tool-call-index="index" />
  </div>
</template>
