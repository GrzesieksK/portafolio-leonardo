import { useEffect, useRef, useState, useCallback } from 'react'
import { useFrames, nearestFrame } from '../hooks/useFrames.js'
import Palcos from './Palcos.jsx'
import PalcosGente from './PalcosGente.jsx'
import PalcoInterior from './PalcoInterior.jsx'
import { precargarInterior } from './interiorCarga.js'
import { SALA } from '../data/clientes.js'
import PalcosMovil from './PalcosMovil.jsx'
import Marcador from './Marcador.jsx'
import GuiaScroll from './GuiaScroll.jsx'
import './CanchaZoom.css'

/*
  Parte 4 — Zoom a la cancha (video-zoom-cancha.mp4, 72 fotogramas).
  Es la CONTINUACIÓN del fondo de la presentación: su primer fotograma es exactamente
  el último de la portada (la cancha a ras del césped). Al salir de la presentación,
  este video toma el lugar del fondo (fijo en pantalla, misma imagen y mismo
  oscurecido: el cambio no se nota) y desde ahí se reproduce mientras la presentación
  sube y la división "Clientes" pasa por encima.

  Desde la presentación:
   1. → "Clientes" centrado: el video ya avanza detrás (EN_CLIENTES).
   2. → la división sale por arriba y queda solo el video, en su último fotograma
        (la tribuna).
  El oscurecido NO se desvanece: pertenece a la presentación y sube con ella (su
  borde queda tapado por la tira rasgada de arriba de "Clientes"); debajo, el video
  limpio.
  Las paradas las maneja useHeroScroll; los puntos del recorrido llegan por
  recorridoRef para que el video avance exactamente entre ellas.
  Efecto suave: el video sigue al scroll con un leve retraso y mezcla cada par de
  fotogramas vecinos, así no se notan saltos entre fotograma y fotograma.

  Paneo (frames-paneo, 72 fotogramas): desde los palcos, 2 gestos más mueven la cámara
  hacia la derecha y arriba hasta la pantalla gigante (gesto 1: mitad, gesto 2: final).
  Su fotograma 1 es exactamente el último del zoom (y se funde con el video en los
  siguientes 5, cuando la cámara aún casi no se mueve): el paso no se nota. Las líneas,
  la gente y los escudos van pegados a la foto de los palcos: se ocultan al instante
  apenas la cámara empieza a moverse (zoom__fondo--paneo) y vuelven al regresar.
  Al final, la pantalla gigante se enciende como marcador con los datos de contacto
  (Marcador.jsx) la primera vez que el último fotograma está pintado; desde ahí no se apaga:
  si la cámara vuelve, la info sigue pegada a la pantalla en cada fotograma del paneo.
*/
export const ZOOM_PASOS = 2  // pasos después de los palcos: el paneo hacia la pantalla gigante
const COUNT = 72
const PANEO = 72
const FINAL = 69 / (COUNT - 1)   // desde el fotograma 070 el encuadre ya es el del final
const EN_CLIENTES = 0.45     // avance con "Clientes" centrado (scroll 1); el scroll 2 lo termina
const QUIETO = 0.004         // por debajo de este avance del paneo la cámara sigue en los palcos
export const VISTA_MOVIL = '(max-width: 767px), (max-width: 1024px) and (max-height: 520px) and (pointer: coarse)'

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))

export default function CanchaZoom({ sectionRef, rangeRef, recorridoRef }) {
  const fondoRef = useRef(null)
  const [dentro, setDentro] = useState(null)        // palco en el que se entró
  const [movil, setMovil] = useState(() => window.matchMedia(VISTA_MOVIL).matches)
  const tribunaRef = useRef(null)
  const [palcosVisibles, setPalcosVisibles] = useState(false)
  const cerrar = useCallback(() => setDentro(null), [])
  const canvasRef = useRef(null)
  const veloRef = useRef(null)
  const marcadorRef = useRef(null)
  const seguirRef = useRef(null)   // Marcador: pega la info a la pantalla del fotograma pintado
  // los fotogramas se cargan cuando la sección se acerca (no compiten con la portada)
  const [cerca, setCerca] = useState(false)
  useEffect(() => {
    const el = sectionRef.current
    if (!el || cerca) return
    // En móvil, dar margen para precargar la secuencia mientras se lee la presentación.
    const margen = movil ? `${Math.round(window.innerHeight * 1.5)}px 0px` : '300% 0px'
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      setCerca(true)
      io.disconnect()
    }, { rootMargin: margen })
    io.observe(el)
    return () => io.disconnect()
  }, [cerca, movil, sectionRef])
  // v3: fotogramas a 1920 px con nitidez que sube de a poco hasta el último
  const { frames, set } = useFrames({ dir: 'frames-zoom', count: COUNT, enabled: cerca, version: 3 })
  // el paneo se carga cuando el zoom ya va por la mitad (no compite con sus fotogramas)
  const [cercaPaneo, setCercaPaneo] = useState(false)
  const pedirPaneo = useRef(false)
  const pedirSala = useRef(false)
  // v2: limpieza + enfoque adaptado a cada cuadro (el video pierde detalle a mitad del paneo)
  const paneo = useFrames({ dir: 'frames-paneo', count: PANEO, enabled: cercaPaneo, version: 2 })
  const framesPaneo = paneo.frames
  const activo = !movil || cerca

  useEffect(() => {
    const mq = window.matchMedia(VISTA_MOVIL)
    const actualizar = () => setMovil(mq.matches)
    mq.addEventListener('change', actualizar)
    return () => mq.removeEventListener('change', actualizar)
  }, [])

  useEffect(() => {
    if (!activo) return
    const canvas = canvasRef.current, fondo = fondoRef.current, marcador = marcadorRef.current
    const ctx = canvas.getContext('2d')
    let raf = 0, last = performance.now(), dirty = true
    let progress = -1, cuadro = -1, drawnAt = -1, visible = null, velo = '', moviendo = false
    let final = fondo.classList.contains('zoom__fondo--final')
    let llegadaPalcos = null
    const aviso = fondo.querySelector('.palcos__aviso')
    // marcador: encendido (la 1.ª vez que la cámara llega; ya no se apaga) · ve (la pantalla está en el
    // fotograma pintado) · fin (cámara quieta al final: la guía "Sube para volver") · pintado: el
    // último fotograma pintado entero (zoom < 1000 ≤ paneo)
    let encendido = false, ve = false, fin = false, pintado = -1

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(canvas.clientWidth * dpr)
      canvas.height = Math.round(canvas.clientHeight * dpr)
      dirty = true
    }
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    resize()

    const draw = (img, alpha) => {
      const cw = canvas.width, ch = canvas.height
      const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight) // object-fit: cover
      const w = img.naturalWidth * s, h = img.naturalHeight * s
      ctx.imageSmoothingQuality = 'high'          // (cambiar el tamaño del canvas lo reinicia)
      ctx.globalAlpha = alpha
      ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h)
      ctx.globalAlpha = 1
    }
    const mostrar = (v) => {
      if (v === visible) return
      visible = v
      fondo.style.visibility = v ? 'visible' : 'hidden'
    }
    // los palcos se pueden señalar solo con el video quieto en su último fotograma
    const marcarFinal = (v) => {
      if (v === final) return
      final = v
      fondo.classList.toggle('zoom__fondo--final', v)
      setPalcosVisibles(v)
    }
    // con la cámara del paneo en movimiento, lo pegado a la foto de los palcos se oculta al instante
    const marcarPaneo = (v) => {
      if (v === moviendo) return
      moviendo = v
      fondo.classList.toggle('zoom__fondo--paneo', v)
    }
    // el marcador va pegado a la pantalla gigante: se enciende una vez y después la sigue
    const encender = () => {
      if (encendido) return
      encendido = true
      marcador.classList.add('marcador--on')
    }
    const marcarVe = (v) => {
      if (v === ve) return
      ve = v
      marcador.classList.toggle('marcador--ve', v)
    }
    const marcarFin = (v) => {
      if (v === fin) return
      fin = v
      marcador.classList.toggle('marcador--fin', v)
    }
    // fotograma "decimal" de una secuencia: se mezclan los dos vecinos (mezclar = false: el más
    // cercano, entero)
    const pintar = (lista, n, f, mezclar = true) => {
      const i0 = mezclar ? Math.floor(f) : Math.round(f), a = mezclar ? f - i0 : 0
      const img0 = nearestFrame(lista, i0)
      const img1 = lista[Math.min(n - 1, i0 + 1)]
      if (!img0) return false
      draw(img0, 1)
      if (img1 && a > 0.02) draw(img1, a)
      return !!lista[i0]
    }

    // Antes de retomar cualquiera de las dos secuencias vuelve al recorte central
    // del fotograma 072. Durante el giro se mantiene quieto el reloj del video.
    let regreso = null
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const tick = (now) => {
      raf = requestAnimationFrame(tick)
      const P = recorridoRef?.current?.puntos?.()
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!P) return
      const y = window.scrollY
      const tribuna = tribunaRef.current
      if (tribuna && final && Math.abs(y - P.pantalla) > 3 && !reducido) {
        const centro = (tribuna.scrollWidth - tribuna.clientWidth) / 2
        if (!regreso && Math.abs(tribuna.scrollLeft - centro) > 1) {
          regreso = { inicio: now, desde: tribuna.scrollLeft }
        }
        if (regreso) {
          const u = clamp((now - regreso.inicio) / 260)
          tribuna.scrollLeft = regreso.desde + (centro - regreso.desde) * u * u * (3 - 2 * u)
          if (u < 1) return
        }
      }
      regreso = null
      // antes de salir de la presentación se ve el fondo de la portada (idéntico)
      mostrar(y > P.inicio + 1)
      if (y < P.inicio - window.innerHeight) { progress = -1; cuadro = -1; pintado = -1; marcarFinal(false); marcarVe(false); marcarFin(false); return } // lejos: no dibuja

      // presentación → 0 · "Clientes" → EN_CLIENTES · "Clientes" ya salió → 1 (último fotograma,
      // los palcos) · después, el paneo: 0 en los palcos → 1 en la pantalla gigante
      const tramo = (a, b) => clamp((y - a) / Math.max(1, b - a))
      const t = y < P.clientes ? EN_CLIENTES * tramo(P.inicio, P.clientes)
        : EN_CLIENTES + (1 - EN_CLIENTES) * tramo(P.clientes, P.pantalla)
      // El navegador puede redondear la parada una fracción de píxel hacia el paneo.
      const tp = !movil && y <= P.pantalla + 1 ? 0 : tramo(P.pantalla, P.fin)
      // al llegar al final el video alcanza al scroll más rápido (los palcos aparecen enseguida)
      progress = progress < 0 ? t : progress + (t - progress) * (1 - Math.exp(-dt * (t > 0.9 ? 26 : 12)))
      if (Math.abs(t - progress) < 0.0005) progress = t
      // el paneo se reproduce como un video hacia el fotograma que marca el scroll: a su propio ritmo
      // (24–60 fotogramas por segundo), no al del frenado del scroll. La cámara del video va rápido a
      // mitad de camino (hasta 64 px por fotograma): frenarla con el scroll mostraría los últimos
      // fotogramas en cámara lenta, a saltos
      const meta = tp * (PANEO - 1)
      if (cuadro < 0) cuadro = meta
      const d = meta - cuadro
      cuadro = Math.abs(d) < 0.01 ? meta : cuadro + Math.sign(d) * Math.min(Math.abs(d), clamp(Math.abs(d) * 6, 24, 60) * dt)
      const avance = cuadro / (PANEO - 1)
      // Dar ventaja a la entrada antes de que empiece la descarga del paneo.
      if (!pedirSala.current && progress > 0.02) {
        pedirSala.current = true
        precargarInterior(SALA)
      }
      if (!pedirPaneo.current && progress >= EN_CLIENTES) { pedirPaneo.current = true; setCercaPaneo(true) }
      // los últimos 3 fotogramas (070–072) ya tienen el encuadre final (solo cambia la nitidez):
      // los palcos se activan desde ahí, mientras el scroll termina de llegar (y con el paneo quieto)
      const enPalcos = avance < QUIETO && y < P.pantalla + 24
      marcarFinal(movil
        ? progress >= FINAL && Math.abs(y - P.pantalla) <= 3 && enPalcos
        : progress >= FINAL && y >= P.pantalla - 48 && enPalcos)
      marcarPaneo(!enPalcos)

      // fotograma: del zoom (mezcla de vecinos, se mueve poco entre uno y otro) o, ya en el paneo, del
      // paneo SIN mezclar, siempre uno entero: ahí la mezcla de dos vecinos se vería doble (borrosa)
      const f = avance > 0 ? 1000 + Math.round(cuadro) : progress * (COUNT - 1)
      if (dirty || Math.abs(f - drawnAt) > 0.01 || (!movil && f === COUNT - 1 && drawnAt !== f)) {
        const enPaneo = f >= 1000 && framesPaneo.current.some(Boolean)   // (sin cargar aún: los palcos)
        const completo = enPaneo ? pintar(framesPaneo.current, PANEO, f - 1000, false) : pintar(frames.current, COUNT, Math.min(f, COUNT - 1))
        // si el fotograma pedido faltaba (se pintó el más cercano), se reintenta en el cuadro siguiente
        drawnAt = completo && (enPaneo || f < 1000) ? f : -1
        if (drawnAt >= 0) pintado = drawnAt
        dirty = false
      }
      // Primera visita en escritorio: esperar el encuadre final y la entrada del aviso.
      if (!movil && !fondo.hasAttribute('data-palcos-escritorio')) {
        if (!final || Math.abs(y - P.pantalla) > 2) llegadaPalcos = null
        else {
          llegadaPalcos ??= now
          // Si falla el último archivo, permitir continuar con el cuadro más cercano.
          const cuadroListo = drawnAt === COUNT - 1 || now - llegadaPalcos > 10000
          if (cuadroListo && !aviso.getAnimations().length && now > llegadaPalcos) {
            fondo.dataset.palcosEscritorio = 'true'
          }
        }
      }
      // la pantalla gigante se enciende la primera vez que el último fotograma del paneo está pintado
      // (y el scroll llegando al final). Desde ahí la info no se apaga: sigue a la pantalla en cada
      // fotograma del paneo (Marcador.jsx) y solo se oculta cuando la pantalla sale de cuadro
      const alFinal = drawnAt === 1000 + PANEO - 1 && y >= P.fin - 48
      if (alFinal) encender()
      marcarFin(alFinal)
      marcarVe(encendido && pintado >= 1000 && !!seguirRef.current?.(pintado - 1000))

      // el oscurecido acompaña a la presentación: su borde de abajo va con el final
      // de la presentación (sin desvanecerse); debajo queda el video limpio
      const v = `translate3d(0, ${Math.min(0, Math.round(P.presFin - y))}px, 0)`
      if (v !== velo) { velo = v; veloRef.current.style.transform = v }
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [frames, framesPaneo, set, recorridoRef, movil, activo])

  return (
    <section ref={sectionRef} className="zoom" style={{ '--pasos': ZOOM_PASOS }} aria-label="Cancha" data-palcos-movil={movil || undefined}>
      {/* fondo fijo: continúa el fondo de la presentación */}
      <div ref={fondoRef} className={`zoom__fondo${movil && !cerca ? ' zoom__fondo--espera' : ''}`} aria-hidden={movil ? undefined : true}>
        <canvas ref={canvasRef} className="zoom__video" />
        <div ref={veloRef} className="zoom__velo" />
        {/* palcos del último fotograma: líneas resaltadas; al pasar el mouse se encienden */}
        {!movil && <Palcos set={set} onEntrar={setDentro} dentro={dentro !== null} />}
        {/* gente en los palcos, ENCIMA de las líneas (si no, los trazos les pasan por encima en la
            escalera); se oscurece sola cuando se enciende otro palco. Solo en el último fotograma */}
        {!movil && <PalcosGente frames={frames} set={set} />}
        {/* en los palcos: la indicación para seguir bajando hacia la pantalla gigante */}
        {movil && palcosVisibles && (
          <PalcosMovil ref={tribunaRef} set={set} onEntrar={setDentro} dentro={dentro !== null} />
        )}
        <GuiaScroll dir="abajo" />
      </div>
      {/* final del paneo: la pantalla gigante como marcador, con los datos de contacto */}
      <Marcador set={set} ref={marcadorRef} seguirRef={seguirRef} />
      {/* clic en un palco con interior: se entra por su puerta (va encima de todo) */}
      {dentro !== null && (
        <PalcoInterior palco={dentro} set={set} fondoRef={fondoRef} onCerrar={cerrar}
          tribunaRef={movil ? tribunaRef : null} />
      )}
      {/* scroll 2: la división sale por arriba y queda solo el video (último fotograma) */}
      <div className="zoom__pantalla" aria-hidden="true" />
      {/* pasos con solo el video después de los palcos (ZOOM_PASOS): el paneo a la pantalla gigante */}
      <div ref={rangeRef} className="zoom__recorrido" aria-hidden="true" />
    </section>
  )
}
