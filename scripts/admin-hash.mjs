// Prints the number for ADMIN_PATH_HASH in src/lib/adminPath.ts, so the editor
// can be moved without writing its new address into the repository.
// Usage: bun run admin:hash /your-new-path/
const input = process.argv[2]

if (!input) {
  console.error('Usage: bun run admin:hash <new-editor-path>')
  process.exit(1)
}

const clean = input.toLowerCase().replace(/\/+$/, '')
const segment = clean.slice(clean.lastIndexOf('/') + 1)

if (!segment) {
  console.error('That path has no name in it. Try something like /kizuna-something/.')
  process.exit(1)
}

// FNV-1a, 32 bits. Same arithmetic as `hashPath` in src/lib/adminPath.ts.
let hash = 0x811c9dc5
for (let index = 0; index < segment.length; index += 1) {
  hash ^= segment.charCodeAt(index)
  hash = Math.imul(hash, 0x01000193) >>> 0
}

console.log(hash.toString(16).padStart(8, '0'))
