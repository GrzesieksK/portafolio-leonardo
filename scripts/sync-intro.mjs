// Copia la animación de la intro y sus imágenes al proyecto HyperFrames (../intro-hyperframes)
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const web = join(dirname(fileURLToPath(import.meta.url)), '..')
const hf = join(web, '..', 'intro-hyperframes', 'assets')
mkdirSync(hf, { recursive: true })
const files = [
  ['src/intro/introRig.js', 'intro-rig.js'],
  ['public/titulo/cara-3d.webp', 'cara-3d.webp'],
  ['public/titulo/iris-izq.webp', 'iris-izq.webp'],
  ['public/titulo/iris-der.webp', 'iris-der.webp'],
  ['public/titulo/pelota-3d.webp', 'pelota-3d.webp'],
  ['public/frames/lg/001.webp', 'fondo.webp'],
]
for (const [from, to] of files) copyFileSync(join(web, from), join(hf, to))
console.log('intro sincronizada →', hf)
