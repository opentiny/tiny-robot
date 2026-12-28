<script setup lang="ts">
import { TrDropdownMenu, TrThemeProvider, useTheme, type DropdownMenuItem } from '@opentiny/tiny-robot'
import { defineComponent, h, ref } from 'vue'
import { getThemeStorage } from '../../../theme-storage'

const storage = getThemeStorage()
const showInner = ref(true)
const showMenu = ref(false)
const actions: DropdownMenuItem[] = [{ id: 'rename', text: 'Rename' }]

const ThemeModeButton = defineComponent((_props, { slots }) => {
  const { toggleColorMode } = useTheme()
  return () =>
    h(
      'button',
      { type: 'button', style: { color: 'var(--tr-text-primary)' }, onClick: toggleColorMode },
      slots.default?.(),
    )
})
</script>

<template>
  <section id="theme-provider-outer-target" class="demo-card" data-testid="theme-provider-outer-target">
    <h2>Nested themes</h2>
    <TrThemeProvider
      target-element="#theme-provider-outer-target"
      theme="ocean"
      color-mode="light"
      :storage="storage"
      storage-key="theme-provider-outer"
    >
      <div class="demo-row">
        <ThemeModeButton>Toggle outer theme</ThemeModeButton>
      </div>

      <template v-if="showInner">
        <div id="theme-provider-inner-target" class="demo-row" data-testid="theme-provider-inner-target">
          <TrThemeProvider
            target-element="#theme-provider-inner-target"
            theme="forest"
            color-mode="dark"
            :storage="storage"
            storage-key="theme-provider-inner"
          >
            <ThemeModeButton>Toggle inner theme</ThemeModeButton>
          </TrThemeProvider>
        </div>

        <div class="demo-row">
          <TrDropdownMenu
            data-testid="theme-provider-menu-panel"
            append-to="#theme-provider-inner-target"
            trigger="manual"
            :show="showMenu"
            :items="actions"
          >
            <template #trigger>
              <button type="button" @click="showMenu = !showMenu">Open actions</button>
            </template>
          </TrDropdownMenu>
          <button type="button" data-testid="theme-provider-unmount-inner" @click="showInner = false">
            Unmount inner theme
          </button>
        </div>
      </template>
    </TrThemeProvider>
  </section>
</template>
