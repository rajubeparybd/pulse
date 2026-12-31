import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(import.meta.resolve('skills/bin/cli.mjs'))
const names = readdirSync('skills')
const source = process.env.PULSE_SOURCE || resolve('.')

function project(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'pulse-install-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const run = (...args) => execFileSync(process.execPath, [cli, ...args], {
    cwd, timeout: 90000, encoding: 'utf8',
    env: { ...process.env, HOME: cwd, CODEX_HOME: join(cwd, '.codex'), DISABLE_TELEMETRY: '1', NO_COLOR: '1' }
  })
  return { cwd, run }
}

test('discovers the complete catalog without the template', t => {
  const { run } = project(t)
  const output = run('add', source, '--list', '--no-config', '--full-depth')
  assert.match(output, new RegExp('Found ' + names.length + ' skill'))
  for (const name of names) assert.ok(output.includes(name))
})

for (const name of names) {
  test('installs only ' + name + ' and loads it in isolation', t => {
    const { cwd, run } = project(t)
    run('add', source, '--skill', name, '--agent', 'codex', 'claude-code', '--yes', '--no-config', '--project')
    const original = readFileSync(join('skills', name, 'SKILL.md'), 'utf8')
    for (const folder of ['.agents/skills', '.claude/skills']) {
      const path = join(cwd, folder)
      assert.deepEqual(readdirSync(path), [name])
      assert.equal(readFileSync(join(path, name, 'SKILL.md'), 'utf8'), original)
    }
    assert.ok(run('use', join(cwd, '.agents/skills', name)).includes(original.trim()))
  })
}

test('both plugin manifests match the release and bundle the catalog', () => {
  const json = path => JSON.parse(readFileSync(path, 'utf8'))
  for (const path of ['.claude-plugin/plugin.json', '.codex-plugin/plugin.json']) {
    const manifest = json(path)
    assert.equal(manifest.version, json('package.json').version)
    assert.deepEqual(readdirSync(manifest.skills ?? 'skills'), names)
    assert.equal(manifest.name, json('.agents/plugins/marketplace.json').plugins[0].name)
  }
})
