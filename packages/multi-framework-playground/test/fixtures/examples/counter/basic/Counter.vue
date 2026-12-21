<script setup lang="ts">
import { ref } from 'vue'
import { label } from './shared/label'

const message = ref('')
</script>

<template>
  <label>预览草稿 <input v-model="message" /></label>
  <p>初始示例</p>
  <p>{{ label }}</p>
</template>
