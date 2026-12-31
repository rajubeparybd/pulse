import { validateSkills } from './skill.mjs'

const errors = validateSkills(process.argv[2] ?? 'skills')
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else {
  console.log('All Pulse skills passed validation.')
}
