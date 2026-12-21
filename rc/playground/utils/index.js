import { useVueImportMap as $, useStore as M, File as j } from "@vue/repl";
function V(s) {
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
      code: `@import url('https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@${t}/dist/style.css');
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
function C(s) {
  const { tinyRobotVersion: t, builtinImportMap: e, extraImports: n } = s, o = `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@${t}/dist/vanilla`, c = `const link = document.createElement('link');
link.rel = 'stylesheet';
link.href = ${JSON.stringify(`${o}/style.css`)};
document.head.appendChild(link);`, r = "https://esm.sh/monaco-editor@0.57.0", p = `const link = document.createElement('link');
link.rel = 'stylesheet';
link.href = ${JSON.stringify(`${r}/es2022/editor/editor.api.css`)};
await new Promise((resolve, reject) => {
  link.onload = resolve;
  link.onerror = () => reject(new Error('Failed to load Monaco editor styles'));
  document.head.appendChild(link);
});
export * from ${JSON.stringify(`${r}/editor/editor.api?target=es2022`)};`, i = Object.entries(n || {}).map(([a, l]) => ({
    [a]: `https://cdn.jsdelivr.net/npm/${a}@${l}`
  })).reduce((a, l) => ({ ...a, ...l }), {});
  return {
    imports: {
      ...e == null ? void 0 : e.imports,
      // TinyRobot 相关包 - 使用统一版本号
      "@opentiny/tiny-robot": `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@${t}/dist/index.min.js`,
      "@opentiny/tiny-robot/vanilla": `${o}/index.js`,
      "@opentiny/tiny-robot/vanilla/style.css": `data:text/javascript,${encodeURIComponent(c)}`,
      "@opentiny/tiny-robot-svgs": `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot-svgs@${t}/dist/tiny-robot-svgs.min.js`,
      "@opentiny/tiny-robot-kit": `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot-kit@${t}/dist/index.mjs`,
      // TinyVue 相关包
      "@opentiny/vue": "https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-pc.mjs",
      "@opentiny/vue-icon": "https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-icon.mjs",
      "@opentiny/vue-locale": "https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-locale.mjs",
      "@opentiny/vue-common": "https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-common.mjs",
      // 其他常用库
      "@vueuse/core": "https://esm.sh/@vueuse/core@13?external=vue",
      dompurify: "https://esm.sh/dompurify@3",
      "markdown-it": "https://esm.sh/markdown-it@14",
      echarts: "https://esm.sh/echarts@5",
      idb: "https://cdn.jsdelivr.net/npm/idb@8/+esm",
      yaml: "https://cdn.jsdelivr.net/npm/yaml@2/browser/index.min.js",
      "monaco-editor/editor/editor.api": `data:text/javascript,${encodeURIComponent(p)}`,
      "monaco-editor/languages/definitions/typescript/register": `${r}/languages/definitions/typescript/register?bundle=false&target=es2022`,
      // Route the language module's relative editor import to the same bundled
      // API, avoiding duplicate registries and raw CSS imports in the browser.
      [`${r}/es2022/esm/vs/editor/editor.api.nobundle.mjs`]: `data:text/javascript,${encodeURIComponent(p)}`,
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
      ...i
    }
  };
}
function S(s, t, e, n, o) {
  var p;
  const c = { ...e, imports: { ...e.imports } }, r = /(@opentiny\/tiny-robot(?:-[^/@]+)?@)([^/?#]+)/;
  for (const [i, m] of Object.entries(s))
    if (((p = t.imports) == null ? void 0 : p[i]) !== m) {
      const l = (i === "@opentiny/tiny-robot" || i.startsWith("@opentiny/tiny-robot-") || i.startsWith("@opentiny/tiny-robot/")) && typeof m == "string" ? m.replace(
        r,
        (h, y, v) => v === n ? `${y}${o}` : h
      ) : m;
      c.imports[i] = l;
    }
  return c;
}
function k(s) {
  var n;
  let t = s.importMapCode, e = s.cssCode;
  if (t)
    try {
      const o = JSON.parse(t), c = {
        "@vueuse/core": [
          "https://cdn.jsdelivr.net/npm/@vueuse/core@13/index.iife.min.js",
          "https://esm.sh/@vueuse/core@13?external=vue"
        ],
        dompurify: ["https://cdn.jsdelivr.net/npm/dompurify@3/dist/purify.min.js", "https://esm.sh/dompurify@3"],
        "markdown-it": [
          "https://cdn.jsdelivr.net/npm/markdown-it@14/dist/markdown-it.min.js",
          "https://esm.sh/markdown-it@14"
        ],
        echarts: ["https://cdn.jsdelivr.net/npm/echarts@5/dist/echarts.min.js", "https://esm.sh/echarts@5"]
      };
      let r = !1;
      for (const [p, [i, m]] of Object.entries(c))
        ((n = o.imports) == null ? void 0 : n[p]) === i && (o.imports[p] = m, r = !0);
      r && (t = JSON.stringify(o, null, 2));
    } catch {
    }
  return e && (e = e.replace(
    /^(@import url\('https:\/\/cdn\.jsdelivr\.net\/npm\/@opentiny\/tiny-robot@[^/'"]+\/dist\/style\.css'\)) layer\(base\);\r?$/gm,
    "$1;"
  )), { importMapCode: t, cssCode: e };
}
function I(s) {
  const t = s["import-map.json"], e = s["src/index.css"], n = k({
    importMapCode: t == null ? void 0 : t.code,
    cssCode: e == null ? void 0 : e.code
  }), o = !!t && t.code !== n.importMapCode;
  return o && t && n.importMapCode && (t.code = n.importMapCode), e && e.code !== n.cssCode && n.cssCode !== void 0 && (e.code = n.cssCode), o ? n.importMapCode : void 0;
}
const O = (s) => {
  const { files: t, tinyRobotVersion: e = "latest", vueVersion: n = "latest", extraImports: o } = s, { importMap: c, vueVersion: r, productionMode: p } = $();
  r.value = n, p.value = !0;
  const i = M({
    // pre-set import map
    builtinImportMap: c,
    vueVersion: r
  });
  if (t && t.length > 0) {
    for (const a of t)
      i.addFile(a instanceof j ? a : new j(a.filename, a.code));
    i.setActive(t[0].filename);
  }
  const m = C({
    tinyRobotVersion: e,
    builtinImportMap: c.value,
    extraImports: o
  });
  return i.setImportMap(m), {
    store: i,
    builtinImportMap: c,
    vueVersion: r
  };
}, x = /* @__PURE__ */ new Map();
async function R(s, t = {}) {
  var i, m;
  const { includePrerelease: e = !1, limit: n = 20, includeLatest: o = !0 } = t, c = Array.isArray(e) ? e.join(",") : e, r = `${s}-${c}-${n}-${o}`, p = x.get(r);
  if (p)
    return p;
  try {
    const l = await (await fetch(`https://registry.npmmirror.com/${s}`)).json(), h = (l == null ? void 0 : l.time) || {}, y = (i = l["dist-tags"]) == null ? void 0 : i.latest;
    let u = Object.entries(h).filter(([d]) => d !== "created" && d !== "modified").slice().sort((d, g) => new Date(g[1]).getTime() - new Date(d[1]).getTime()).map(([d]) => d).filter((d) => {
      if (typeof e == "boolean") {
        if (!e && /[a-zA-Z]/.test(d))
          return !1;
      } else if (Array.isArray(e) && /[a-zA-Z]/.test(d) && !e.some(
        (f) => d.includes(`-${f}.`) || d.includes(`-${f}-`) || d.endsWith(`-${f}`)
      ))
        return !1;
      return !0;
    });
    u = u.slice(0, n), o && ((m = l["dist-tags"]) != null && m.latest) && (u.includes("latest") || u.unshift("latest"));
    const b = { versions: u, lastVersion: y };
    return x.set(r, b), b;
  } catch (a) {
    return console.error(`Failed to fetch versions for ${s}:`, a), { versions: ["latest"], lastVersion: void 0 };
  }
}
export {
  I as applySharedStateMigration,
  C as generateImportMap,
  O as generateStore,
  V as getDefaultFiles,
  R as getVersions,
  S as mergeImportMapForVersionChange,
  k as migrateSharedStateFiles
};
