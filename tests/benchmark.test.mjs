import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('benchmark prints the cases and rejects irrelevant responses', t => {
  const run = (...args) => spawnSync(process.execPath, ['scripts/benchmark.mjs', ...args], { encoding: 'utf8' })
  const scenarios = JSON.parse(readFileSync('tests/scenarios/plan.json', 'utf8'))
  const dir = mkdtempSync(join(tmpdir(), 'pulse-eval-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const prompts = run()
  assert.equal(prompts.status, 0)
  for (const scenario of scenarios) {
    assert.ok(prompts.stdout.includes(scenario.prompt))
    writeFileSync(join(dir, scenario.id + '.md'), 'Implementation plan')
  }
  const result = run(dir)
  assert.equal(result.status, 1)
  assert.match(result.stdout, /0\/10 signals/)
})
