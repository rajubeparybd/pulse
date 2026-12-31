import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { readSkill, validateSkills, validName } from '../scripts/skill.mjs'

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'pulse-'))
  t.after(() => rmSync(dir, { force: true, recursive: true }))
  mkdirSync(join(dir, 'skills'))
  return dir
}

test('scaffolds once, requires author input and refuses unsafe names', t => {
  const cwd = fixture(t)
  const create = name => spawnSync(process.execPath, [resolve('scripts/create.mjs'), 'skill', name], { cwd })
  for (const name of ['', '../escape', 'Test', 'a--b', '-foo', 'bar-', 'a_b', 'a'.repeat(65)]) {
    assert.equal(create(name).status, 1)
  }
  assert.ok(validName('a'.repeat(64)))
  assert.ok(validName('plan'))
  assert.ok(validName('build-docs'))
  assert.equal(create('code-review').status, 0)
  assert.match(validateSkills(join(cwd, 'skills')).join(), /placeholders/)
  const file = join(cwd, 'skills/code-review/SKILL.md')
  const { data, body } = readSkill(readFileSync(file, 'utf8'))
  assert.equal(data.name, 'code-review')
  assert.match(body, /# Code Review/)
  for (const name of ['123', 'true', 'null']) {
    assert.equal(create(name).status, 0)
    const text = readFileSync(join(cwd, 'skills', name, 'SKILL.md'), 'utf8')
    assert.equal(readSkill(text).data.name, name)
  }
  writeFileSync(file, 'existing changes')
  assert.equal(create('code-review').status, 1)
  assert.equal(readFileSync(file, 'utf8'), 'existing changes')
})

test('rejects broken metadata, missing entries, duplicate names and blank bodies', t => {
  const dir = join(fixture(t), 'skills')
  assert.match(validateSkills(dir).join(), /No skills/)
  for (const [key, yaml] of Object.entries({
    a: 'name: case-a\ndescription: Test',
    b: 'name: case-a\ndescription: []',
    c: 'bad: [',
    d: 'name: case-d\nname: case-d',
    e: null,
    f: 'description: ok',
    g: 'name: case-g'
  })) {
    const path = join(dir, 'case-' + key)
    mkdirSync(path)
    if (yaml) writeFileSync(join(path, 'SKILL.md'), '---\n' + yaml + '\n---\n')
  }
  const errors = validateSkills(dir).join('\n')
  for (const pattern of [/Duplicate name/, /Name must match/, /case-c:/, /case-d:/,
    /Expected a directory/, /missing skill name/, /case-g: Description/, /Missing instructions/]) {
    assert.match(errors, pattern)
  }
})

test('checks links in nested references and scripts, ignores code examples', t => {
  const dir = join(fixture(t), 'skills')
  const skill = join(dir, 'demo')
  mkdirSync(join(skill, 'references'), { recursive: true })
  writeFileSync(join(skill, 'SKILL.md'), '---\r\nname: demo\r\ndescription: Test\r\n---\r\n' +
    '[guide](references/use%20it.md#intro) [web](https://example.org)\n\n    [example](fake.md)')
  const guide = join(skill, 'references/use it.md')
  writeFileSync(guide, '[run][tool]\n\n[tool]: ../scripts/demo.sh\n')
  assert.match(validateSkills(dir).join(), /demo.sh/)
  mkdirSync(join(skill, 'scripts'))
  writeFileSync(join(skill, 'scripts/demo.sh'), 'echo ok')
  assert.deepEqual(validateSkills(dir), [])
  writeFileSync(guide, '![picture](../../outside.png)')
  writeFileSync(join(dir, 'outside.png'), '')
  symlinkSync(guide, join(skill, 'link'))
  const errors = validateSkills(dir).join()
  assert.match(errors, /out-of-scope/)
  assert.match(errors, /symlink/)
})
