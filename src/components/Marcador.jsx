import { useEffect, useRef } from 'react'
import PantallaContacto from './PantallaContacto.jsx'
import GuiaScroll from './GuiaScroll.jsx'
import { PANTALLA_DESDE, PANTALLA_PANEO } from '../data/pantallaPaneo.js'
import './Marcador.css'

/*
  La pantalla gigante del final del paneo, encendida como marcador con mis datos de contacto
  (PantallaContacto.jsx: lo mismo que muestran las teles de los palcos disponibles).

  Va pegada a la pantalla de la foto (último fotograma del paneo): se ubica con el mismo encuadre que
  el canvas del video (cover; en celular el recorte vertical) y se recorta a lo visible.
  · Se enciende la primera vez que la cámara llega al final (CanchaZoom pone .marcador--on).
  · Una vez encendida NO se apaga: si la cámara se mueve (scroll hacia arriba), la info sigue pegada
    a la pantalla del fotograma que se ve (seguirRef: CanchaZoom la llama con cada fotograma pintado;
    las esquinas de la pantalla en cada fotograma están medidas en pantallaPaneo.js) y se va de cuadro
    junto con ella.
*/

// la pantalla en el último fotograma (frames-paneo/lg/072), en px del fotograma de 1920×1080
// (medida: lo oscuro va de x 437–441 a 1478–1480 y de y 209–211 a 630–631; cubre hasta el marco)
const PANTALLA = { x0: 439, y0: 210, x1: 1480, y1: 631 }
// encuadre de cada juego de fotogramas dentro del fotograma de 1920×1080
const ENCUADRE = { lg: { x: 0, w: 1920 }, movil: { x: 656, w: 608 } }
const ULTIMO = PANTALLA_DESDE + PANTALLA_PANEO.length - 1

// homografía (3×3, h33 = 1) que lleva 4 puntos a otros 4: [[x,y]…] → [[u,v]…]
function homografia(de, a) {
  const M = [], b = []
  for (let i = 0; i < 4; i++) {
    const [x, y] = de[i], [u, v] = a[i]
    M.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u)
    M.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v)
  }
  // Gauss con pivoteo parcial
  for (let c = 0; c < 8; c++) {
    let p = c
    for (let r = c + 1; r < 8; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    [b[c], b[p]] = [b[p], b[c]]
    for (let r = c + 1; r < 8; r++) {
      const f = M[r][c] / M[c][c]
      for (let k = c; k < 8; k++) M[r][k] -= f * M[c][k]
      b[r] -= f * b[c]
    }
  }
  const h = new Array(8)
  for (let r = 7; r >= 0; r--) {
    let s = b[r]
    for (let k = r + 1; k < 8; k++) s -= M[r][k] * h[k]
    h[r] = s / M[r][r]
  }
  return h   // [a, b, c, d, e, f, g, h]
}
const aplicar = (h, [x, y]) => {
  const w = h[6] * x + h[7] * y + 1
  return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]
}
const esquinas = (r) => [[r[0], r[1]], [r[2], r[3]], [r[4], r[5]], [r[6], r[7]]]
const MEDIDA_FINAL = esquinas(PANTALLA_PANEO[PANTALLA_PANEO.length - 1])

// ref: la capa entera (CanchaZoom le pone las clases) · seguirRef: CanchaZoom la llama con el índice del
// fotograma del paneo pintado; devuelve si la pantalla está en ese fotograma
export default function Marcador({ set, ref, seguirRef }) {
  const panelRef = useRef(null)
  const fondoRef = useRef(null)
  useEffect(() => {
    const panel = panelRef.current, fondo = fondoRef.current, el = panel?.parentElement
    if (!el || !fondo) return
    let geo = null, cuadro = -1
    // ubica el panel sobre la pantalla de la foto, con el mismo encuadre (cover) que el canvas
    const ubicar = () => {
      const W = el.clientWidth, H = el.clientHeight, e = ENCUADRE[set] ?? ENCUADRE.lg
      const s = Math.max(W / e.w, H / 1080)
      const ox = (W - e.w * s) / 2, oy = (H - 1080 * s) / 2
      const x0 = (PANTALLA.x0 - e.x) * s + ox, x1 = (PANTALLA.x1 - e.x) * s + ox
      const y0 = PANTALLA.y0 * s + oy, y1 = PANTALLA.y1 * s + oy
      // recortado a lo visible (en celular la pantalla es más ancha que el teléfono)
      const a = Math.max(0, x0), b = Math.min(W, x1)
      Object.assign(panel.style, { left: `${a}px`, top: `${y0}px`, width: `${b - a}px`, height: `${y1 - y0}px` })
      const corte = x0 < 0 || x1 > W
      panel.dataset.corte = corte ? 'si' : 'no'
      // la pantalla entera, con LEDs apagados: en celular lo que quedaba fuera de cuadro entra al
      // mover la cámara (sin esto se vería la pantalla negra de la foto)
      Object.assign(fondo.style, {
        left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px`, display: corte ? '' : 'none',
      })
      fondo.style.setProperty('--led', `${Math.max(3, 0.0105 * (y1 - y0)).toFixed(2)}px`)
      // la franja roja de arriba sigue a lo ancho de la pantalla entera (con su línea amarilla)
      const barra = panel.querySelector('.marcador__barra')
      if (corte && barra) {
        fondo.style.setProperty('--barra', `${barra.offsetHeight}px`)
        fondo.style.setProperty('--linea', `${(0.007 * (y1 - y0)).toFixed(2)}px`)
      }
      geo = { s, ox, oy, ex: e.x, y0, h: y1 - y0, panel: [a, b - a], fondo: [x0, x1 - x0] }
      cuadro = -1   // recalcular la transformación con la nueva medida
    }
    const ro = new ResizeObserver(ubicar)
    ro.observe(el)
    ubicar()

    // la info pegada a la pantalla del fotograma c: la homografía entre la pantalla del último
    // fotograma y la del fotograma c, aplicada a las esquinas de cada capa (en px del fotograma)
    const seguir = (c) => {
      if (c < PANTALLA_DESDE || c > ULTIMO || !geo) return false
      if (c === cuadro) return true
      cuadro = c
      if (c === ULTIMO) { panel.style.transform = fondo.style.transform = ''; return true }   // en su lugar: nítido
      const { s, ox, oy, ex, y0, h } = geo
      const H = homografia(MEDIDA_FINAL, esquinas(PANTALLA_PANEO[c - PANTALLA_DESDE]))
      const matriz = ([a, w]) => {
        // esquinas de la capa → fotograma → fotograma c → pantalla → relativas a la capa
        const local = [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => {
          const [fx, fy] = aplicar(H, [(a + x - ox) / s + ex, (y0 + y - oy) / s])
          return [(fx - ex) * s + ox - a, fy * s + oy - y0]
        })
        // matrix3d que lleva el rectángulo de la capa (w×h) a esas 4 esquinas
        const m = homografia([[0, 0], [w, 0], [w, h], [0, h]], local)
        return `matrix3d(${m[0]},${m[3]},0,${m[6]},${m[1]},${m[4]},0,${m[7]},0,0,1,0,${m[2]},${m[5]},0,1)`
      }
      panel.style.transform = matriz(geo.panel)
      if (fondo.style.display !== 'none') fondo.style.transform = matriz(geo.fondo)
      return true
    }
    if (seguirRef) seguirRef.current = seguir
    return () => { ro.disconnect(); if (seguirRef) seguirRef.current = null }
  }, [set, seguirRef])

  return (
    <div ref={ref} className="marcador">
      <div ref={fondoRef} className="marcador__fondo" />
      <PantallaContacto ref={panelRef} />
      {/* el final de la página: la indicación para volver hacia arriba */}
      <GuiaScroll dir="arriba" />
    </div>
  )
}
