// Strips files the Sites uploader refuses (hidden files and source maps)
// from the build output, so `deploy.json` can point straight at dist/.
// A deleted source map also needs its `//# sourceMappingURL=` line removed,
// otherwise `wrangler deploy` rejects the bundle for pointing at a missing file.
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SOURCE_MAP_REFERENCE = /\n?\/\/# sourceMappingURL=.*\s*$/

function stripReference(mapPath) {
  const jsPath = mapPath.replace(/\.map$/, '')
  try {
    if (!statSync(jsPath).isFile()) return
    const source = readFileSync(jsPath, 'utf8')
    const stripped = source.replace(SOURCE_MAP_REFERENCE, '')
    if (stripped !== source) writeFileSync(jsPath, stripped)
  } catch {
    // The map had no matching script; nothing to strip.
  }
}

function clean(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (name.startsWith('.') || name.endsWith('.map')) {
      rmSync(path, { recursive: true, force: true })
      if (name.endsWith('.map')) stripReference(path)
      continue
    }
    if (statSync(path).isDirectory()) clean(path)
  }
}

clean(fileURLToPath(new URL('../dist', import.meta.url)))
