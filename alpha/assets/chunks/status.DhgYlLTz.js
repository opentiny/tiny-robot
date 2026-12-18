const t=`<template>
  <div class="demo-container">
    <div class="demo-section">
      <h4 style="margin: 10px 0">状态展示</h4>

      <tr-attachments v-model:items="statusFiles" variant="card" wrap />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { TrAttachments } from '@opentiny/tiny-robot'
import type { Attachment } from '@opentiny/tiny-robot'

const statusFiles = ref<Attachment[]>([
  {
    size: 1024 * 1024 * 3.5, // 3.5MB
    url: 'https://res.hc-cdn.com/tiny-vue-web-doc/3.23.0.20250521142915/static/images/fruit.jpg',
    status: 'success',
  },

  {
    size: 1024 * 1024 * 3.5, // 3.5MB
    url: 'https://res.hc-cdn.com/tiny-vue-web-doc/3.23.0.20250521142915/static/images/设计2.jpg',
    status: 'uploading',
  },

  {
    size: 1024 * 1024 * 3.5, // 3.5MB
    url: 'https://res.hc-cdn.com/tiny-vue-web-doc/3.23.0.20250521142915/static/images/设计3.jpg',
    status: 'error',
  },
])
<\/script>
`;export{t as default};
