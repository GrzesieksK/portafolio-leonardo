import { useCallback, useEffect, useRef, useState } from 'react'
import { PERFIL, EDUCACION, HERRAMIENTAS, EXPERIENCIA } from '../data/perfil.js'
import { ICONOS } from '../intro/iconos.js'
import Carta from './Carta.jsx'
import Ficha from './Ficha.jsx'
import './Presentacion.css'

/*
  Parte 2 — Presentación, sobre la cancha (último fotograma del video, fijo detrás).
  Columnas: [mi carta de jugador] [hola + bio + educación] [herramientas + experiencia]
  En celular se apilan en ese mismo orden.
  La carta (Carta.jsx) abre la ficha (Ficha.jsx) en el mismo lugar. Fases:
  cerrada → abriendo → abierta → cerrando → cerrada. Se vuelve con el botón Volver, tocando el
  escenario de la foto, tocando fuera de la ficha o con Esc. La página sigue con su scroll normal.
*/
function Herramienta({ h, i }) {
  return (
    <li className="herr" style={{ '--i': i }} data-revelar>
      <span className="herr__tile" aria-hidden="true">
        {h.icono ? (
          <svg viewBox="0 0 24 24" className="herr__icono"><path d={ICONOS[h.icono]} /></svg>
        ) : (
          <img src={h.img} alt="" className="herr__icono herr__icono--img" draggable="false" loading="lazy" decoding="async" />
        )}
      </span>
      <span className="herr__nombre">{h.nombre}</span>
    </li>
  )
}

// Texto con **palabras clave** → se resaltan con el color de acento
function Resaltado({ texto }) {
  return texto.split(/\*\*(.+?)\*\*/g).map((parte, i) =>
    i % 2 ? <strong key={i} className="pres__resalte">{parte}</strong> : parte)
}

// La sección está colocada sobre la cancha final. Su contenido queda fijo en
// pantalla durante el último tramo del video (pres__fija, sticky) y aparece con
// un fundido junto con la cancha; la opacidad la maneja la portada (Hero.jsx).
export default function Presentacion({ sectionRef }) {
  const [fase, setFase] = useState('cerrada')
  const cartaRef = useRef(null)
  const abierta = fase === 'abriendo' || fase === 'abierta'

  const abrir = () => setFase((f) => (f === 'cerrada' || f === 'cerrando' ? 'abriendo' : f))
  const cerrar = useCallback(() => setFase((f) => (f === 'abriendo' || f === 'abierta' ? 'cerrando' : f)), [])
  // fin de una animación de la ficha (solo si la fase no cambió mientras tanto)
  const alTerminar = useCallback((de) => setFase((f) => (f !== de ? f : de === 'abriendo' ? 'abierta' : 'cerrada')), [])

  // abierta: Esc o un clic fuera de la ficha vuelven a la presentación
  useEffect(() => {
    if (!abierta) return
    const onKey = (e) => { if (e.key === 'Escape') cerrar() }
    const onClick = (e) => { if (!e.target.closest?.('.ficha__panel, .ficha__barra, .carta')) cerrar() }
    window.addEventListener('keydown', onKey)
    document.addEventListener('click', onClick)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('click', onClick)
    }
  }, [abierta, cerrar])

  return (
    <section ref={sectionRef} className="pres" aria-labelledby="pres-hola">      <div className="pres__fija">
      <div className={`pres__escena pres__escena--${fase}`}>
      <div className="pres__grid" inert={abierta}>
        {/* la carta tiene su propia entrada (Carta.css), no la del texto */}
        <div className="pres__persona">
          <Carta ref={cartaRef} abierta={abierta} onAbrir={abrir} />
        </div>

        <div className="pres__col pres__col--texto">
          <p className="pres__indice t-label" data-revelar style={{ '--i': 0 }}>01 — Sobre mí</p>
          <h2 id="pres-hola" className="pres__hola" data-revelar style={{ '--i': 1 }}>Hola</h2>
          <p className="pres__saludo" data-revelar style={{ '--i': 2 }}>
            {PERFIL.saludo} <span className="pres__lugar">{PERFIL.ubicacion}</span>
          </p>
          {PERFIL.bio.map((p, i) => (
            <p key={i} className="pres__bio" data-revelar style={{ '--i': 3 + i }}><Resaltado texto={p} /></p>
          ))}

          <div className="pres__bloque" data-revelar style={{ '--i': 6 }}>
            <h3 className="pres__titulo">Educación</h3>
            {EDUCACION.map((e) => (
              <div key={e.titulo} className="edu">
                <p className="edu__titulo">{e.titulo}</p>
                <p className="edu__lugar">{e.lugar}</p>
                <p className="edu__detalle t-label">{e.detalle}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="pres__col pres__col--lado">
          <div className="pres__bloque" data-revelar style={{ '--i': 3 }}>
            <h3 className="pres__titulo">Herramientas</h3>
          </div>
          <ul className="herrs">
            {HERRAMIENTAS.map((h, i) => <Herramienta key={h.nombre} h={h} i={4 + i * 0.5} />)}
          </ul>

          <div className="pres__bloque" data-revelar style={{ '--i': 8 }}>
            <h3 className="pres__titulo">Experiencia</h3>
          </div>
          <ol className="exp">
            {EXPERIENCIA.map((x, i) => (
              <li key={x.empresa} className="exp__item" data-revelar style={{ '--i': 9 + i * 0.6 }}>
                <p className="exp__anios">{x.anios}</p>
                <p className="exp__cargo">{x.cargo}</p>
                <p className="exp__empresa">{x.empresa}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <Ficha fase={fase} cartaRef={cartaRef} onFin={alTerminar} onCerrar={cerrar} />
      </div>
      </div>
    </section>
  )
}
