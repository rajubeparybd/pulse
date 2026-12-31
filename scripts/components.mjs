import { spawnSync } from 'node:child_process'
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { readSkill, validName, validateSkills, hasPlaceholders } from './skill.mjs'

export const types = ['skill', 'agent', 'command', 'hook']
export const events = ['SessionStart', 'PreToolUse', 'PostToolUse', 'Stop']

// Every generator destination is relative to the checkout.
export function checkDestination(file) {
  for (let part = file; part !== '.'; part = dirname(part)) {
    if (lstatSync(part, { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw new Error('Refusing to write through a symbolic link at ' + part)
    }
  }
}

export function componentPath(type, name) {
  if (type === 'skill') return join('skills', name, 'SKILL.md')
  if (type === 'hook') return join('hooks', 'scripts', name + '.mjs')
  return join(type + 's', name + '.md')
}

export const hookFile = 'hooks/hooks.json'
export const hookCommand = name => 'node "${CLAUDE_PLUGIN_ROOT}/hooks/scripts/' + name + '.mjs"'

export function readHooks() {
  if (!existsSync(hookFile)) return { hooks: {} }
  const config = JSON.parse(readFileSync(hookFile, 'utf8'))
  if (!config?.hooks || typeof config.hooks !== 'object' || Array.isArray(config.hooks)) {
    throw new Error('Expected a hooks object in ' + hookFile)
  }
  return config
}

function files(dir, extension) {
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter(file => file.endsWith(extension)).sort()
}

function inspectHooks(add, errors) {
  const registered = new Map()
  try {
    for (const [event, groups] of Object.entries(readHooks().hooks)) {
      if (!Array.isArray(groups)) throw new Error(event + ' must contain a list of hook groups')
      for (const group of groups) {
        if (!Array.isArray(group?.hooks) || !group.hooks.length) throw new Error('Missing handlers for ' + event)
        for (const handler of group.hooks) {
          if (handler?.type !== 'command' || !handler.command?.trim()) {
            throw new Error('Expected a command handler for ' + event)
          }
          const name = basename(handler.command, '.mjs"')
          if (handler.command !== hookCommand(name)) continue
          if (!events.includes(event)) errors.push('Unknown Pulse hook event ' + event)
          if (registered.has(name)) errors.push('Duplicate hook registration for ' + name)
          registered.set(name, event)
        }
      }
    }
  } catch (err) {
    errors.push(hookFile + ': ' + err.message)
  }
  for (const file of files('hooks/scripts', '.mjs')) {
    const name = basename(file, '.mjs')
    const event = registered.get(name)
    registered.delete(name)
    if (!event) errors.push(file + ' is not registered in ' + hookFile)
    add('hook', name, event)
  }
  for (const name of registered.keys()) errors.push('Missing ' + componentPath('hook', name))
}

export function inspect({ drafts = false } = {}) {
  const entries = []
  const errors = existsSync('skills') ? validateSkills('skills', { drafts }) : []
  const skills = new Set()
  function add(type, name, event) {
    const file = componentPath(type, name)
    try {
      if (!validName(name)) throw new Error('Invalid component name')
      if (!lstatSync(file).isFile()) throw new Error('Expected a regular file')
      const text = readFileSync(file, 'utf8')
      let description
      let body = text
      if (type !== 'hook') {
        const item = readSkill(text)
        body = item.body
        description = item.data.description
        if (type !== 'command' && item.data.name !== name) throw new Error('Name must match path')
        if (type === 'skill') skills.add(name)
        if (type === 'command' && skills.has(name)) throw new Error('Command conflicts with skill ' + name)
      } else {
        description = text.match(/^\/\/ (.+)/)?.[1] || event
        const check = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' })
        if (check.status !== 0) throw new Error(check.stderr || 'Cannot check script syntax')
      }
      if (typeof description !== 'string' || !description.trim() || description.length > 1024) {
        throw new Error('Expected a description of 1 to 1024 characters')
      }
      if (!body.trim()) throw new Error('Missing instructions')
      const draft = hasPlaceholders(text) || (type === 'hook' && text.includes('// TODO: Implement the handler.'))
      if (!drafts && draft && type !== 'skill') errors.push(file + ': Finish the template')
      if (hasPlaceholders(description)) description = 'Description pending'
      entries.push({ type, name, file, draft, description, event })
    } catch (err) {
      errors.push(file + ': ' + err.message)
    }
  }
  for (const type of types) {
    if (type === 'hook') inspectHooks(add, errors)
    else if (type === 'skill') {
      for (const name of files('skills', '')) add(type, name)
    } else {
      for (const file of files(type + 's', '.md')) add(type, basename(file, '.md'))
    }
  }
  return { entries, errors }
}
