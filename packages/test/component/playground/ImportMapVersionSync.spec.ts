import { expect, test } from '@playwright/experimental-ct-vue'
import { generateImportMap, mergeImportMapForVersionChange } from '../../../playground/src/utils/import-map'

test('updates versioned TinyRobot overrides while preserving their custom paths', () => {
  const previousVersion = '1.0.2-rc.3'
  const nextVersion = 'latest'
  const previousImportMap = generateImportMap({ tinyRobotVersion: previousVersion })
  const nextImportMap = generateImportMap({ tinyRobotVersion: nextVersion })
  const currentImports = {
    '@opentiny/tiny-robot': `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@${previousVersion}/dist/index.js`,
    '@opentiny/tiny-robot-svgs': `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot-svgs@${previousVersion}/dist/custom-icons.js`,
    '@opentiny/tiny-robot-kit': `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot-kit@0.9.0/dist/index.mjs`,
    custom: 'https://example.com/custom-module.js',
  }

  const merged = mergeImportMapForVersionChange(
    currentImports,
    previousImportMap,
    nextImportMap,
    previousVersion,
    nextVersion,
  )

  expect(merged.imports).toMatchObject({
    '@opentiny/tiny-robot': `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@${nextVersion}/dist/index.js`,
    '@opentiny/tiny-robot-svgs': `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot-svgs@${nextVersion}/dist/custom-icons.js`,
    '@opentiny/tiny-robot-kit': currentImports['@opentiny/tiny-robot-kit'],
    custom: currentImports.custom,
  })
})

test('preserves non-string TinyRobot import entries during version changes', () => {
  const previousVersion = '1.0.2-rc.3'
  const nextVersion = 'latest'
  const previousImportMap = generateImportMap({ tinyRobotVersion: previousVersion })
  const nextImportMap = generateImportMap({ tinyRobotVersion: nextVersion })
  const currentImports = {
    '@opentiny/tiny-robot-unused': null,
    '@opentiny/tiny-robot-kit': `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot-kit@${previousVersion}/dist/index.mjs`,
  } as unknown as Record<string, string>

  const merged = mergeImportMapForVersionChange(
    currentImports,
    previousImportMap,
    nextImportMap,
    previousVersion,
    nextVersion,
  )

  expect(merged.imports?.['@opentiny/tiny-robot-unused']).toBeNull()
  expect(merged.imports?.['@opentiny/tiny-robot-kit']).toBe(
    `https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot-kit@${nextVersion}/dist/index.mjs`,
  )
})
