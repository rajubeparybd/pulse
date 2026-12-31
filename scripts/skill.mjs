import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import MarkdownIt from 'markdown-it'
import { parse } from 'yaml'

const markdown = new MarkdownIt()

export function validName(name) {
  return typeof name === 'string' && name.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)
}

export function readSkill(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)
  if (!match) throw new Error('Expected YAML frontmatter between --- lines')
  const data = parse(match[1], { maxAliasCount: 0 })
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Expected YAML mapping')
  return { data, body: text.slice(match[0].length) }
}

function* references(tokens) {
  for (const token of tokens) {
    if (token.type === 'link_open') yield token.attrGet('href')
    if (token.type === 'image') yield token.attrGet('src')
    if (token.children) yield* references(token.children)
  }
}

function checkFiles(root, dir, report) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name)
    const label = relative(root, file)
    if (entry.isSymbolicLink()) {
      report(label + ' must be self-contained, replace symlink with a local file')
    } else if (entry.isDirectory()) {
      checkFiles(root, file, report)
    } else if (entry.name.endsWith('.md')) {
      if (entry.name === 'SKILL.md' && dir !== root) report('Nested skill at ' + label)
      const text = readFileSync(file, 'utf8')
      for (const url of references(markdown.parse(text, {}))) {
        if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)) continue
        let path
        try {
          path = decodeURIComponent(url.split(/[?#]/)[0])
        } catch {
          report(label + ' has an invalid URL ' + url)
          continue
        }
        const target = resolve(dirname(file), path)
        if (!target.startsWith(root + sep) || !statSync(target, { throwIfNoEntry: false })?.isFile()) {
          report(label + ' has a missing or out-of-scope file ' + url)
        }
      }
    }
  }
}

export function hasPlaceholders(text) {
  return /<(?:Describe|State|Identify|Explain) [^>]+>/.test(text)
}

export function validateSkills(folder, { drafts = false } = {}) {
  const errors = []
  const names = new Set()
  const entries = readdirSync(folder, { withFileTypes: true })
  if (!entries.length) errors.push('No skills found')
  for (const entry of entries) {
    const root = resolve(folder, entry.name)
    const report = message => errors.push(entry.name + ': ' + message)
    if (!entry.isDirectory() || !readdirSync(root, { withFileTypes: true })
      .some(file => file.name === 'SKILL.md' && file.isFile())) {
      report('Expected a directory containing SKILL.md')
      continue
    }
    try {
      const { data: { name, description }, body } = readSkill(readFileSync(join(root, 'SKILL.md'), 'utf8'))
      if (!validName(name)) report('Invalid or missing skill name')
      if (names.has(name)) report('Duplicate name ' + name)
      names.add(name)
      if (name !== entry.name) report('Name must match directory')
      if (typeof description !== 'string' || !description.trim() || description.length > 1024) {
        report('Description must contain 1 to 1024 characters')
      }
      if (!body.trim()) report('Missing instructions')
      if (!drafts && hasPlaceholders(description + '\n' + body)) {
        report('Replace template placeholders')
      }
      checkFiles(root, root, report)
    } catch (err) {
      report(err.message)
    }
  }
  return errors
}
