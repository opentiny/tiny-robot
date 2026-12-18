import { useVueImportMap as $, useStore as k, File as f } from "@vue/repl";
function I(s) {
  const { tinyRobotVersion: t = "latest" } = s || {};
  return [
    {
      filename: "src/App.vue",
      code: `<template>
  <tr-bubble
    content="TinyVue 是一个轻量级、高性能的 Vue 3 组件库，专为企业级应用设计，由 OpenTiny 开源团队开发维护。"
    style="--tr-bubble-box-bg: var(--tr-color-primary-light)"
  ></tr-bubble>
</template>

<script setup lang="ts">
import { TrBubble } from '@opentiny/tiny-robot'
<\/script>
`
    },
    {
      filename: "src/index.css",
      code: `@import url('https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@${t}/dist/style.css') layer(base);
@import url('https://cdn.jsdelivr.net/npm/@opentiny/vue-theme@3.22.0/index.min.css') layer(base);

@layer base {
  body {
    background-color: #fafafa;
  }

  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }
}
`
    }
  ];
}
function j(s) {
  const t = `const link = document.createElement('link');
link.rel = 'stylesheet';
link.href = ${JSON.stringify(s)};
document.head.appendChild(link);`;
  return `data:text/javascript,${encodeURIComponent(t)}`;
}
function M(s) {
  const { tinyRobotVersion: t, builtinImportMap: e, extraImports: d } = s, l = `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@${t}/dist/vanilla`, p = `@opentiny/tiny-robot-chat@${t}`, a = ["vue", "@opentiny/tiny-robot", "@opentiny/tiny-robot-kit", "@opentiny/tiny-robot-svgs"].join(
    ","
  ), r = "https://esm.sh/monaco-editor@0.57.0", i = `const link = document.createElement('link');
link.rel = 'stylesheet';
link.href = ${JSON.stringify(`${r}/es2022/editor/editor.api.css`)};
await new Promise((resolve, reject) => {
  link.onload = resolve;
  link.onerror = () => reject(new Error('Failed to load Monaco editor styles'));
  document.head.appendChild(link);
});
export * from ${JSON.stringify(`${r}/editor/editor.api?target=es2022`)};`, m = Object.entries(d || {}).map(([o, u]) => ({
    [o]: `https://cdn.jsdelivr.net/npm/${o}@${u}`
  })).reduce((o, u) => ({ ...o, ...u }), {});
  return {
    imports: {
      ...e == null ? void 0 : e.imports,
      // TinyRobot 相关包 - 使用统一版本号
      "@opentiny/tiny-robot": `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@${t}/dist/index.min.js`,
      "@opentiny/tiny-robot/vanilla": `${l}/index.js`,
      "@opentiny/tiny-robot/vanilla/style.css": j(`${l}/style.css`),
      "@opentiny/tiny-robot-chat": `https://esm.sh/${p}?bundle&external=${a}`,
      "@opentiny/tiny-robot-chat/dist/style.css": j(
        `https://cdn.jsdelivr.net/npm/${p}/dist/style.css`
      ),
      "@opentiny/tiny-robot-svgs": `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot-svgs@${t}/dist/tiny-robot-svgs.min.js`,
      "@opentiny/tiny-robot-kit": `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot-kit@${t}/dist/index.mjs`,
      // TinyVue 相关包
      "@opentiny/vue": "https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-pc.mjs",
      "@opentiny/vue-icon": "https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-icon.mjs",
      "@opentiny/vue-locale": "https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-locale.mjs",
      "@opentiny/vue-common": "https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-common.mjs",
      // 其他常用库
      "@opentiny/next-sdk": "https://esm.sh/@opentiny/next-sdk@0.4.11?bundle",
      "@vueuse/core": "https://cdn.jsdelivr.net/npm/@vueuse/core@13/index.iife.min.js",
      dompurify: "https://cdn.jsdelivr.net/npm/dompurify@3/dist/purify.min.js",
      "markdown-it": "https://cdn.jsdelivr.net/npm/markdown-it@14/dist/markdown-it.min.js",
      echarts: "https://cdn.jsdelivr.net/npm/echarts@5/dist/echarts.min.js",
      idb: "https://cdn.jsdelivr.net/npm/idb@8/+esm",
      yaml: "https://cdn.jsdelivr.net/npm/yaml@2/browser/index.min.js",
      "monaco-editor/editor/editor.api": `data:text/javascript,${encodeURIComponent(i)}`,
      "monaco-editor/languages/definitions/typescript/register": `${r}/languages/definitions/typescript/register?bundle=false&target=es2022`,
      // Route the language module's relative editor import to the same bundled
      // API, avoiding duplicate registries and raw CSS imports in the browser.
      [`${r}/es2022/esm/vs/editor/editor.api.nobundle.mjs`]: `data:text/javascript,${encodeURIComponent(i)}`,
      // Tiptap 编辑器相关包 (用于 Sender 组件)
      // 使用 esm.sh CDN，自动处理子路径导入和依赖解析
      // 添加 ?external=vue 参数，避免 Vue 版本冲突
      "@tiptap/core": "https://esm.sh/@tiptap/core@3.17.1",
      "@tiptap/vue-3": "https://esm.sh/@tiptap/vue-3@3.17.1?external=vue",
      "@tiptap/pm/state": "https://esm.sh/@tiptap/pm@3.17.1/state",
      "@tiptap/pm/view": "https://esm.sh/@tiptap/pm@3.17.1/view",
      "@tiptap/pm/model": "https://esm.sh/@tiptap/pm@3.17.1/model",
      "@tiptap/extension-document": "https://esm.sh/@tiptap/extension-document@3.17.1",
      "@tiptap/extension-paragraph": "https://esm.sh/@tiptap/extension-paragraph@3.17.1",
      "@tiptap/extension-text": "https://esm.sh/@tiptap/extension-text@3.17.1",
      "@tiptap/extension-history": "https://esm.sh/@tiptap/extension-history@3.17.1",
      "@tiptap/extension-placeholder": "https://esm.sh/@tiptap/extension-placeholder@3.17.1",
      "@tiptap/extension-character-count": "https://esm.sh/@tiptap/extension-character-count@3.17.1",
      ...m
    }
  };
}
const A = (s) => {
  const { files: t, tinyRobotVersion: e = "latest", vueVersion: d = "latest", extraImports: l } = s, { importMap: p, vueVersion: a, productionMode: r } = $();
  a.value = d, r.value = !0;
  const i = k({
    // pre-set import map
    builtinImportMap: p,
    vueVersion: a
  });
  if (t && t.length > 0) {
    for (const c of t)
      i.addFile(c instanceof f ? c : new f(c.filename, c.code));
    i.setActive(t[0].filename);
  }
  const m = M({
    tinyRobotVersion: e,
    builtinImportMap: p.value,
    extraImports: l
  });
  return i.setImportMap(m), {
    store: i,
    builtinImportMap: p,
    vueVersion: a
  };
}, x = /* @__PURE__ */ new Map();
async function T(s, t = {}) {
  var i, m;
  const { includePrerelease: e = !1, limit: d = 20, includeLatest: l = !0 } = t, p = Array.isArray(e) ? e.join(",") : e, a = `${s}-${p}-${d}-${l}`, r = x.get(a);
  if (r)
    return r;
  try {
    const o = await (await fetch(`https://registry.npmmirror.com/${s}`)).json(), u = (o == null ? void 0 : o.time) || {}, g = (i = o["dist-tags"]) == null ? void 0 : i.latest;
    let y = Object.entries(u).filter(([n]) => n !== "created" && n !== "modified").slice().sort((n, b) => new Date(b[1]).getTime() - new Date(n[1]).getTime()).map(([n]) => n).filter((n) => {
      if (typeof e == "boolean") {
        if (!e && /[a-zA-Z]/.test(n))
          return !1;
      } else if (Array.isArray(e) && /[a-zA-Z]/.test(n) && !e.some(
        (h) => n.includes(`-${h}.`) || n.includes(`-${h}-`) || n.endsWith(`-${h}`)
      ))
        return !1;
      return !0;
    });
    y = y.slice(0, d), l && ((m = o["dist-tags"]) != null && m.latest) && (y.includes("latest") || y.unshift("latest"));
    const v = { versions: y, lastVersion: g };
    return x.set(a, v), v;
  } catch (c) {
    return console.error(`Failed to fetch versions for ${s}:`, c), { versions: ["latest"], lastVersion: void 0 };
  }
}
export {
  M as generateImportMap,
  A as generateStore,
  I as getDefaultFiles,
  T as getVersions
};
