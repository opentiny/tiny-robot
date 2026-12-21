import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import { PUBLISH_PACKAGES } from './publish-version-utils.js'
import { verifyPublishVersions } from './verify-publish-versions.js'

const verifierFile = fileURLToPath(new URL('./verify-publish-versions.js', import.meta.url))
const packagePaths = Object.fromEntries(PUBLISH_PACKAGES)

function createFixture(versions, kitPeer = versions['@opentiny/tiny-robot']) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tiny-robot-publish-versions-'))

  for (const [name, relativePath] of Object.entries(packagePaths)) {
    const packageFile = path.join(root, relativePath)
    const packageJson = {
      name,
      version: versions[name],
      repository: { type: 'git', url: 'git+https://github.com/opentiny/tiny-robot.git' },
      publishConfig: { access: 'public' },
    }
    if (name === '@opentiny/tiny-robot') {
      packageJson.peerDependencies = { '@opentiny/tiny-robot-kit': kitPeer }
    }
    fs.mkdirSync(path.dirname(packageFile), { recursive: true })
    fs.writeFileSync(packageFile, `${JSON.stringify(packageJson, null, 2)}\n`)
  }

  return root
}

function synchronizedVersions(version) {
  return Object.fromEntries(Object.keys(packagePaths).map((name) => [name, version]))
}

test('workspace packages pass publish verification', () => {
  verifyPublishVersions({ rootDir: fileURLToPath(new URL('../', import.meta.url)) })
})

for (const [name, field, error] of [
  ['@opentiny/tiny-robot-core', 'repository', /tiny-robot-core.*repository\.url/],
  ['@opentiny/tiny-robot-styles', 'publishConfig', /tiny-robot-styles.*publishConfig\.access.*public/],
]) {
  test(`publish verification rejects ${name} without ${field}`, (t) => {
    const root = createFixture(synchronizedVersions('1.2.0-beta.0'))
    t.after(() => fs.rmSync(root, { recursive: true, force: true }))
    const file = path.join(root, packagePaths[name])
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
    delete manifest[field]
    fs.writeFileSync(file, JSON.stringify(manifest))

    assert.throws(() => verifyPublishVersions({ rootDir: root }), error)
  })
}

test('publish verification accepts synchronized prerelease packages on their channel', () => {
  const root = createFixture(synchronizedVersions('0.5.2-alpha.15'))

  try {
    assert.deepEqual(verifyPublishVersions({ rootDir: root, expectedVersion: '0.5.2-alpha.15', distTag: 'alpha' }), {
      version: '0.5.2-alpha.15',
      distTag: 'alpha',
    })
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('publish verification accepts synchronized stable packages on latest', () => {
  const root = createFixture(synchronizedVersions('0.5.3'), '^0.5.3')

  try {
    assert.deepEqual(verifyPublishVersions({ rootDir: root, distTag: 'latest' }), {
      version: '0.5.3',
      distTag: 'latest',
    })
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('publish verification rejects prerelease numeric identifiers with leading zeroes', () => {
  const root = createFixture(synchronizedVersions('1.2.3-alpha.01'))

  try {
    assert.throws(
      () => verifyPublishVersions({ rootDir: root, distTag: 'alpha' }),
      /valid semantic version.*1\.2\.3-alpha\.01/i,
    )
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('publish verification rejects a numeric prerelease channel unusable by npm', () => {
  const root = createFixture(synchronizedVersions('1.2.3-0'))

  try {
    assert.throws(() => verifyPublishVersions({ rootDir: root, distTag: '0' }), /unusable npm dist-tag.*0/i)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('publish verification rejects a mismatched runtime package', () => {
  const versions = synchronizedVersions('0.5.2-alpha.15')
  versions['@opentiny/tiny-robot-svgs'] = '0.5.2-alpha.14'
  const root = createFixture(versions)

  try {
    assert.throws(
      () => verifyPublishVersions({ rootDir: root, distTag: 'alpha' }),
      /@opentiny\/tiny-robot-svgs.*0\.5\.2-alpha\.14.*0\.5\.2-alpha\.15/i,
    )
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('publish verification rejects a version that does not match the Git tag', () => {
  const root = createFixture(synchronizedVersions('0.5.2-alpha.15'))

  try {
    assert.throws(
      () => verifyPublishVersions({ rootDir: root, expectedVersion: '0.5.2-alpha.16', distTag: 'alpha' }),
      /expected.*0\.5\.2-alpha\.16.*0\.5\.2-alpha\.15/i,
    )
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('publish verification rejects a dist-tag that does not match the package version', () => {
  const root = createFixture(synchronizedVersions('0.5.2-beta.3'))

  try {
    assert.throws(() => verifyPublishVersions({ rootDir: root, distTag: 'alpha' }), /dist-tag alpha.*requires beta/i)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('publish verification rejects workspace protocols before publication', () => {
  const root = createFixture(synchronizedVersions('1.0.0-rc.3'))
  const componentFile = path.join(root, packagePaths['@opentiny/tiny-robot'])
  const component = JSON.parse(fs.readFileSync(componentFile, 'utf8'))
  component.peerDependencies = { '@opentiny/tiny-robot-kit': 'workspace:^' }
  fs.writeFileSync(componentFile, `${JSON.stringify(component, null, 2)}\n`)

  try {
    assert.throws(
      () => verifyPublishVersions({ rootDir: root, distTag: 'rc' }),
      /@opentiny\/tiny-robot.*peerDependencies.*@opentiny\/tiny-robot-kit.*workspace:\^/i,
    )
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('publish verification rejects a caret range for a prerelease runtime peer', () => {
  const root = createFixture(synchronizedVersions('1.0.0-rc.3'))
  const componentFile = path.join(root, packagePaths['@opentiny/tiny-robot'])
  const component = JSON.parse(fs.readFileSync(componentFile, 'utf8'))
  component.peerDependencies = { '@opentiny/tiny-robot-kit': '^1.0.0-rc.3' }
  fs.writeFileSync(componentFile, `${JSON.stringify(component, null, 2)}\n`)

  try {
    assert.throws(
      () => verifyPublishVersions({ rootDir: root, distTag: 'rc' }),
      /@opentiny\/tiny-robot.*@opentiny\/tiny-robot-kit.*\^1\.0\.0-rc\.3.*expected 1\.0\.0-rc\.3/i,
    )
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('publish verification rejects a workspace dependency declared in multiple published sections', () => {
  const root = createFixture(synchronizedVersions('1.0.0'), '^1.0.0')
  const componentFile = path.join(root, packagePaths['@opentiny/tiny-robot'])
  const component = JSON.parse(fs.readFileSync(componentFile, 'utf8'))
  component.dependencies = { '@opentiny/tiny-robot-svgs': 'workspace:*' }
  component.optionalDependencies = { '@opentiny/tiny-robot-svgs': 'workspace:*' }
  fs.writeFileSync(componentFile, `${JSON.stringify(component, null, 2)}\n`)

  try {
    assert.throws(
      () => verifyPublishVersions({ rootDir: root, distTag: 'latest' }),
      /@opentiny\/tiny-robot.*@opentiny\/tiny-robot-svgs.*dependencies.*optionalDependencies/i,
    )
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('publish verification rejects a dev dependency that shadows an optional workspace dependency', () => {
  const root = createFixture(synchronizedVersions('1.0.0'), '^1.0.0')
  const componentFile = path.join(root, packagePaths['@opentiny/tiny-robot'])
  const component = JSON.parse(fs.readFileSync(componentFile, 'utf8'))
  component.devDependencies = { '@opentiny/tiny-robot-svgs': '1.0.0' }
  component.optionalDependencies = { '@opentiny/tiny-robot-svgs': 'workspace:*' }
  fs.writeFileSync(componentFile, `${JSON.stringify(component, null, 2)}\n`)

  try {
    assert.throws(
      () => verifyPublishVersions({ rootDir: root, distTag: 'latest' }),
      /@opentiny\/tiny-robot.*optionalDependencies.*@opentiny\/tiny-robot-svgs.*devDependencies/i,
    )
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('publish verification rejects an internal dependency range that excludes the published version', () => {
  const root = createFixture(synchronizedVersions('1.0.0'), '^1.0.0')
  const componentFile = path.join(root, packagePaths['@opentiny/tiny-robot'])
  const component = JSON.parse(fs.readFileSync(componentFile, 'utf8'))
  component.dependencies = { '@opentiny/tiny-robot-svgs': '^2.0.0' }
  fs.writeFileSync(componentFile, `${JSON.stringify(component, null, 2)}\n`)

  try {
    assert.throws(
      () => verifyPublishVersions({ rootDir: root, distTag: 'latest' }),
      /@opentiny\/tiny-robot.*@opentiny\/tiny-robot-svgs.*\^2\.0\.0.*1\.0\.0/i,
    )
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('publish verifier CLI fails before publication when package versions diverge', () => {
  const versions = synchronizedVersions('0.5.3')
  versions['@opentiny/tiny-robot-chat'] = '0.5.2'
  const root = createFixture(versions, '^0.5.3')

  try {
    const result = spawnSync(process.execPath, [verifierFile, '--dist-tag', 'latest'], {
      cwd: root,
      encoding: 'utf8',
    })

    assert.equal(result.status, 1)
    assert.match(result.stderr, /@opentiny\/tiny-robot-chat/i)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
