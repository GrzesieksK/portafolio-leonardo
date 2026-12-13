import { useEffect, useLayoutEffect, useRef } from 'react'
import { PERFIL, DATOS, EDUCACION, HERRAMIENTAS, EXPERIENCIA, ENLACE_GMAIL } from '../data/perfil.js'
import { ICONOS } from '../intro/iconos.js'
import Bandera from './Bandera.jsx'
import './Ficha.css'

/*
  Ficha del jugador: se abre al tocar la carta de la presentación (Presentacion.jsx maneja la fase:
  cerrada → abriendo → abierta → cerrando → cerrada).
  · La carta se convierte en la ficha: el panel y el escenario (oscuros, como la carta) crecen desde
    el rectángulo de la carta (clip-path) y la foto vuela desde su lugar en la carta (FLIP). Al
    cerrar, lo mismo al revés. Si se corta a la mitad, la siguiente animación sale desde donde quedó.
  · Contenido: etiquetas, nombre, cifras (cuentan desde 0), contacto (WhatsApp, correo, Contáctame,
    Ver CV), trayectoria en línea de tiempo (solo años, sin marcar ninguna como actual), herramientas
    por grupo y formación.
  · La foto va en una capa aparte (fuera del recorte del panel, para que no se le corte la cabeza al
    salir de la carta) armada con la misma rejilla que el panel.
  · En escritorio ocupa la pantalla de la presentación; en celular va en una columna y se lee con el
    scroll normal de la página (el botón Volver queda pegado arriba).
*/

const ABRE = { duration: 780, easing: 'cubic-bezier(0.7, 0, 0.16, 1)' }
const CIERRA = { duration: 620, delay: 90, easing: 'cubic-bezier(0.62, 0, 0.2, 1)' }
const afuera = { target: '_blank', rel: 'noopener noreferrer' }

// trayectoria: año de inicio en grande y, si duró más de un año, el de fin debajo
const TRAMOS = EXPERIENCIA.map((x) => {
  const a = x.anios.match(/\d{4}/g).map(Number)
  return { ...x, desde: a[0], hasta: a[a.length - 1] }
})

const GRUPOS = HERRAMIENTAS.reduce((gs, h) => {
  const g = gs.find((x) => x.nombre === h.grupo)
  if (g) g.items.push(h)
  else gs.push({ nombre: h.grupo, items: [h] })
  return gs
}, [])

const CIFRAS = [
  { valor: PERFIL.edad, etiqueta: 'Años' },
  { valor: PERFIL.experiencia, prefijo: '+', etiqueta: 'Años de experiencia' },
  { valor: PERFIL.empresas, prefijo: '+', etiqueta: 'Empresas' },
]

// cifra que cuenta desde 0 cuando se abre la ficha (escribe directo en el DOM, sin re-render)
function Cuenta({ valor, prefijo = '', activa, retraso }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!activa || !el) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    el.textContent = `${prefijo}0`
    let raf = 0, t0 = 0
    const paso = (now) => {
      t0 ||= now
      const t = Math.min(1, Math.max(0, (now - t0 - retraso) / 1100))
      el.textContent = `${prefijo}${Math.round(valor * (1 - (1 - t) ** 3))}`
      if (t < 1) raf = requestAnimationFrame(paso)
    }
    raf = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(raf)
  }, [activa, valor, prefijo, retraso])
  return <span ref={ref}>{prefijo}{valor}</span>
}

function Icono({ h }) {
  return h.icono
    ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONOS[h.icono]} /></svg>
    : <img src={h.img} alt="" draggable="false" />
}

// d: orden de aparición (cada paso ~55 ms después del anterior)
const d = (n) => ({ '--d': n })

export default function Ficha({ fase, cartaRef, onFin, onCerrar }) {
  const panelRef = useRef(null)
  const escRef = useRef(null)
  const fotoRef = useRef(null)
  const volverRef = useRef(null)
  const desde = useRef(null)   // dónde quedó una animación cortada a la mitad

  useLayoutEffect(() => {
    if (fase !== 'abriendo' && fase !== 'cerrando') { desde.current = null; return }
    const carta = cartaRef.current
    const panel = panelRef.current, esc = escRef.current, foto = fotoRef.current
    const abre = fase === 'abriendo'
    let vivo = true
    if (!carta || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const t = setTimeout(() => onFin(fase), abre ? 220 : 160)
      return () => clearTimeout(t)
    }

    const caja = (el) => el.getBoundingClientRect()
    const fondoCarta = carta.querySelector('.carta__fondo')
    const cF = caja(fondoCarta)
    const radio = parseFloat(getComputedStyle(fondoCarta).borderTopLeftRadius) || 22
    // recorte del tamaño de la carta, medido dentro de cada capa
    const recorte = (el) => {
      const b = caja(el)
      const v = [cF.top - b.top, b.right - cF.right, b.bottom - cF.bottom, cF.left - b.left].map((n) => Math.max(0, n).toFixed(1))
      return `inset(${v[0]}px ${v[1]}px ${v[2]}px ${v[3]}px round ${radio.toFixed(1)}px)`
    }
    // FLIP: del lugar final al de la carta (origen arriba a la izquierda)
    const vuelo = (el, sel) => {
      const b = caja(el), c = caja(carta.querySelector(sel))
      return `translate(${(c.left - b.left).toFixed(1)}px, ${(c.top - b.top).toFixed(1)}px) scale(${(c.width / b.width).toFixed(4)})`
    }
    const enCarta = { panel: recorte(panel), esc: recorte(esc), foto: vuelo(foto, '.carta__foto') }
    const abierta = {
      panel: 'inset(0px 0px 0px 0px round 28px)', esc: 'inset(0px 0px 0px 0px round 20px)',
      foto: 'translate(0px, 0px) scale(1)',
    }
    const de = desde.current ?? (abre ? enCarta : abierta)
    const a = abre ? abierta : enCarta
    desde.current = null
    const opts = { ...(abre ? ABRE : CIERRA), fill: 'both' }
    const anims = [
      panel.animate([{ clipPath: de.panel }, { clipPath: a.panel }], opts),
      esc.animate([{ clipPath: de.esc }, { clipPath: a.esc }], opts),
      foto.animate([{ transform: de.foto }, { transform: a.foto }], opts),
    ]
    Promise.all(anims.map((x) => x.finished)).then(() => {
      if (!vivo) return
      // cerrada con el teclado: el foco vuelve a la carta
      if (!abre && panel.parentElement.contains(document.activeElement)) carta.focus({ preventScroll: true })
      onFin(fase)
    }, () => {})
    return () => {
      vivo = false
      if (anims.some((x) => x.playState === 'running')) {
        desde.current = {
          panel: getComputedStyle(panel).clipPath, esc: getComputedStyle(esc).clipPath,
          foto: getComputedStyle(foto).transform,
        }
      }
      anims.forEach((x) => x.cancel())
    }
  }, [fase, cartaRef, onFin])

  // abierta: el foco pasa al botón Volver (sin mover la página)
  useEffect(() => {
    if (fase === 'abierta') volverRef.current?.focus({ preventScroll: true })
  }, [fase])

  // la foto se corre apenas con el mouse sobre el escenario
  const mover = (e) => {
    if (e.pointerType === 'touch') return
    const b = e.currentTarget.getBoundingClientRect()
    const f = fotoRef.current
    f.style.setProperty('--px', (((e.clientX - b.left) / b.width) * 2 - 1).toFixed(3))
    f.style.setProperty('--py', (((e.clientY - b.top) / b.height) * 2 - 1).toFixed(3))
  }
  const quieto = () => { fotoRef.current.style.setProperty('--px', 0); fotoRef.current.style.setProperty('--py', 0) }

  const contar = fase === 'abriendo' || fase === 'abierta'
  const [nombre, apellido] = DATOS.nombre
  const edu = EDUCACION[0]
  const enlaces = DATOS.enlaces.general

  return (
    <div id="ficha" className={`ficha ficha--${fase}`} inert={fase === 'cerrada'}
      role="region" aria-label={`Ficha de ${nombre} ${apellido}`}>
      <div className="ficha__barra">
        <button ref={volverRef} type="button" className="ficha__volver t-label" onClick={onCerrar} data-f style={d(0)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5 M11 6l-6 6 6 6" /></svg>
          Volver
        </button>
      </div>

      <div ref={panelRef} className="ficha__panel ficha__rejilla">
        {/* escenario: la carta agrandada (tocarlo también vuelve a la presentación) */}
        <div ref={escRef} className="ficha__esc" onClick={onCerrar} onPointerMove={mover} onPointerLeave={quieto}>
          <span className="ficha__puntos" />
          <span className="ficha__monograma" data-f style={d(1)} aria-hidden="true">LY</span>
        </div>

        <div className="ficha__info">
          <p className="ficha__indice t-label" data-f style={d(1)}>Ficha · Portafolio 2026</p>
          <div className="ficha__tags" data-f style={d(1.5)}>
            <span className="ficha__tag ficha__tag--acento t-label">{PERFIL.etiquetas[0]}</span>
            <span className="ficha__tag t-label">{PERFIL.etiquetas[1]}</span>
            <span className="ficha__tag ficha__tag--lugar t-label"><Bandera /> {PERFIL.ubicacion}</span>
          </div>
          <h2 className="ficha__nombre t-display">
            <span className="ficha__linea"><span data-f style={d(2)}>{nombre}</span></span>
            <span className="ficha__linea"><span data-f style={d(2.8)}>{apellido}</span></span>
          </h2>

          <ul className="ficha__cifras">
            {CIFRAS.map((c, i) => (
              <li key={c.etiqueta} className="ficha__cifra" data-f style={d(3.6 + i * 0.6)}>
                <span className="ficha__numero t-display"><Cuenta valor={c.valor} prefijo={c.prefijo} activa={contar} retraso={420 + i * 70} /></span>
                <span className="t-label">{c.etiqueta}</span>
              </li>
            ))}
          </ul>

          <div className="ficha__contacto">
            <a className="ficha__dato ficha__dato--enlace" href={enlaces.whatsapp} {...afuera} data-f style={d(6)}
              title="Escribirme por WhatsApp">
              <span className="ficha__icono" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M21 16.4v3a2 2 0 0 1-2.2 2 19.4 19.4 0 0 1-8.4-3 19 19 0 0 1-5.8-5.8 19.4 19.4 0 0 1-3-8.5A2 2 0 0 1 3.6 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.7a2 2 0 0 1-.5 2.1L7.6 9.8a15.6 15.6 0 0 0 5.8 5.8l1.3-1.3a2 2 0 0 1 2.1-.4c.8.3 1.8.6 2.7.7a2 2 0 0 1 1.5 1.8z" /></svg>
              </span>
              <span className="ficha__texto">
                <span className="t-label">Celular · WhatsApp</span>
                <span className="ficha__valor">{DATOS.telefono.join(' ')}</span>
              </span>
              <span className="ficha__flecha" aria-hidden="true">→</span>
            </a>
            <div className="ficha__dato" data-f style={d(6.5)}>
              <span className="ficha__icono" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M3 6.5h18v11H3z M3.5 7l8.5 6.5L20.5 7" /></svg>
              </span>
              <span className="ficha__texto">
                <span className="t-label">Correo</span>
                <span className="ficha__valor ficha__valor--correo">{DATOS.correo}</span>
              </span>
            </div>
            <div className="ficha__botones" data-f style={d(7)}>
              <a className="ficha__boton ficha__boton--contacto t-label" {...ENLACE_GMAIL} title="Escribirme por Gmail">
                Contáctame <span aria-hidden="true">→</span>
              </a>
              <a className="ficha__boton ficha__boton--cv t-label" href={DATOS.cv} {...afuera} title="Abrir mi CV (PDF)">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2.8h8.2L19 7.6v13.6H6z M14 3v5h5 M9 12.5h7 M9 16h7" /></svg>
                Ver CV
              </a>
            </div>
          </div>
        </div>

        <div className="ficha__lado">
          <section className="ficha__bloque">
            <h3 className="ficha__titulo t-display" data-f style={d(3)}>Trayectoria</h3>
            {/* línea de tiempo: años | punto sobre la línea | cargo y empresa */}
            <ol className="linea">
              {TRAMOS.map((t, i) => (
                <li key={t.empresa} className="linea__item" style={{ '--i': i }}>
                  <span className="linea__anio" data-f style={d(4 + i * 0.9)}>
                    <b>{t.desde}</b>
                    {t.hasta !== t.desde && <small className="t-label">— {t.hasta}</small>}
                  </span>
                  <span className="linea__nodo" aria-hidden="true" />
                  <span className="linea__texto" data-f style={d(4.3 + i * 0.9)}>
                    <b>{t.empresa}</b>
                    <span>{t.cargo}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="ficha__bloque">
            <h3 className="ficha__titulo t-display" data-f style={d(6)}>Herramientas</h3>
            <div className="herrf">
              {GRUPOS.map((g, gi) => (
                <div key={g.nombre} className="herrf__grupo">
                  <p className="herrf__grupo-nombre t-label" data-f style={d(6.4 + gi)}>{g.nombre}</p>
                  <ul>
                    {g.items.map((h, i) => (
                      <li key={h.nombre} className="herrf__item" data-f data-nombre={h.nombre} title={h.nombre}
                        style={d(6.6 + gi + i * 0.3)}>
                        <span className="herrf__tile"><Icono h={h} /></span>
                        <span className="herrf__oculto">{h.nombre}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <section className="ficha__bloque">
            <h3 className="ficha__titulo t-display" data-f style={d(8)}>Formación</h3>
            <div className="ficha__edu" data-f style={d(8.6)}>
              <span className="ficha__birrete" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M2 9.2L12 4.5l10 4.7-10 4.7z M6.2 11.4v4.4c3.4 2.6 8.2 2.6 11.6 0v-4.4 M20.6 9.9v5.4" /></svg>
              </span>
              <span className="ficha__edu-texto">
                <b>{edu.titulo}</b>
                <span>{edu.lugar}</span>
                <span className="t-label">{edu.detalle}</span>
              </span>
            </div>
          </section>
        </div>
      </div>

      {/* la foto, fuera del recorte del panel, en la misma rejilla (columna del escenario) */}
      <div className="ficha__capa ficha__rejilla" aria-hidden="true">
        <div className="ficha__marco">
          <div ref={fotoRef} className="ficha__foto">
            <picture>
              <source media="(max-width: 520px)" srcSet="optimizado/leonardo.webp" />
              <img src={PERFIL.foto} alt="" draggable="false" decoding="async" />
            </picture>
          </div>
        </div>
      </div>
    </div>
  )
}
