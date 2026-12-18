const t=`<script setup lang="ts">
import { ref } from 'vue'

const count = ref(0)
<\/script>

<template>
  <button type="button" class="framework-counter" @click="count++">点击次数：{{ count }}</button>
</template>

<style scoped>
/* @example-styles */
</style>
`;export{t as default};
