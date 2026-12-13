import { useCallback, useEffect, useRef, useState } from 'react'
import Titulo from './Titulo.jsx'
import { useFrames, nearestFrame, FRAME_COUNT } from '../hooks/useFrames.js'
import { useHeroScroll } from '../hooks/useHeroScroll.js'
import { VISTA_MOVIL, ZOOM_PASOS } from './CanchaZoom.jsx'
import './Hero.css'

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (t) => t * t * (3 - 2 * t)
const easeIn = (t) => t * t * t

/*
  Momentos del video (video-secuencia-2, 94 fotogramas) y los 2 scrolls:
  0–47  vista aérea del estadio, la cámara baja · 47–68 atraviesa el techo ·
  68–80 entra a la cancha · 80–93 a ras del césped, final estático.
  Scroll 1 → fotograma 47: vista aérea cercana; el título ya se fue.
  Scroll 2 → fotograma 93: la cancha despejada. Se queda así PRES_ESPERA_MS y,
  SIN hacer scroll, la cancha se oscurece en su lugar y la presentación aparece
  subiendo suavemente. (Un scroll más: la división.)
  El título se desvanece de forma progresiva, a la par del avance del video:
  desde el primer movimiento baja su opacidad, se acerca a cámara y se desenfoca,
  y termina de disolverse al llegar al primer scroll (~fotograma 46).
*/
const STEPS = 2
const INTRO_MAX_MS = 3200   // la intro dura 2 s: pasado este tiempo, el scroll se libera sí o sí
const TITLE_GONE_AT = 0.5   // avance (0–1) en el que el título ya desapareció
// Aparición de la presentación (por tiempo, al llegar a la cancha)
const PRES_ESPERA_MS = 89   // la cancha se ve sola este tiempo…
const PRES_ENTRA_MS = 152   // …y luego aparece todo en este tiempo (tiempos aprobados)
const PAUSA_MAX_MS = 1800   // tope de la pausa del scroll de la primera vez (red de seguridad)
const PRES_SALE_MS = 450   // si vuelves a subir, se va así de rápido
const VELO_TO = 0.6         // (0–1 de la aparición) la cancha termina de oscurecerse
const PRES_FROM = 0.2       // la presentación empieza a aparecer… y termina en 1
const PRES_SUBIDA = 56      // px que sube mientras aparece
const easeOut = (t) => 1 - Math.pow(1 - t, 3)

function titleStyle(p) {
  const t = clamp(p / TITLE_GONE_AT)          // 0 → 1 a la par del scroll
  const scale = 1 + t * 0.15 + easeIn(t) * 0.85
  const blur = t * t * 10
  return {
    transform: `translate3d(0, ${-easeIn(t) * 5}%, 0) scale(${scale.toFixed(4)})`,
    opacity: (1 - t).toFixed(4),
    filter: blur > 0.1 ? `blur(${blur.toFixed(2)}px)` : 'none',
  }
}

export default function Hero({ nextRef, divisionRef, zoomRef, zoomRangeRef, recorridoRef, children }) {
  const heroRef = useRef(null)
  const stickyRef = useRef(null)
  const rangeRef = useRef(null) // tramo invisible: su alto es el recorrido del video
  const canvasRef = useRef(null)
  const titleRef = useRef(null)
  const shadeRef = useRef(null)
  const veloRef = useRef(null) // fondo oscuro de la presentación, fijo sobre la cancha
  const hintRef = useRef(null)
  // Primera vez que se llega a la cancha: el scroll se pausa hasta que la
  // presentación termina de aparecer. Las siguientes veces, sin pausa.
  const pausaRef = useRef(false)
  const { frames, firstReady, set } = useFrames()
  const [titleReady, setTitleReady] = useState(false)
  const onTitleReady = useCallback(() => setTitleReady(true), [])
  // Intro del título: hasta que termine no se puede hacer scroll
  const [introDone, setIntroDone] = useState(false)
  const onIntroDone = useCallback(() => setIntroDone(true), [])

  // La posición de scroll de la página es el progreso del video (paradas en useHeroScroll)
  useHeroScroll({ rangeRef, nextRef, divisionRef, zoomRef, zoomRangeRef, recorridoRef, steps: STEPS, zoomSteps: ZOOM_PASOS, locked: !introDone, pauseRef: pausaRef })
  useEffect(() => {
    document.documentElement.classList.toggle('intro-bloqueo', !introDone)
    return () => document.documentElement.classList.remove('intro-bloqueo')
  }, [introDone])

  // Siempre empezar arriba, con el primer fotograma y la animación de entrada
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)
  }, [])

  // Bucle de animación: suaviza el avance y dibuja el fotograma que toca
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const movil = window.matchMedia(VISTA_MOVIL)
    let distance = 1
    // progreso 0–1 = cuánto se recorrió la portada (también con la barra lateral)
    const measureRange = () => { distance = Math.max(1, rangeRef.current.offsetHeight) }
    measureRange()
    let progress = clamp(window.scrollY / distance)
    let drawn = null
    let raf = 0
    let last = performance.now()
    let dirty = true
    let titleProgress = -1, presentationProgress = -1, hintOpacity = -1
    let reveal = 0        // 0–1: aparición de la presentación (por tiempo)
    let llegada = null    // momento en que el video llegó a la cancha
    let vista = false     // la presentación ya apareció completa una vez
    let pausaDesde = null // inicio de la pausa del scroll (solo la primera vez)

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(canvas.clientWidth * dpr)
      canvas.height = Math.round(canvas.clientHeight * dpr)
      dirty = true
    }
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    resize()
    const rangeObserver = new ResizeObserver(measureRange)
    rangeObserver.observe(rangeRef.current)

    const draw = (img) => {
      const cw = canvas.width, ch = canvas.height
      const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight) // object-fit: cover
      const w = img.naturalWidth * s, h = img.naturalHeight * s
      ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h)
    }

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const y = window.scrollY
      const t = clamp(y / distance)
      progress += (t - progress) * (1 - Math.exp(-dt * 14))  // suaviza saltos de la barra lateral
      if (Math.abs(t - progress) < 0.001) progress = t

      const vp = progress
      const idx = Math.round(vp * (FRAME_COUNT - 1))
      const img = nearestFrame(frames.current, idx)
      if (img && (img !== drawn || dirty)) {
        draw(img)
        drawn = img
        dirty = false
      }

      if (vp !== titleProgress) {
        titleProgress = vp
        const ts = titleStyle(vp)
        const el = titleRef.current
        el.style.transform = ts.transform
        el.style.opacity = ts.opacity
        el.style.filter = ts.filter
        el.style.visibility = ts.opacity < 0.01 ? 'hidden' : 'visible'
        shadeRef.current.style.opacity = 1 - smooth(clamp(vp / 0.55))
      }

      // Al llegar a la cancha: se ve sola PRES_ESPERA_MS y luego, sin hacer scroll,
      // se oscurece en su lugar y la presentación aparece subiendo a su posición.
      // Si sigues bajando antes de tiempo, aparece enseguida; si subes, se va.
      // el video ya llegó a la cancha (sin esperar la cola lenta del frenado)
      const enCancha = t >= 0.98 && progress >= 0.95
      const masAbajo = y > distance + 2
      if (enCancha && llegada === null) llegada = now
      if (!enCancha && !masAbajo) llegada = null
      if (masAbajo) reveal = Math.min(1, reveal + (dt * 1000) / 300)
      else if (enCancha && now - llegada >= PRES_ESPERA_MS) reveal = Math.min(1, reveal + (dt * 1000) / PRES_ENTRA_MS)
      else if (!enCancha) reveal = Math.max(0, reveal - (dt * 1000) / PRES_SALE_MS)
      const rp = reveal

      // Pausa de la primera vez: empieza cuando el 2.º scroll ya va camino a la
      // cancha y termina apenas la presentación está completa. A prueba de trabas:
      // nunca dura más de PAUSA_MAX_MS y se suelta si vuelves arriba con la barra.
      if (!vista) {
        if (pausaDesde === null && t >= 0.75 && !masAbajo) pausaDesde = now
        if (reveal >= 1) vista = true
        if (pausaDesde !== null && (vista || t < 0.7 || now - pausaDesde > PAUSA_MAX_MS)) {
          if (!vista && t < 0.7) pausaDesde = null // volvió atrás: la pausa queda para cuando llegue
          else vista = true
        }
      }
      pausaRef.current = !vista && pausaDesde !== null
      const pt = clamp((rp - PRES_FROM) / (1 - PRES_FROM))
      const opacidadPresentacion = smooth(pt)
      const hint = 1 - (movil.matches ? opacidadPresentacion : clamp(vp * 6))
      if (hint !== hintOpacity) {
        hintOpacity = hint
        hintRef.current.style.opacity = hint
      }
      const pres = nextRef.current
      if (pres && rp !== presentationProgress) {
        presentationProgress = rp
        veloRef.current.style.opacity = smooth(clamp(rp / VELO_TO)).toFixed(3)
        pres.style.opacity = opacidadPresentacion.toFixed(3)
        pres.style.setProperty('--pres-subida', `${((1 - easeOut(pt)) * PRES_SUBIDA).toFixed(1)}px`)
        pres.classList.toggle('pres--visible', rp > PRES_FROM)
      }

      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); rangeObserver.disconnect() }
  }, [frames, set, nextRef])

  const ready = firstReady && titleReady
  // la intro arranca un instante después de que aparece el fondo
  const [startIntro, setStartIntro] = useState(false)
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => setStartIntro(true), set === 'movil' ? 0 : 250)
    return () => clearTimeout(t)
  }, [ready, set])
  // Red de seguridad 2: pase lo que pase (video o fuente lentos), a los 8 s de
  // abrir la página el scroll queda libre
  useEffect(() => {
    const t = setTimeout(() => setIntroDone(true), 8000)
    return () => clearTimeout(t)
  }, [])
  // Red de seguridad: el scroll NUNCA queda bloqueado más de lo que dura la intro
  // (2 s) + un margen, aunque la animación no llegue a avisar que terminó.
  useEffect(() => {
    if (!startIntro || introDone) return
    const t = setTimeout(() => setIntroDone(true), INTRO_MAX_MS)
    return () => clearTimeout(t)
  }, [startIntro, introDone])

  return (
    <section
      ref={heroRef}
      className={`hero ${ready ? 'hero--listo' : ''} ${introDone ? 'hero--intro-lista' : ''}`}
      style={{ '--pasos': STEPS }}
      aria-label="Portada"
    >
      <div ref={stickyRef} className="hero__fija">
      {set === 'movil' && (
        <img className="hero__poster" src="frames/movil/001.webp?v=2" alt="" fetchPriority="high" />
      )}
      <canvas ref={canvasRef} className="hero__video" aria-hidden="true" />
      <div ref={shadeRef} className="hero__sombra" aria-hidden="true" />
      <div ref={veloRef} className="hero__velo" aria-hidden="true" />

      <div className="hero__titulo">
        <div ref={titleRef} className="hero__titulo-movil">
          {(set === 'movil' || firstReady) && (
            <Titulo movil={set === 'movil'} onReady={onTitleReady} start={startIntro} onIntroDone={onIntroDone} followPointer={introDone} />
          )}
        </div>
      </div>

      <div ref={hintRef} className="hero__pista t-label" aria-hidden="true">
        <div className="hero__pista-in">
          <span>Scroll</span>
          <i />
        </div>
      </div>
      </div>

      {/* recorrido del efecto: mientras se baja por aquí, avanza el video */}
      <div ref={rangeRef} className="hero__recorrido" aria-hidden="true" />

      {/* lo que sigue (la presentación) sube por encima de la cancha, que queda fija detrás */}
      {children}
    </section>
  )
}
