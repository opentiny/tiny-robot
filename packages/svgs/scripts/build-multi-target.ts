/**
 * Generates framework-agnostic raw SVG descriptors (dist/raw.js + dist/raw.d.ts)
 * and React SVG icon components (dist/react.js + dist/react.d.ts) from the same
 * src/assets/*.svg source of truth used by Vue icons.
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const pkgDir = path.join(__dirname, '..')
const svgDir = path.join(pkgDir, 'src/assets')
const distDir = path.join(pkgDir, 'dist')
const illustrationAssetNames = new Set(['empty-file', 'empty-search', 'no-data'])

const compatibilityAliasMap: Record<string, string> = {
  IconAccessory: 'IconUpload',
  IconCancelFullScreen: 'IconExitFullScreen',
  IconClear: 'IconClose',
  IconFullScreen: 'IconEnterFullScreen',
  IconImageLoading: 'IconUploadLoading',
  IconMenu: 'IconMoreCircle',
  IconMenu2: 'IconMore',
}

function toCamelCase(name: string): string {
  return name
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

function normalizeRootSize(svgCode: string, preserveOriginalSize: boolean): string {
  if (preserveOriginalSize) {
    return svgCode
  }

  return svgCode.replace(/<svg\b([^>]*)>/i, (_match, attrs: string) => {
    let normalizedAttrs = attrs

    if (/\bwidth="[^"]*"/i.test(normalizedAttrs)) {
      normalizedAttrs = normalizedAttrs.replace(/\bwidth="[^"]*"/i, 'width="1em"')
    } else {
      normalizedAttrs += ' width="1em"'
    }

    if (/\bheight="[^"]*"/i.test(normalizedAttrs)) {
      normalizedAttrs = normalizedAttrs.replace(/\bheight="[^"]*"/i, 'height="1em"')
    } else {
      normalizedAttrs += ' height="1em"'
    }

    return `<svg${normalizedAttrs}>`
  })
}

const SVG_ROOT_ATTR_REACT_MAP: Record<string, string> = {
  viewbox: 'viewBox',
  'xmlns:xlink': 'xmlnsXlink',
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'fill-rule': 'fillRule',
  'clip-rule': 'clipRule',
  'fill-opacity': 'fillOpacity',
  'stroke-opacity': 'strokeOpacity',
  'xml:space': 'xmlSpace',
}

function parseInlineStyleToReactObject(styleValue: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const decl of styleValue.split(';')) {
    const colonIndex = decl.indexOf(':')
    if (colonIndex === -1) continue
    const prop = decl.slice(0, colonIndex).trim()
    const value = decl.slice(colonIndex + 1).trim()
    if (!prop || !value) continue
    const camelProp = prop.startsWith('--') ? prop : prop.replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase())
    result[camelProp] = value
  }
  return result
}

function parseSvg(rawMarkup: string) {
  const cleaned = rawMarkup.replace(/<\?xml[\s\S]*?\?>/gi, '').trim()
  const openTagMatch = cleaned.match(/^<svg\b([^>]*)>([\s\S]*)<\/svg>$/i)
  if (!openTagMatch) {
    return {
      attrs: {} as Record<string, string>,
      reactAttrs: {} as Record<string, unknown>,
      innerHtml: '',
      markup: cleaned,
    }
  }

  const [, rawAttrs, innerHtml] = openTagMatch
  const attrs: Record<string, string> = {}
  const reactAttrs: Record<string, unknown> = {}
  const attrRegex = /([a-zA-Z_:][\w:.-]*)\s*=\s*"([^"]*)"/g
  let match: RegExpExecArray | null

  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const [, attrName, attrValue] = match
    if (attrName.toLowerCase() === 'customframe') {
      continue
    }
    attrs[attrName] = attrValue
    const lower = attrName.toLowerCase()
    if (lower === 'style') {
      reactAttrs.style = parseInlineStyleToReactObject(attrValue)
      continue
    }
    const reactName = SVG_ROOT_ATTR_REACT_MAP[lower] ?? (attrName.includes(':') ? undefined : attrName)
    if (reactName) {
      reactAttrs[reactName] = attrValue
    }
  }

  return {
    attrs,
    reactAttrs,
    innerHtml: innerHtml.trim(),
    markup: cleaned,
  }
}

fs.mkdirSync(distDir, { recursive: true })

const svgFiles = fs
  .readdirSync(svgDir)
  .filter((file) => path.extname(file) === '.svg')
  .sort()

const entries = svgFiles.map((file) => {
  const baseName = path.basename(file, '.svg')
  const componentName = `Icon${toCamelCase(baseName)}`
  const rawContent = fs.readFileSync(path.join(svgDir, file), 'utf8')
  const normalized = normalizeRootSize(rawContent, illustrationAssetNames.has(baseName))
  const parsed = parseSvg(normalized)
  return {
    baseName,
    componentName,
    ...parsed,
  }
})

const validNames = new Set(entries.map((entry) => entry.componentName))
const compatEntries = Object.entries(compatibilityAliasMap).filter(([, target]) => validNames.has(target))

// 1. Generate dist/raw.js, dist/raw.cjs, dist/raw.d.ts, dist/raw.d.cts (zero framework dependencies)
const RAW_BRAND_SYMBOL_EXPR = "Symbol.for('@opentiny/tiny-robot-svgs/raw-icon')"

const rawDescriptorLines: string[] = []
for (const entry of entries) {
  rawDescriptorLines.push(
    `const ${entry.componentName} = Object.freeze({ name: ${JSON.stringify(entry.componentName)}, attrs: Object.freeze(${JSON.stringify(entry.attrs)}), innerHtml: ${JSON.stringify(entry.innerHtml)}, markup: ${JSON.stringify(entry.markup)}, [RAW_SVG_ICON_BRAND]: true });`,
  )
}
for (const [aliasName, targetName] of compatEntries) {
  rawDescriptorLines.push(`const ${aliasName} = ${targetName};`)
}
const allRawExportNames = [...entries.map((entry) => entry.componentName), ...compatEntries.map(([alias]) => alias)]

const rawEsmLines: string[] = [
  '// Auto-generated by scripts/build-multi-target.ts — zero framework dependencies (ESM)',
  `const RAW_SVG_ICON_BRAND = ${RAW_BRAND_SYMBOL_EXPR};`,
  ...rawDescriptorLines,
  `export { ${allRawExportNames.join(', ')} };`,
]
fs.writeFileSync(path.join(distDir, 'raw.js'), `${rawEsmLines.join('\n')}\n`, 'utf8')

const rawCjsLines: string[] = [
  '// Auto-generated by scripts/build-multi-target.ts — zero framework dependencies (CJS)',
  'Object.defineProperty(exports, "__esModule", { value: true });',
  `const RAW_SVG_ICON_BRAND = ${RAW_BRAND_SYMBOL_EXPR};`,
  ...rawDescriptorLines,
  ...allRawExportNames.map((name) => `exports.${name} = ${name};`),
]
fs.writeFileSync(path.join(distDir, 'raw.cjs'), `${rawCjsLines.join('\n')}\n`, 'utf8')

const rawDtsLines: string[] = [
  'export interface RawSvgIconDescriptor {',
  '  readonly name: string;',
  '  readonly attrs: Readonly<Record<string, string>>;',
  '  readonly innerHtml: string;',
  '  readonly markup: string;',
  '}',
  '',
]
for (const entry of entries) {
  rawDtsLines.push(`export declare const ${entry.componentName}: RawSvgIconDescriptor;`)
}
for (const [aliasName] of compatEntries) {
  rawDtsLines.push(`export declare const ${aliasName}: RawSvgIconDescriptor;`)
}
const rawDtsContent = `${rawDtsLines.join('\n')}\n`
fs.writeFileSync(path.join(distDir, 'raw.d.ts'), rawDtsContent, 'utf8')
fs.writeFileSync(path.join(distDir, 'raw.d.cts'), rawDtsContent, 'utf8')

// 2. Generate dist/react.js, dist/react.cjs, dist/react.d.ts, dist/react.d.cts (React 18+ functional components)
const reactFactoryBody = [
  'function createReactSvgIcon(displayName, defaultAttrs, innerHtml) {',
  '  const Icon = forwardRef(function TinyRobotSvgIcon(props, ref) {',
  '    const { children: _children, dangerouslySetInnerHTML: _dangerouslySetInnerHTML, style, ...restProps } = props || {};',
  '    const mergedStyle =',
  '      defaultAttrs.style && style',
  '        ? { ...defaultAttrs.style, ...style }',
  '        : style || defaultAttrs.style;',
  '    return createElement("svg", {',
  '      ...defaultAttrs,',
  '      ...restProps,',
  '      ...(mergedStyle ? { style: mergedStyle } : {}),',
  '      ref,',
  '      dangerouslySetInnerHTML: { __html: innerHtml },',
  '    });',
  '  });',
  '  Icon.displayName = displayName;',
  '  return Icon;',
  '}',
]

const reactComponentDefs: string[] = []
for (const entry of entries) {
  reactComponentDefs.push(
    `const ${entry.componentName} = /*#__PURE__*/ createReactSvgIcon(${JSON.stringify(entry.componentName)}, ${JSON.stringify(entry.reactAttrs)}, ${JSON.stringify(entry.innerHtml)});`,
  )
}
for (const [aliasName, targetName] of compatEntries) {
  reactComponentDefs.push(`const ${aliasName} = ${targetName};`)
}
const allReactExportNames = [...entries.map((entry) => entry.componentName), ...compatEntries.map(([alias]) => alias)]

const reactEsmLines: string[] = [
  '// Auto-generated by scripts/build-multi-target.ts — React SVG icon components (ESM)',
  "import { createElement, forwardRef } from 'react';",
  '',
  ...reactFactoryBody,
  '',
  ...reactComponentDefs,
  `export { ${allReactExportNames.join(', ')} };`,
]
fs.writeFileSync(path.join(distDir, 'react.js'), `${reactEsmLines.join('\n')}\n`, 'utf8')

const reactCjsLines: string[] = [
  '// Auto-generated by scripts/build-multi-target.ts — React SVG icon components (CJS)',
  'Object.defineProperty(exports, "__esModule", { value: true });',
  "const { createElement, forwardRef } = require('react');",
  '',
  ...reactFactoryBody,
  '',
  ...reactComponentDefs,
  ...allReactExportNames.map((name) => `exports.${name} = ${name};`),
]
fs.writeFileSync(path.join(distDir, 'react.cjs'), `${reactCjsLines.join('\n')}\n`, 'utf8')

const reactDtsLines: string[] = [
  "import type { ForwardRefExoticComponent, RefAttributes, SVGProps } from 'react';",
  '',
  "export type TinyRobotReactSvgIcon = ForwardRefExoticComponent<Omit<SVGProps<SVGSVGElement>, 'children' | 'dangerouslySetInnerHTML'> & RefAttributes<SVGSVGElement>>;",
  '',
]
for (const entry of entries) {
  reactDtsLines.push(`export declare const ${entry.componentName}: TinyRobotReactSvgIcon;`)
}
for (const [aliasName] of compatEntries) {
  reactDtsLines.push(`export declare const ${aliasName}: TinyRobotReactSvgIcon;`)
}
const reactDtsContent = `${reactDtsLines.join('\n')}\n`
fs.writeFileSync(path.join(distDir, 'react.d.ts'), reactDtsContent, 'utf8')
fs.writeFileSync(path.join(distDir, 'react.d.cts'), reactDtsContent, 'utf8')

console.log(
  `[tiny-robot-svgs] Built multi-target icons: ${entries.length} icons + ${compatEntries.length} aliases -> dist/raw.{js,cjs} & dist/react.{js,cjs}`,
)
