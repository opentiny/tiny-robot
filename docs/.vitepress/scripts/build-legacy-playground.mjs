import { mkdir, readFile, writeFile } from 'node:fs/promises'

const publicDir = new URL('../../src/public/', import.meta.url)
const canonical = new URL('demo-playground/index.html', publicDir)
const legacy = new URL('playground/', publicDir)
const html = await readFile(canonical, 'utf8')

// Load the same app without a second navigation, which would replace the embedding host's referrer.
const legacyHead = `<head>
    <base href="../demo-playground/" />
    <script>
      history.replaceState(history.state, '', new URL('index.html' + location.search + location.hash, document.baseURI))
    </script>`

if (!html.includes('<head>')) throw new Error('Missing Playground HTML head')
await mkdir(legacy, { recursive: true })
await writeFile(new URL('index.html', legacy), html.replace('<head>', legacyHead))
