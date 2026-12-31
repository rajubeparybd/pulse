import { existsSync, mkdirSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { checkDestination, componentPath, events, hookCommand, hookFile, readHooks, types } from './components.mjs'
import { updateCatalog } from './catalog.mjs'
import { validName } from './skill.mjs'

function choose(input, options) {
  return options.find((option, i) => option.toLowerCase() === input.toLowerCase() || String(i + 1) === input)
}

async function prompt() {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const lines = rl[Symbol.asyncIterator]()
  async function ask(message) {
    process.stdout.write(message + ' ')
    const { value, done } = await lines.next()
    if (done) throw new Error('Cancelled before creation.')
    return value.trim()
  }
  async function select(label, options) {
    console.log(options.map((item, i) => '  ' + (i + 1) + '. ' + item).join('\n'))
    const choice = choose(await ask(label), options)
    if (!choice) throw new Error('Choose one of ' + options.join(', '))
    return choice
  }
  try {
    const type = await select('Component (number or name)', types)
    const name = await ask('Name')
    const description = await ask('Description')
    if (!description) throw new Error('Enter a description.')
    const event = type === 'hook' ? await select('Event', events) : undefined
    return { type, name, description, event }
  } finally {
    rl.close()
  }
}

function render(type, name, description, event) {
  const file = type === 'skill' ? 'SKILL.md' : type + (type === 'hook' ? '.mjs' : '.md')
  const template = readFileSync(new URL('../templates/' + file + '.template', import.meta.url), 'utf8')
  const title = name.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ')
  const content = template.replace('<action>', name).replace('<Action>', title).replace('<event>', event)
  if (!description) return content
  if (type === 'hook') return content.replace(/<Describe [^>]+>/, () => description)
  return content.replace(/"<Describe [^>]+>"/, () => JSON.stringify(description))
}

function create({ type, name, description, event }) {
  if (!types.includes(type)) throw new Error('Choose one of ' + types.join(', '))
  if (!validName(name)) throw new Error('Use 1–64 lowercase letters or digits with single hyphens between words.')
  if (description !== undefined && (!description.trim() || description.length > 1024 || /[\r\n\u2028\u2029]/.test(description))) {
    throw new Error('Use a single-line description of 1 to 1024 characters.')
  }
  if (type === 'hook') {
    event = choose(event ?? 'SessionStart', events)
    if (!event) throw new Error('Choose one of ' + events.join(', '))
  } else if (event !== undefined) throw new Error('Only hooks accept --event.')

  const file = componentPath(type, name)
  checkDestination(file)
  if (type === 'hook') checkDestination(hookFile)
  const contents = render(type, name, description, event)
  const dir = dirname(file)
  if (existsSync(file) || (type === 'skill' && existsSync(dir))) throw new Error(file + ' already exists.')
  const original = type === 'hook' && existsSync(hookFile) ? readFileSync(hookFile, 'utf8') : null
  const config = type === 'hook' ? readHooks() : null
  if (config) {
    config.hooks[event] ??= []
    config.hooks[event].push({ hooks: [{ type: 'command', command: hookCommand(name) }] })
  }
  mkdirSync(dir, { recursive: true })
  writeFileSync(file, contents, { flag: 'wx' })
  try {
    if (config) writeFileSync(hookFile, JSON.stringify(config, null, 2) + '\n')
    const updated = updateCatalog()
    console.log('Created ' + file + (config ? ' and registered ' + event + ' in ' + hookFile : ''))
    if (updated) console.log('Updated README.md')
    console.log('Structure validated. Finish the draft, then run npm run catalog:generate and npm test.')
  } catch (error) {
    unlinkSync(file)
    if (type === 'skill') rmdirSync(dir)
    if (config && original !== null) writeFileSync(hookFile, original)
    else if (config && existsSync(hookFile)) unlinkSync(hookFile)
    throw error
  }
}

async function main(args) {
  try {
    if (!args.length) return create(await prompt())
    const { positionals, values } = parseArgs({ args, allowPositionals: true, options: {
      description: { type: 'string', short: 'd' },
      event: { type: 'string' },
      help: { type: 'boolean', short: 'h' }
    } })
    const usage = 'npm run create -- <' + types.join('|') + '> <name> [--description "text"] [--event SessionStart]'
    if (values.help) return console.log(usage)
    if (positionals.length !== 2) throw new Error(usage)
    create({ type: positionals[0], name: positionals[1], ...values })
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}

await main(process.argv.slice(2))
