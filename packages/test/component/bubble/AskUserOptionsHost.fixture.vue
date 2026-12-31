<script setup lang="ts">
import { createApp, defineComponent, h, onBeforeUnmount, onMounted, ref, type App } from 'vue'
import { TrAskUserOptions } from '@opentiny/tiny-robot'
import AskUserOptionsFixture from './AskUserOptions.fixture.vue'

const props = defineProps<{ globalControls?: boolean; twoApps?: boolean }>()
const host = ref<HTMLElement>()
const apps: App[] = []

onMounted(() => {
  for (const element of host.value!.children) {
    const heading = element.getAttribute('data-heading')!
    const value = ref<string>()
    const app = createApp({
      render: () => [
        h(TrAskUserOptions, {
          heading,
          options: ['undefined', 'null'].map((label) => ({ label, value: label })),
          modelValue: value.value,
          'onUpdate:modelValue': (next: string | string[]) => {
            if (typeof next === 'string') value.value = next
          },
        }),
        h('output', value.value),
        props.globalControls && h(AskUserOptionsFixture),
      ],
    })
    if (props.globalControls) {
      // 模拟宿主 UI 库，Label 只显示文字，Button 消费 type 属性。
      for (const [name, tag] of Object.entries({ Label: 'span', Button: 'button' })) {
        app.component(
          name,
          defineComponent({
            props: ['type'],
            setup:
              (_, { slots }) =>
              () =>
                h(tag, slots.default?.()),
          }),
        )
      }
    }
    app.mount(element)
    apps.push(app)
  }
})
onBeforeUnmount(() => apps.forEach((app) => app.unmount()))
</script>

<template>
  <div ref="host">
    <div data-heading="默认值"></div>
    <div v-if="twoApps" data-heading="备用值"></div>
  </div>
</template>
