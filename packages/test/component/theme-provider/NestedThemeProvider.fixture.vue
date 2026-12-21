<script setup lang="ts">
import { ref } from 'vue'
import { TrDropdownMenu, TrThemeProvider, type DropdownMenuItem, type ThemeStorage } from '@opentiny/tiny-robot'
import ThemeModeButton from './ThemeModeButton.vue'

const storage: ThemeStorage = window.localStorage
const showInnerProvider = ref(true)
const showMenu = ref(false)
const items: DropdownMenuItem[] = [{ id: 'rename', text: 'Rename' }]
</script>

<template>
  <section id="outer-theme-target" data-testid="outer-theme-target">
    <TrThemeProvider
      target-element="#outer-theme-target"
      theme="ocean"
      color-mode="light"
      :storage="storage"
      storage-key="outer-theme"
    >
      <ThemeModeButton>Toggle outer theme</ThemeModeButton>

      <div v-if="showInnerProvider" id="inner-theme-target" data-testid="inner-theme-target">
        <TrThemeProvider
          target-element="#inner-theme-target"
          theme="forest"
          color-mode="dark"
          :storage="storage"
          storage-key="inner-theme"
        >
          <ThemeModeButton>Toggle inner theme</ThemeModeButton>
        </TrThemeProvider>
      </div>

      <TrDropdownMenu
        v-if="showInnerProvider"
        data-testid="nested-theme-menu-panel"
        append-to="#inner-theme-target"
        trigger="manual"
        :show="showMenu"
        :items="items"
      >
        <template #trigger>
          <button type="button" @click="showMenu = !showMenu">Open actions</button>
        </template>
      </TrDropdownMenu>

      <button v-if="showInnerProvider" type="button" @click="showInnerProvider = false">Unmount inner theme</button>
    </TrThemeProvider>
  </section>
</template>
