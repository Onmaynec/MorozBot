import { readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

const roots = ['api/src', 'bot/src']
const files = []

async function collect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const fullPath = resolve(directory, entry.name)
    if (entry.isDirectory()) await collect(fullPath)
    else if (entry.isFile() && entry.name.endsWith('.js')) files.push(fullPath)
  }
}

for (const root of roots) await collect(resolve(root))

let failed = false
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' })
  if (result.status !== 0) failed = true
}

if (failed) process.exit(1)
console.log(`✓ Проверено JavaScript-файлов: ${files.length}`)
