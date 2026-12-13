import { useEffect, useRef } from 'react'
import { ASIENTOS, contornoAsientos } from '../data/palcosGeo.js'
import { dibujarPersona } from './gente/persona.js'
import { escena, GEO, HOJA_Y, BORDE, PISO } from './gente/guion.js'
import { control } from './gente/control.js'

/*
  Gente en los palcos del último fotograma (solo ahí: con el video quieto en su final).
  Un canvas en la franja de los palcos, encima del video y ENCIMA de las líneas de Palcos.jsx
  (si no, los trazos les pasan por encima, sobre todo en la escalera).

  Para que parezcan DENTRO de la foto y no pegados encima:
   · capa A (dentro de la sala): cada persona se recorta a su palco, se oscurece un poco
     y se le pone encima el reflejo del vidrio (la misma foto, transparente). Después se
     borra donde la foto tiene algo DELANTE: los asientos (su contorno medido) y los
     marcos blancos / brillos del vidrio (una máscara sacada de la luz de la propia foto).
   · puertas: la hoja se abre hacia adentro (se angosta contra su bisagra) y la abertura
     se ve más oscura, sin el reflejo.
   · capa B (puerta, escalera y asientos): quien cruza la puerta, baja la escalera o se
     sienta; el borde del palco les tapa los pies. Sombra suave en los escalones.
   · las dos capas se suavizan apenas (como la foto). Cuando se enciende un palco, la gente de
     los demás se oscurece igual que el fondo (el oscurecido de Palcos.jsx queda debajo de este
     canvas: lo hace acá, con el mismo hueco suave alrededor del palco encendido).
  El tiempo solo corre mientras se ve esta parte: al subir o bajar se pausa y, al
  volver, sigue donde quedó.
*/

const VISTA = { lg: [0, 1920], movil: [656, 608] }   // x y ancho del fotograma de cada set
const BANDA = [476, 578]                               // franja de los palcos (y en el fotograma)
const LUZ = [150, 196]       // la máscara de lo que está delante del vidrio: de esta luz (0) a esta (1)
                             // (solo marcos y brillos fuertes: el gris del vidrio no borra a nadie)
const REFLEJO = 0.08         // cuánto del reflejo del vidrio queda encima de quien está adentro
const ULTIMO = 71            // último fotograma (072.webp)
const OSCURO = 0.55          // como .palcos__sombra (CanchaZoom.css)

export default function PalcosGente({ frames, set, foto: estadio }) {
  const ref = useRef(null)

  useEffect(() => {
    const cv = ref.current, fondo = cv.parentElement
    // todo se dibuja en la CPU (willReadFrequently): es una franja chica con cientos de trazos
    // por cuadro; en la tarjeta de video (sobre todo las integradas) eso cuesta mucho más
    const lienzo = (c) => c.getContext('2d', { willReadFrequently: true })
    const ctx = lienzo(cv)
    const nueva = () => document.createElement('canvas')
    // la gente va en dos mitades (palcos pares e impares: nunca se tapan entre sí) y en cada cuadro
    // se redibuja solo una: cada mitad se mueve a 30 cuadros por segundo y el trabajo de cada
    // cuadro es la mitad (son más de 30 personas; dibujarlas todas juntas hacía saltar cuadros)
    const capaA = [nueva(), nueva()], capaB = [nueva(), nueva()], junta = nueva()
    const hoja = nueva(), mascara = nueva(), sombra = nueva()
    const foto = nueva()   // la franja de la foto ya en píxeles del lienzo (reflejos y puertas: copiar
                           // de acá es mucho más rápido que leer la imagen cada vez)
    const A = capaA.map(lienzo), B = capaB.map(lienzo), J = lienzo(junta), h = lienzo(hoja)
    const asientos = new Path2D(ASIENTOS.map((s) => contornoAsientos(s) + 'Z').join(''))
    const [vx, vw] = VISTA[set] ?? VISTA.lg
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let k = 1, ox = 0, oy = 0, W = 0, Hb = 0, dpr = 1, f0 = 0, f1 = 1920
    let mascaraLista = false
    const marco = (c) => c.setTransform(k, 0, 0, k, ox, oy)       // coordenadas del fotograma
    const pixel = (c) => c.setTransform(1, 0, 0, 1, 0, 0)

    // la misma cuenta que el video (object-fit: cover) para que todo calce al píxel
    const medir = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      const cw = Math.round(fondo.clientWidth * dpr), ch = Math.round(fondo.clientHeight * dpr)
      k = Math.max(cw / vw, ch / 1080)
      ox = (cw - vw * k) / 2 - vx * k
      const oyTodo = (ch - 1080 * k) / 2
      const arriba = Math.floor(oyTodo + BANDA[0] * k), abajo = Math.ceil(oyTodo + BANDA[1] * k)
      W = cw; Hb = Math.max(1, abajo - arriba); oy = oyTodo - arriba
      for (const c of [cv, ...capaA, ...capaB, junta, hoja, mascara, sombra, foto]) { c.width = W; c.height = Hb }
      cv.style.top = `${arriba / dpr}px`
      cv.style.height = `${Hb / dpr}px`
      f0 = -ox / k; f1 = (W - ox) / k
      mascaraLista = false
      huecoListo = undefined
    }

    // el oscurecido (como el de Palcos.jsx): todo menos el palco encendido, con borde suave
    let huecoListo, osc = 0
    const hacerSombra = (silueta) => {
      const s = sombra.getContext('2d')
      pixel(s); s.clearRect(0, 0, W, Hb)
      s.fillStyle = '#030504'; s.fillRect(0, 0, W, Hb)
      if (silueta) {
        marco(s)
        s.globalCompositeOperation = 'destination-out'
        s.filter = `blur(${(9 * k).toFixed(1)}px)`
        const p = new Path2D(silueta)
        s.lineWidth = 14; s.lineJoin = 'round'
        s.fill(p); s.stroke(p)
        s.filter = 'none'
        s.globalCompositeOperation = 'source-over'
      }
      huecoListo = silueta
    }

    // máscara: lo claro del vidrio (marcos blancos, parantes, brillos) queda delante de la gente
    const hacerMascara = (img) => {
      const fo = lienzo(foto)
      pixel(fo); fo.clearRect(0, 0, W, Hb)
      marco(fo); fo.imageSmoothingQuality = 'high'
      fo.drawImage(img, vx, 0, vw, 1080)
      const m = mascara.getContext('2d', { willReadFrequently: true })
      pixel(m); m.clearRect(0, 0, W, Hb)
      m.drawImage(foto, 0, 0)
      const d = m.getImageData(0, 0, W, Hb), p = d.data
      const enSala = new Uint8Array(W)
      for (let x = 0; x < W; x++) {
        const fx = (x + 0.5 - ox) / k
        enSala[x] = GEO.some((g) => fx > g.dentro[0] - 2 && fx < g.dentro[1] + 2) ? 1 : 0
      }
      for (let y = 0; y < Hb; y++) {
        const fy = (y + 0.5 - oy) / k, enY = fy > 482 && fy < PISO + 1.5
        for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4
          let al = 0
          if (enY && enSala[x]) {
            const lum = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]
            al = Math.min(1, Math.max(0, (lum - LUZ[0]) / (LUZ[1] - LUZ[0])))
          }
          p[i] = p[i + 1] = p[i + 2] = 0
          p[i + 3] = al * 255
        }
      }
      m.putImageData(d, 0, 0)
      return true
    }

    // una persona: se dibuja aparte, se sombrea (y si está tras el vidrio, se apaga y refleja)
    const figura = (capa, fig, recorte) => {
      const q = fig.q, H = fig.look.alto * q.s
      const bx = q.x - 0.45 * H, by = q.y - 1.12 * H, bw = 0.9 * H, bh = 1.2 * H
      if (bx + bw < f0 || bx > f1) return
      const r = [Math.floor(bx * k + ox) - 2, Math.floor(by * k + oy) - 2, Math.ceil(bw * k) + 4, Math.ceil(bh * k) + 4]
      pixel(h); h.clearRect(...r)
      marco(h)
      dibujarPersona(h, fig.look, q)
      h.globalCompositeOperation = 'source-atop'
      const gr = h.createLinearGradient(0, q.y - H, 0, q.y)
      gr.addColorStop(0, 'rgba(255,248,236,0.06)')
      gr.addColorStop(0.5, 'rgba(0,0,0,0)')
      gr.addColorStop(1, 'rgba(0,0,0,0.16)')
      h.fillStyle = gr
      h.fillRect(bx, by, bw, bh)
      if (fig.g > 0) {
        h.fillStyle = `rgba(12,16,18,${0.06 * fig.g})`
        h.fillRect(bx, by, bw, bh)
        h.globalAlpha = REFLEJO * fig.g
        pixel(h); h.drawImage(foto, ...r, ...r); marco(h)
        h.globalAlpha = 1
      }
      h.globalCompositeOperation = 'source-over'
      capa.save()
      if (recorte) { marco(capa); capa.beginPath(); capa.rect(recorte[0], BANDA[0], recorte[1] - recorte[0], PISO - BANDA[0]); capa.clip() }
      pixel(capa)
      capa.drawImage(hoja, ...r, ...r)
      capa.restore()
    }

    // la hoja de la puerta abriéndose hacia adentro (o = 0 cerrada … 1 abierta)
    const puerta = (palco, o) => {
      const P = GEO[palco].puerta
      if (!P) return
      const [x0, x1] = P.hoja, [y0, y1] = HOJA_Y, [g0, g1] = P.vidrio
      ctx.save(); marco(ctx)
      ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip()
      ctx.drawImage(foto, g0 * k + ox, (y0 + 1) * k + oy, (g1 - g0) * k, (y1 - y0 - 2) * k, x0, y0, x1 - x0, y1 - y0)
      ctx.fillStyle = `rgba(6,8,9,${0.45 * o})`
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
      const wv = (x1 - x0) * (1 - 0.8 * o), dx = P.bis === 'der' ? x1 - wv : x0
      ctx.drawImage(foto, x0 * k + ox, y0 * k + oy, (x1 - x0) * k, (y1 - y0) * k, dx, y0, wv, y1 - y0)
      ctx.fillStyle = `rgba(0,0,0,${0.22 * o})`
      ctx.fillRect(dx, y0, wv, y1 - y0)
      ctx.restore()
    }

    // partes: qué gente se vuelve a dibujar → 2 toda · 0 o 1 una mitad · -1 nadie (quedan las capas
    // de antes; solo se mueven las puertas y el oscurecido)
    const dibujar = (T, partes = 2) => {
      const img = estadio?.current ?? frames?.current?.[ULTIMO]
      if (!img || !W) return
      if (!mascaraLista) mascaraLista = hacerMascara(img)
      const { figuras, puertas } = escena(T)
      if (control.palco >= 0) puertas[control.palco] = Math.max(puertas[control.palco], control.o)   // al entrar a un palco
      if (partes >= 0) for (const n of partes === 2 ? [0, 1] : [partes]) dibujarGente(n, figuras.filter((f) => f.palco % 2 === n))

      // al canvas visible: A suavizada, las puertas, B suavizada (cada una junta sus dos mitades)
      const suave = `blur(${(0.24 * k).toFixed(2)}px)`
      const pegar = ([c0, c1]) => {
        J.clearRect(0, 0, W, Hb); J.drawImage(c0, 0, 0); J.drawImage(c1, 0, 0)
        ctx.filter = suave; ctx.drawImage(junta, 0, 0); ctx.filter = 'none'
      }
      pixel(ctx); ctx.clearRect(0, 0, W, Hb)
      pegar(capaA)
      puertas.forEach((o, i) => { if (o > 0.002) puerta(i, o) })
      pegar(capaB)
      if (osc > 0.002) {   // otro palco encendido: esta gente (y sus puertas) se oscurece con el fondo
        if (huecoListo !== control.hueco) hacerSombra(control.hueco)
        ctx.globalCompositeOperation = 'source-atop'
        ctx.globalAlpha = osc
        ctx.drawImage(sombra, 0, 0)
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
      }
    }

    const dibujarGente = (n, figuras) => {
      const a = A[n], b = B[n]
      // capa A: dentro de la sala (de atrás hacia adelante)
      pixel(a); a.clearRect(0, 0, W, Hb)
      figuras.filter((f) => f.lugar === 'dentro').sort((p, q) => q.z - p.z)
        .forEach((f) => figura(a, f, GEO[f.palco].dentro))
      a.globalCompositeOperation = 'destination-out'
      a.drawImage(mascara, 0, 0)
      marco(a); a.fill(asientos)
      a.globalCompositeOperation = 'source-over'

      // capa B: puerta, escalera y asientos (de arriba hacia abajo)
      pixel(b); b.clearRect(0, 0, W, Hb)
      const fuera = figuras.filter((f) => f.lugar !== 'dentro').sort((p, q) => p.q.y - q.q.y)
      marco(b)
      for (const f of fuera) {   // sombra en el escalón
        if (f.lugar !== 'afuera' || f.q.y > BORDE - 1) continue
        const H = f.look.alto * f.q.s
        b.fillStyle = 'rgba(0,0,0,0.26)'
        b.beginPath(); b.ellipse(f.q.x, f.q.y, 0.15 * H, 0.03 * H, 0, 0, Math.PI * 2); b.fill()
      }
      fuera.forEach((f) => figura(b, f, null))
      marco(b)
      b.clearRect(f0 - 10, BORDE + 0.4, f1 - f0 + 20, BANDA[1] - BORDE)
    }

    // el tiempo solo corre con el video quieto en su final (esta parte en pantalla)
    let T = 6, raf = 0, ultimo = 0, activo = false, abierta = -1, mitad = 0
    // el oscurecido va hacia su valor como la transición del fondo (0,4 s)
    const oscurecer = (dt) => {
      const meta = control.sel >= 0 ? OSCURO : 0
      const antes = osc
      osc += (meta - osc) * (1 - Math.exp(-dt / 0.12))
      if (Math.abs(meta - osc) < 0.002) osc = meta
      return osc !== antes
    }
    const tick = (ahora) => {
      raf = requestAnimationFrame(tick)
      if (control.oculto) { ultimo = ahora; return }   // dentro de un palco: no se ve, se pausa
      const dt = Math.min(0.1, (ahora - ultimo) / 1000)
      const cambia = oscurecer(dt)
      if (reducido) { ultimo = ahora; if (cambia) dibujar(T, -1); return }   // sin movimiento: la gente quieta
      if (control.palco >= 0) {   // entrando a un palco: la cámara se mueve y la gente queda quieta
        ultimo = ahora            // (dibujarla es lo más caro); solo se abre o cierra la puerta
        if (control.o !== abierta) { abierta = control.o; dibujar(T, -1) }
        return
      }
      abierta = -1
      T += dt
      ultimo = ahora
      dibujar(T, mitad)
      mitad = 1 - mitad
    }
    const revisar = () => {
      const fin = fondo.classList.contains('zoom__fondo--final')
      if (fin && !activo) {
        activo = true
        dibujar(T)
        ultimo = performance.now(); raf = requestAnimationFrame(tick)
      } else if (!fin && activo) {
        activo = false
        cancelAnimationFrame(raf)
      }
    }
    // solo en desarrollo: ver un momento exacto (window.__gente.ver(t)) para revisar la escena
    if (import.meta.env.DEV) window.__gente = { get T() { return T }, ver(t) { T = t; dibujar(T) }, pausa() { cancelAnimationFrame(raf); activo = false } }
    const mo = new MutationObserver(revisar)
    mo.observe(fondo, { attributes: true, attributeFilter: ['class'] })
    const ro = new ResizeObserver(() => { medir(); dibujar(T) })
    ro.observe(fondo)
    medir()
    revisar()
    return () => { cancelAnimationFrame(raf); mo.disconnect(); ro.disconnect() }
  }, [frames, set, estadio])

  return <canvas ref={ref} className="zoom__gente" aria-hidden="true" />
}
