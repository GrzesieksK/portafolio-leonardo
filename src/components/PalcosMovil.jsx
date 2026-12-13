import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { SALA } from '../data/clientes.js'
import Palcos from './Palcos.jsx'
import PalcosGente from './PalcosGente.jsx'
import './PalcosMovil.css'

// El fotograma vertical es el recorte central de 608 px del mismo estadio.
// A los lados se descubre el resto del original, con las mismas coordenadas del SVG.
export default function PalcosMovil({ ref, set, onEntrar, dentro }) {
  const foto = useRef(null)
  const plano = useRef(null)
  const [lista, setLista] = useState(false)
  const [fallo, setFallo] = useState(false)
  const [bordes, setBordes] = useState({ inicio: false, fin: false })

  // El aviso se monta junto con los palcos. Dejar que se pinte antes de aceptar
  // el siguiente gesto, incluso cuando la imagen ya estaba en caché.
  useEffect(() => {
    if (!lista && !fallo) return
    const el = ref.current
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => { el.dataset.palcosListos = 'true' })
    })
    return () => cancelAnimationFrame(frame)
  }, [lista, fallo, ref])

  useLayoutEffect(() => {
    const el = ref.current
    const medir = () => {
      const inicio = el.scrollLeft <= 1
      const fin = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
      setBordes((b) => b.inicio === inicio && b.fin === fin ? b : { inicio, fin })
    }
    const encuadrar = () => {
      const escala = Math.max(el.clientWidth / (set === 'movil' ? 608 : 1920), el.clientHeight / 1080)
      plano.current.style.width = `${1920 * escala}px`
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2
      medir()
    }
    encuadrar()
    const ro = new ResizeObserver(encuadrar)
    ro.observe(el)
    el.addEventListener('scroll', medir, { passive: true })
    return () => {
      ro.disconnect()
      el.removeEventListener('scroll', medir)
    }
  }, [ref, set])

  const mover = (dir) => {
    const el = ref.current
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: reducir ? 'instant' : 'smooth' })
  }

  return (
    <>
      <div className="tribuna" ref={ref} data-palcos-horizontal>
        <div ref={plano} className="tribuna__plano zoom__fondo--final">
          {!fallo && <img ref={foto} className="tribuna__foto" src={SALA.estadio} alt="" draggable={false}
            onLoad={() => setLista(true)} onError={() => setFallo(true)} />}
          {fallo && <p className="palcos__aviso palcos__aviso--ver t-display">No se pudieron cargar los palcos</p>}
          {lista && (
            <>
              <Palcos set="lg" movil onEntrar={onEntrar} dentro={dentro} />
              <PalcosGente set="lg" foto={foto} />
            </>
          )}
        </div>
      </div>
      {!bordes.inicio && <button type="button" className="tribuna__lado" aria-label="Palcos a la izquierda" onClick={() => mover(-1)}>‹</button>}
      {!bordes.fin && <button type="button" className="tribuna__lado tribuna__lado--der" aria-label="Palcos a la derecha" onClick={() => mover(1)}>›</button>}
    </>
  )
}
