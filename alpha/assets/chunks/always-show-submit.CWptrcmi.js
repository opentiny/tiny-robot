const n=`<script setup lang="ts">
import { TrSender } from '@opentiny/tiny-robot'
<\/script>

<template>
  <div class="demo-container">
    <section>
      <p>默认行为：空输入时隐藏发送按钮</p>
      <TrSender placeholder="输入内容..." />
    </section>
    <section>
      <p>alwaysShowSubmit：空输入时显示禁用的发送按钮</p>
      <TrSender placeholder="输入内容..." always-show-submit />
    </section>
  </div>
</template>

<style scoped>
.demo-container {
  display: grid;
  gap: 20px;
  padding: 20px;
}

p {
  margin: 0 0 8px;
  color: #606266;
  font-size: 14px;
}
</style>
`;export{n as default};
