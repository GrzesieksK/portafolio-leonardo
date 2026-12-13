import { useEffect, useRef, useState } from 'react'

export const FRAME_COUNT = 94

// "lg" = horizontal 1600px · "movil" = recorte vertical 608×1080 (pantallas altas, como celulares)
const PORTRAIT = '(max-aspect-ratio: 4/5)'
export function pickSet() {
  return window.matchMedia(PORTRAIT).matches ? 'movil' : 'lg'
}

// ?v=N: versión de los fotogramas (mismos nombres de archivo); evita que el navegador muestre los anteriores
const src = (dir, set, i, v) => `${dir}/${set}/${String(i + 1).padStart(3, '0')}.webp?v=${v}`

/**
 * Precarga la secuencia de fotogramas. El primero se carga antes que todo
 * (para mostrar el fondo estático enseguida) y el resto en segundo plano.
 */
export function useFrames({ dir = 'frames', count = FRAME_COUNT, enabled = true, version = 2 } = {}) {
  const [set, setSet] = useState(pickSet)
  const frames = useRef([])
  const [firstReady, setFirstReady] = useState(false)

  // Cambia de set si el celular gira
  useEffect(() => {
    const mq = window.matchMedia(PORTRAIT)
    const onChange = () => setSet(pickSet())
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    let cancelled = false
    if (!enabled) return
    const list = new Array(count).fill(null)
    frames.current = list

    const load = (i) =>
      new Promise((resolve) => {
        const img = new Image()
        img.decoding = 'async'
        if (dir === 'frames') img.fetchPriority = i === 0 ? 'high' : set === 'movil' ? 'low' : 'auto'
        img.onload = async () => {
          if (cancelled) { resolve(); return }
          // decode() adelanta el trabajo, pero en pestañas en segundo plano puede
          // quedar esperando: como máximo 250 ms y se usa la imagen igual
          let timeout
          await Promise.race([img.decode().catch(() => {}), new Promise((r) => { timeout = setTimeout(r, 250) })])
          clearTimeout(timeout)
          if (!cancelled) list[i] = img
          resolve()
        }
        img.onerror = () => resolve()
        img.src = src(dir, set, i, version)
      })

    ;(async () => {
      await load(0)
      if (cancelled) return
      setFirstReady(true)
      // resto en paralelo, 6 a la vez, en orden
      let next = 1
      const worker = async () => {
        while (!cancelled && next < count) await load(next++)
      }
      await Promise.all(Array.from({ length: 6 }, worker))
    })()

    return () => { cancelled = true }
  }, [set, dir, count, enabled, version])

  return { frames, firstReady, set }
}

/** Devuelve el fotograma cargado más cercano al pedido. */
export function nearestFrame(list, i) {
  if (list[i]) return list[i]
  for (let d = 1; d < list.length; d++) {
    if (list[i - d]) return list[i - d]
    if (list[i + d]) return list[i + d]
  }
  return null
}
