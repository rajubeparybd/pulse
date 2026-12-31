import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { checkDestination, inspect } from './components.mjs'

const start = '<!-- pulse:catalog -->'
const end = '<!-- /pulse:catalog -->'
const escapeHtml = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

function catalog(entries) {
  const rows = ['| Type | Name | Purpose |', '| --- | --- | --- |']
  for (const { type, name, file, description, draft, event } of entries) {
    const label = type[0].toUpperCase() + type.slice(1)
    const path = file.replaceAll('\\', '/')
    const summary = (draft ? 'Draft — ' : '') + (event ? event + ' · ' : '') + description.trim()
    const text = escapeHtml(summary.replace(/\s+/g, ' '))
    const plain = text.replace(/[\\|\[\]*_`]/g, '\\$&')
    rows.push('| ' + label + ' | [`' + name + '`](' + path + ') | ' + plain + ' |')
  }
  return rows.join('\n')
}

export function updateCatalog({ check = false } = {}) {
  const { entries, errors } = inspect({ drafts: !check })
  if (errors.length) throw new Error(errors.join('\n'))
  const file = 'README.md'
  if (!existsSync(file) && !check) return false
  checkDestination(file)
  const content = readFileSync(file, 'utf8')
  const from = content.indexOf(start)
  const to = content.indexOf(end)
  if (from === -1 || to < from || content.lastIndexOf(start) !== from || content.lastIndexOf(end) !== to) {
    throw new Error('Expected one pair of catalog markers in README.md')
  }
  const updated = content.slice(0, from + start.length) + '\n' + catalog(entries) + '\n' + content.slice(to)
  if (updated === content) return false
  if (check) throw new Error('README catalog out of date. Run npm run catalog:generate.')
  writeFileSync(file, updated)
  return true
}

if (import.meta.main) {
  const check = process.argv.includes('--check')
  try {
    const updated = updateCatalog({ check })
    if (check) console.log('Components and README catalog passed validation.')
    else console.log(updated ? 'Updated README.md' : 'README catalog is up to date.')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
