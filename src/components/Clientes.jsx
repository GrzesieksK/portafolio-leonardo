import { useEffect, useState } from 'react'
import './Clientes.css'

/*
  Parte 3 — División "Clientes" + fondo de césped negro para lo que sigue.
  Inspirada en la división de la referencia (banda negra entre tiras rasgadas, aquí de césped, con
  un texto que se desplaza y algo que se sale por delante), con estilo propio:
  "CLIENTES" girando sin fin y la pelota ilustrada del título rebotando por encima.
*/

// Borde rasgado irregular pero siempre igual (semilla fija): polígono en %
function rasgado(semilla, { arriba = true, abajo = true } = {}) {
  let s = semilla
  const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296)
  // ondulación suave (como un rasgón) + dientes finos e irregulares del papel
  const borde = (base, amp) => {
    const pts = []
    const N = 140
    let y = base
    for (let i = 0; i <= N; i++) {
      y = Math.min(base + amp, Math.max(base - amp, y + (rnd() - 0.5) * amp * 0.9))
      const diente = (rnd() - 0.5) * amp * (rnd() < 0.18 ? 1.6 : 0.7)
      pts.push([(i / N) * 100, y + diente])
    }
    return pts
  }
  const top = arriba ? borde(16, 11) : [[0, 0], [100, 0]]
  const bot = abajo ? borde(84, 11).reverse() : [[100, 100], [0, 100]]
  return `polygon(${[...top, ...bot].map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(', ')})`
}

const ESTRELLA = 'M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0Z'

function Cinta() {
  // dos copias idénticas: al llegar a la mitad, el desplazamiento vuelve a empezar sin corte
  const bloque = (copia) => (
    <div className="dc__bloque" aria-hidden={copia ? 'true' : undefined} key={copia}>
      {[0, 1, 2].map((i) => (
        <span className="dc__item" key={i}>
          <span className="dc__palabra">Clientes</span>
          <svg className="dc__estrella" viewBox="0 0 24 24" aria-hidden="true"><path d={ESTRELLA} /></svg>
        </span>
      ))}
    </div>
  )
  return <div className="dc__cinta">{bloque(0)}{bloque(1)}</div>
}

export default function Clientes({ divisionRef }) {
  const [cerca, setCerca] = useState(() => !window.matchMedia('(max-aspect-ratio: 4/5), (max-width: 860px)').matches)

  useEffect(() => {
    if (cerca) return
    const io = new IntersectionObserver(([entrada]) => {
      if (entrada.isIntersecting) setCerca(true)
    }, { rootMargin: '480px 0px' })
    io.observe(divisionRef.current)
    return () => io.disconnect()
  }, [cerca, divisionRef])

  return (
    <div className={`zona-clientes${cerca ? '' : ' zona-clientes--espera'}`}>
      <section ref={divisionRef} className="dc" aria-label="Clientes">
        <div className="dc__tira dc__tira--arriba" aria-hidden="true">
          <div className="dc__papel" style={{ clipPath: rasgado(7) }} />
        </div>

        <div className="dc__banda">
          <h2 className="sr-only">Clientes</h2>
          <Cinta />
        </div>

        <div className="dc__tira dc__tira--abajo" aria-hidden="true">
          <div className="dc__papel" style={{ clipPath: rasgado(23) }} />
        </div>

        {/* La pelota del título rebota por encima de la división: va, se va y vuelve */}
        <div className="dc__pelota" aria-hidden="true">
          <div className="dc__pelota-x">
            <span className="dc__sombra" />
            <div className="dc__pelota-y">
              {cerca && (
                <picture>
                  <source media="(max-width: 767px)" srcSet="optimizado/pelota.webp" />
                  <img className="dc__pelota-img" src="titulo/pelota-3d.webp" alt="" draggable="false" decoding="async" />
                </picture>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
