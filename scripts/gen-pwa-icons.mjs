// scripts/gen-pwa-icons.mjs
// One-off: generates PWA icon PNGs from public/icon.svg
// Usage: node scripts/gen-pwa-icons.mjs
import sharp from 'sharp'
import { readFileSync } from 'fs'
import { mkdirSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')
const svgPath = resolve(root, 'public/icon.svg')
const outDir = resolve(root, 'public/icons')
mkdirSync(outDir, { recursive: true })

const svg = readFileSync(svgPath)

const targets = [
  { name: 'icon-192.png', size: 192 },
  { name: 'icon-512.png', size: 512 },
  { name: 'apple-touch-icon.png', size: 180 },
]

for (const { name, size } of targets) {
  await sharp(svg, { density: 384 })
    .resize(size, size, { fit: 'cover' })
    .png()
    .toFile(resolve(outDir, name))
  console.log(`✓ ${name} (${size}×${size})`)
}

// Maskable variant: same icon but on a larger canvas with padding so the
// OS-cropped circle/squircle doesn't crop the logo.
const maskable = await sharp(svg, { density: 384 })
  .resize(410, 410, { fit: 'contain', background: { r: 99, g: 102, b: 241, alpha: 1 } })
  .png()
  .toFile(resolve(outDir, 'icon-512-maskable.png'))
console.log('✓ icon-512-maskable.png (512×512, 410 logo centered)')

console.log('All icons written to', outDir)
