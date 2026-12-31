import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const cases = JSON.parse(readFileSync('tests/scenarios/plan.json', 'utf8'))
const directory = process.argv[2]
let total = 0
let passed = 0
for (const { id, prompt, context, checks } of cases) {
  const file = id + '.md'
  if (!directory) {
    console.log(file + '\n' + context + '\n' + prompt + '\n')
    continue
  }
  const answer = readFileSync(join(directory, file), 'utf8').trim()
  for (const [label, ...patterns] of checks) {
    const ok = answer && patterns.every(pattern => {
      const exclude = pattern.startsWith('!')
      return new RegExp(exclude ? pattern.slice(1) : pattern, 'im').test(answer) !== exclude
    })
    console.log(ok ? 'PASS' : 'FAIL', id, label)
    total++
    if (ok) passed++
  }
}
if (directory) {
  console.log(passed + '/' + total + ' signals present. Review correctness and scope manually.')
  if (passed !== total) process.exitCode = 1
}
