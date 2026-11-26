// Inline this build's assets; the experiment Worker is bundled by Vite.
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
const base = 'dist'
let html = await readFile(join(base, 'index.html'), 'utf8')
for (const tag of html.match(/<script[^>]+src="[^"]+"[^>]*><\/script>|<link[^>]+rel="stylesheet"[^>]*>/g) ??
  []) {
  const path = tag.match(/(?:src|href)="([^"]+)"/)[1]
  const source = await readFile(join(base, path), 'utf8')
  const inline = tag.startsWith('<script')
    ? '<script type="module">' + source.replace(/<\/script/gi, '<\\/script') + '</script>'
    : '<style>' + source + '</style>'
  html = html.replace(tag, () => inline)
}
await writeFile(join(base, 'QRX.html'), html)
