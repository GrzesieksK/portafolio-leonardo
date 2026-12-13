import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import '../intro/introRig.js' // define globalThis.IntroRig (misma animación que el proyecto HyperFrames)
import './Titulo.css'

const Rig = globalThis.IntroRig

/*
  Título "PORT [cara] FOLI [balón]" + cargo y año.
  - Escritorio: el cargo y el año van dentro del SVG, como en la referencia.
  - Celular (pantalla vertical): en una línea aparte encima del título.
  La intro (dominadas, patada y aparición del título) la arma IntroRig.buildTimeline.
*/
const ASSETS = 'titulo/'
const MOBILE = '(max-aspect-ratio: 4/5)'
const MIN_LABEL_PX = 8 // si en escritorio el cargo quedara más chico, se usa la línea aparte
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function Titulo({ movil, onReady, start = false, onIntroDone, followPointer }) {
  const [g, setG] = useState(null)
  const [fila, setFila] = useState(() => window.matchMedia(MOBILE).matches)
  const ref = useRef(null)
  const svgRef = useRef(null)
  const labelRefs = useRef([])
  const tlRef = useRef(null)
  const intro = useRef({ started: false, done: false, startedAt: 0 })
  const doneRef = useRef(onIntroDone)
  useEffect(() => { doneRef.current = onIntroDone }, [onIntroDone])
  const id = 'tit' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const pelota = movil ? 'optimizado/pelota.webp' : `${ASSETS}pelota-3d.webp`

  // 1) fuente e imágenes (cara, iris y pelota) listas → medir
  useEffect(() => {
    let alive = true
    const cargar = (file) => {
      const img = new Image()
      img.src = file === 'pelota-3d.webp' ? pelota : ASSETS + file
      return img.decode().catch(() => {})
    }
    Promise.all([
      document.fonts.load('expanded 900 100px Anybody'),
      document.fonts.load('expanded 600 100px Anybody'),
      ...Rig.ASSETS.map(cargar),
    ])
      .catch(() => {})
      .then(() => {
        if (!alive) return
        setG(Rig.measure())
        onReady?.()
      })
    return () => { alive = false }
  }, [onReady, pelota])

  // 2) escritorio o celular
  useEffect(() => {
    const el = ref.current
    if (!g || !el) return
    const mq = window.matchMedia(MOBILE)
    const update = () => {
      const labelPx = (g.label.size * el.clientWidth) / g.total
      setFila(mq.matches || labelPx < MIN_LABEL_PX)
    }
    const ro = new ResizeObserver(update)
    ro.observe(el)
    mq.addEventListener('change', update)
    update()
    return () => { ro.disconnect(); mq.removeEventListener('change', update) }
  }, [g])

  // Conservar los nodos que anima GSAP cuando la portada vuelve a renderizar.
  const markup = useMemo(() => {
    if (!g) return null
    const { html, viewBox } = Rig.svgMarkup(g, { assets: ASSETS, fila, id, pelota })
    return { viewBox, content: { __html: html } }
  }, [g, fila, id, pelota])

  // 3) armar la línea de tiempo (queda en su estado inicial: todo oculto)
  useLayoutEffect(() => {
    if (!g || !svgRef.current) return
    const finish = () => {
      if (intro.current.done) return
      intro.current.done = true
      doneRef.current?.()
    }
    const tl = Rig.buildTimeline(gsap, svgRef.current, g, {
      htmlLabels: fila ? labelRefs.current.filter(Boolean) : [],
      onComplete: finish,
    })
    tlRef.current = tl
    if (import.meta.env.DEV) window.__introTl = tl // solo para revisar en desarrollo
    const s = intro.current
    if (s.done) tl.progress(1) // cambió el diseño después de la intro
    else if (s.started) {
      // cambió el diseño a mitad de la intro: seguir desde donde iba. Si ya debía
      // haber terminado, saltar al final Y avisar (saltar no dispara onComplete).
      const t = (performance.now() - s.startedAt) / 1000
      if (t >= tl.duration()) { tl.progress(1); finish() } else tl.play(t)
    }
    return () => tl.kill()
  }, [g, fila, markup]) // eslint-disable-line react-hooks/exhaustive-deps

  // 4) arrancar cuando la portada está lista
  useEffect(() => {
    const tl = tlRef.current
    const s = intro.current
    if (!start || !tl || s.started) return
    s.started = true
    s.startedAt = performance.now()
    if (reducedMotion()) { tl.progress(1); s.done = true; doneRef.current?.(); return }
    tl.play(0)
  }, [start, markup])

  // La pelota dirige la mirada durante la intro. Al liberar el scroll, la toma el mouse.
  useEffect(() => {
    if (!followPointer || !markup || reducedMotion()) return
    const face = svgRef.current.querySelector('.intro-cara > g')
    const irises = Array.from(face.querySelectorAll('.intro-iris'))
    const [left, right] = irises.map((iris) => iris.firstElementChild.getBBox())
    const centerX = (left.x + left.width / 2 + right.x + right.width / 2) / 2
    const centerY = (left.y + left.height / 2 + right.y + right.height / 2) / 2
    const tween = { duration: 0.18, ease: 'power2.out' }
    const moveX = gsap.quickTo(irises, 'x', tween)
    const moveY = gsap.quickTo(irises, 'y', tween)

    const look = (event) => {
      if (event.pointerType !== 'mouse' || !intro.current.done || getComputedStyle(face).visibility !== 'visible') return
      const matrix = face.getScreenCTM()
      if (!matrix) return
      // Pantalla → coordenadas de la cara, incluso al escalar el título con el scroll.
      const cursor = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
      const dx = cursor.x - centerX
      const dy = cursor.y - centerY
      const distance = Math.max(240, Math.hypot(dx, dy))
      moveX((dx / distance) * 20)
      moveY((dy / distance) * (dy < 0 ? 9 : 7))
    }
    const reset = () => {
      if (!intro.current.done) return
      moveX(0)
      moveY(0)
    }

    window.addEventListener('pointermove', look, { passive: true })
    document.documentElement.addEventListener('pointerleave', reset)
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('pointermove', look)
      document.documentElement.removeEventListener('pointerleave', reset)
      window.removeEventListener('blur', reset)
      moveX.tween.kill()
      moveY.tween.kill()
    }
  }, [followPointer, markup])

  if (!g) return <h1 className="titulo titulo--cargando">Portfolio — Leonardo Yactayo</h1>

  return (
    <h1
      ref={ref}
      className={`titulo ${fila ? 'titulo--fila' : ''}`}
      style={{ '--anio-margen': `${((g.cap * 0.125) / g.total) * 100}%` }}
    >
      <span className="sr-only">Portfolio 2026 — Leonardo Yactayo, content creator y digital marketer</span>
      {fila && (
        <span className="titulo__fila" aria-hidden="true">
          <span ref={(el) => (labelRefs.current[0] = el)} className="titulo__label">{Rig.LABEL}</span>
          <span ref={(el) => (labelRefs.current[1] = el)} className="titulo__label titulo__label--year">{Rig.YEAR}</span>
        </span>
      )}
      <svg
        ref={svgRef}
        viewBox={markup.viewBox}
        width="100%"
        aria-hidden="true"
        overflow="visible"
        dangerouslySetInnerHTML={markup.content}
      />
    </h1>
  )
}
