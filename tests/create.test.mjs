import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { readSkill } from '../scripts/skill.mjs'

function project(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'pulse-create-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const read = file => readFileSync(join(cwd, file), 'utf8')
  const write = (file, value) => writeFileSync(join(cwd, file), value)
  const exists = file => existsSync(join(cwd, file))
  const run = (args, input) => spawnSync(process.execPath, args, { cwd, input, encoding: 'utf8', timeout: 10000 })
  const create = (...args) => run([resolve('scripts/create.mjs'), ...args])
  const prompt = input => run([resolve('scripts/create.mjs')], input)
  const runCatalog = (...args) => run([resolve('scripts/catalog.mjs'), ...args])
  const markers = '<!-- pulse:catalog -->\n<!-- /pulse:catalog -->'
  write('README.md', '# My custom title\n' + markers + '\nKeep this text.')
  return { cwd, create, prompt, runCatalog, read, write, exists, run }
}

test('interactive creation keeps descriptions intact and escapes the README catalog', t => {
  const { prompt, read, write, runCatalog } = project(t)
  const description = 'Check "file: name" | $& <details>'
  const result = prompt('2\nreviewer\n' + description + '\n')
  assert.equal(result.status, 0, result.stderr)
  const file = 'agents/reviewer.md'
  assert.equal(readSkill(read(file)).data.description, description)
  assert.ok(read('README.md').includes('\\| $&amp; &lt;details&gt;'))
  assert.match(runCatalog('--check').stderr, /Finish the template/)
  write(file, read(file).split('# Reviewer')[0] + 'Check the diff for unintended changes.')
  const draft = read('README.md')
  assert.match(runCatalog('--check').stderr, /out of date/)
  assert.equal(read('README.md'), draft)
  assert.equal(runCatalog().status, 0)
  assert.equal(runCatalog('--check').status, 0)
  const updated = read('README.md')
  assert.ok(updated.startsWith('# My custom title'))
  assert.ok(updated.endsWith('Keep this text.'))
  assert.doesNotMatch(updated, /Draft/)
  assert.equal(runCatalog().status, 0)
  assert.equal(read('README.md'), updated)
})

test('creates distinct component types and preserves files on conflicts or cancelled input', t => {
  const { create, prompt, read, exists } = project(t)
  for (const [type, name, file] of [
    ['skill', 'plan', 'skills/plan/SKILL.md'],
    ['command', 'inspect', 'commands/inspect.md']
  ]) {
    const result = create(type, name, '--description', 'A specific purpose.')
    assert.equal(result.status, 0, result.stderr)
    assert.match(read(file), /A specific purpose/)
    assert.ok(read('README.md').includes(file))
  }
  assert.equal(exists('docs'), false)
  const original = read('commands/inspect.md')
  const catalog = read('README.md')
  assert.equal(create('command', 'inspect').status, 1)
  assert.equal(create('agent', '../escape').status, 1)
  assert.equal(create('invalid', 'foo').status, 1)
  assert.equal(create('hook', 'foo', '--event', 'InvalidEvent').status, 1)
  assert.equal(create('skill', 'inspect').status, 1)
  assert.equal(create('command', 'plan').status, 1)
  assert.equal(prompt('agent\npartial\n').status, 1)
  assert.equal(exists('agents/partial.md'), false)
  assert.equal(exists('skills/inspect'), false)
  assert.equal(exists('commands/plan.md'), false)
  assert.equal(read('commands/inspect.md'), original)
  assert.equal(read('README.md'), catalog)
})

test('hook drafts run without side effects and preserve existing registrations', t => {
  const { create, prompt, read, write, exists, run, runCatalog } = project(t)
  const first = prompt('hook\nformat\nFormat changed files.\nPostToolUse\n')
  assert.equal(first.status, 0, first.stderr)
  const file = 'hooks/hooks.json'
  const script = 'hooks/scripts/format.mjs'
  const result = run([script], '{"hook_event_name":"PostToolUse"}')
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stdout, '')
  assert.equal(create('hook', 'check', '--event', 'PostToolUse').status, 0)
  assert.equal(create('hook', 'welcome').status, 0)
  const saved = read(file)
  const { hooks } = JSON.parse(saved)
  assert.equal(hooks.PostToolUse.length, 2)
  assert.equal(hooks.SessionStart.length, 1)
  assert.ok(hooks.PostToolUse[0].hooks[0].command.includes(script))
  assert.equal(create('hook', 'format').status, 1)
  assert.equal(read(file), saved)
  const catalog = read('README.md')
  write('README.md', 'Edited by hand')
  assert.equal(create('hook', 'extra').status, 1)
  assert.equal(exists('hooks/scripts/extra.mjs'), false)
  assert.equal(read(file), saved)
  assert.equal(read('README.md'), 'Edited by hand')
  write('README.md', catalog)
  write(file, saved.replace('format.mjs', 'missing.mjs'))
  assert.match(runCatalog('--check').stderr, /Missing hooks\/scripts\/missing.mjs/)
  write(file, '{broken')
  assert.equal(create('hook', 'other').status, 1)
  assert.equal(read(file), '{broken')
  assert.equal(exists('hooks/scripts/other.mjs'), false)
})

test('validates hook syntax without executing the handler', t => {
  const { create, runCatalog, write, exists } = project(t)
  assert.equal(create('hook', 'example', '-d', 'Test hook.').status, 0)
  const script = 'hooks/scripts/example.mjs'
  write(script, '// Test hook.\nconst broken =')
  assert.match(runCatalog('--check').stderr, /SyntaxError/)
  write(script, "// Test hook.\nimport { writeFileSync } from 'node:fs'\nwriteFileSync('ran', 'yes')")
  assert.equal(runCatalog().status, 0)
  assert.equal(runCatalog('--check').status, 0)
  assert.equal(exists('ran'), false)
})

test('refuses to write through linked directories', t => {
  const { cwd, create, exists } = project(t)
  mkdirSync(join(cwd, 'linked'))
  symlinkSync(join(cwd, 'linked'), join(cwd, 'commands'), 'dir')
  assert.match(create('command', 'inspect').stderr, /symbolic link/)
  assert.equal(exists('linked/inspect.md'), false)
})
