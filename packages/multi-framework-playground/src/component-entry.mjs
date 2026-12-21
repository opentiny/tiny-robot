/**
 * @param {import('./project-link.mjs').Framework} framework
 * @param {string} entry
 * @param {string} componentExport
 * @param {string} [stylesheet]
 */
export function componentEntry(framework, entry, componentExport, stylesheet) {
  const path = JSON.stringify('./' + entry)
  const component =
    componentExport !== 'default' ? `import { ${componentExport} as Demo } from ${path}` : `import Demo from ${path}`
  const imports = stylesheet ? component + '\nimport ' + JSON.stringify('./' + stylesheet) : component
  const startup = {
    vue: `import { createApp } from 'vue'\n${imports}\n\ncreateApp(Demo).mount('#app')\n`,
    react: `import { createRoot } from 'react-dom/client'\n${imports}\n\ncreateRoot(document.querySelector('#app')!).render(<Demo />)\n`,
    angular: `import '@angular/compiler'\nimport { provideZonelessChangeDetection, reflectComponentType } from '@angular/core'\nimport { createApplication } from '@angular/platform-browser'\n${imports}\n\nif (!reflectComponentType(Demo)?.isStandalone) throw new Error('Angular 入口必须是 standalone 组件。')\nconst app = await createApplication({ providers: [provideZonelessChangeDetection()] })\napp.bootstrap(Demo, '#app')\n`,
  }
  return startup[framework]
}
