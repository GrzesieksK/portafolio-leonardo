import { useEffect, useRef } from 'react'
import { PERFIL, DATOS } from '../data/perfil.js'
import Bandera from './Bandera.jsx'
import './Carta.css'

/*
  La carta de jugador de la presentación (columna izquierda): fondo oscuro, mi foto sin fondo saliendo
  por arriba de la carta y el nombre abajo.
  · Entrada propia (distinta del texto, que solo sube): la carta llega de frente desde el fondo,
    inclinada en 3D, y se endereza; un destello dorado la cruza, la foto sube y sale por arriba y por
    último el nombre (Carta.css, con .pres--visible).
  · Mouse: la carta gira en 3D siguiendo al puntero (capas a distintas alturas, brillo que sigue la
    luz y sombra que se corre); al salir vuelve sola, con un muelle suave.
  · Táctil: MANTENER el dedo sobre la carta (MANTENER_MS) la levanta y se gira arrastrando; si el dedo
    se mueve antes, es un scroll normal de la página (no se bloquea nada).
  · Clic / un toque: abre la ficha (Presentacion.jsx → Ficha.jsx).
  El giro lo escriben --mx/--my (-1…1) y --alza (0…1); el CSS arma la transformación.
*/

const SUAVE = 0.12        // muelle: fracción del camino por cuadro (a 60 cps)
const MANTENER_MS = 260   // táctil: tiempo con el dedo quieto para empezar a girar
const TOLERANCIA = 10     // táctil: px que se puede mover el dedo antes de que cuente como scroll

export default function Carta({ ref, abierta, onAbrir }) {
  const ctl = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const cur = { mx: 0, my: 0, alza: 0 }
    const meta = { ...cur }
    let raf = 0, antes = 0

    const pinta = () => {
      el.style.setProperty('--mx', cur.mx.toFixed(4))
      el.style.setProperty('--my', cur.my.toFixed(4))
      el.style.setProperty('--alza', cur.alza.toFixed(4))
    }
    const paso = (now) => {
      const dt = antes ? Math.min(64, now - antes) : 16.7
      antes = now
      const k = 1 - Math.pow(1 - SUAVE, dt / 16.7)
      let sigue = false
      for (const p in cur) {
        cur[p] += (meta[p] - cur[p]) * k
        if (Math.abs(meta[p] - cur[p]) > 0.0015) sigue = true
        else cur[p] = meta[p]
      }
      pinta()
      if (sigue) raf = requestAnimationFrame(paso)
      else { raf = 0; antes = 0 }
    }
    const mover = () => { if (!raf) raf = requestAnimationFrame(paso) }
    const apuntar = (x, y) => {
      const r = el.getBoundingClientRect()
      meta.mx = Math.max(-1, Math.min(1, ((x - r.left) / r.width) * 2 - 1))
      meta.my = Math.max(-1, Math.min(1, ((y - r.top) / r.height) * 2 - 1))
      meta.alza = 1
      mover()
    }
    const soltar = () => { meta.mx = 0; meta.my = 0; meta.alza = 0; mover() }
    // plana al instante (antes de medirla para la ficha)
    const aplanar = () => {
      cancelAnimationFrame(raf); raf = 0; antes = 0
      meta.mx = meta.my = meta.alza = 0
      cur.mx = cur.my = cur.alza = 0
      pinta()
    }
    ctl.current = { aplanar }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return

    // ---- mouse / lápiz
    const onMove = (e) => { if (e.pointerType !== 'touch') apuntar(e.clientX, e.clientY) }
    const onLeave = (e) => { if (e.pointerType !== 'touch') soltar() }

    // ---- táctil: mantener para girar
    let timer = 0, girando = false, x0 = 0, y0 = 0
    const esperaFin = () => { clearTimeout(timer); timer = 0 }
    const onTouchStart = (e) => {
      esperaFin()
      if (e.touches.length !== 1) return
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY
      timer = setTimeout(() => {
        timer = 0
        girando = true
        el.dataset.sostenida = ''
        apuntar(x0, y0)
      }, MANTENER_MS)
    }
    const onTouchMove = (e) => {
      const t = e.touches[0]
      if (girando) {
        // la carta es del dedo: ni scroll de la página ni paradas de la portada
        if (e.cancelable) e.preventDefault()
        e.stopPropagation()
        apuntar(t.clientX, t.clientY)
        return
      }
      if (timer && Math.hypot(t.clientX - x0, t.clientY - y0) > TOLERANCIA) esperaFin()   // es un scroll
    }
    const onTouchEnd = (e) => {
      esperaFin()
      if (!girando) return
      girando = false
      if (e.cancelable) e.preventDefault()    // soltarla no abre la ficha
      delete el.dataset.sostenida
      soltar()
    }
    // mantener el dedo no debe abrir el menú de la imagen
    const onMenu = (e) => { if (girando || timer) e.preventDefault() }

    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd, { passive: false })
    el.addEventListener('touchcancel', onTouchEnd)
    el.addEventListener('contextmenu', onMenu)
    return () => {
      cancelAnimationFrame(raf)
      esperaFin()
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchEnd)
      el.removeEventListener('contextmenu', onMenu)
    }
  }, [ref])

  const abrir = () => { ctl.current?.aplanar(); onAbrir() }
  const [nombre, apellido] = DATOS.nombre

  return (
    <div className="carta-zona">
      <button ref={ref} type="button" className="carta" onClick={abrir}
        aria-expanded={abierta} aria-controls="ficha" aria-label={`Ver la ficha de ${nombre} ${apellido}`}>
        <span className="carta__sombra" aria-hidden="true" />
        <span className="carta__flota" aria-hidden="true">
          {/* giro: la llegada en 3D de la entrada · cuerpo: el giro con el mouse o el dedo */}
          <span className="carta__giro">
            <span className="carta__cuerpo">
              <span className="carta__fondo">
                <span className="carta__puntos" />
                <span className="carta__monograma">LY</span>
                <span className="carta__barrido" />
                <span className="carta__destello" />
              </span>
              <span className="carta__brillo" />
              <picture className="carta__retrato">
                <source media="(max-width: 520px)" srcSet="optimizado/leonardo.webp" />
                <img className="carta__foto" src={PERFIL.foto} alt="" draggable="false" decoding="async" />
              </picture>
              <span className="carta__pie">
                <span className="carta__tag"><Bandera /> {PERFIL.etiquetas[0]}</span>
                <span className="carta__nombre">{nombre}</span>
                <span className="carta__apellido">{apellido}</span>
              </span>
            </span>
          </span>
        </span>
      </button>
    </div>
  )
}
