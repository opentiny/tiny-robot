/**
 * @param {import('./project-link.mjs').Framework} framework
 * @param {string} entry
 * @param {string} componentExport
 */
export function componentEntry(framework, entry, componentExport) {
  const path = JSON.stringify('./' + entry)
  const component =
    componentExport !== 'default' ? `import { ${componentExport} as Demo } from ${path}` : `import Demo from ${path}`
  const startup = {
    vue: `import { createApp } from 'vue'\n${component}\n\ncreateApp(Demo).mount('#app')\n`,
    react: `import { createRoot } from 'react-dom/client'\n${component}\n\ncreateRoot(document.querySelector('#app')!).render(<Demo />)\n`,
    angular: `import '@angular/compiler'\nimport { provideZonelessChangeDetection } from '@angular/core'\nimport { createApplication } from '@angular/platform-browser'\n${component}\n\nconst app = await createApplication({ providers: [provideZonelessChangeDetection()] })\napp.bootstrap(Demo, '#app')\n`,
  }
  return startup[framework]
}
