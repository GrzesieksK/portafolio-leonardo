import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { destino, paginar } from './sala.js'
import PantallaContacto from './PantallaContacto.jsx'
import { prepararVideo, resumen } from './palcoMedios.js'
import './PalcoTele.css'

/*
  Adentro del palco (PalcoInterior.jsx): la tele muestra las piezas de la marca (videos y posts del
  portafolio) sobre un fondo de cancha con los colores de la marca, y al costado cuelga su banderola.
  Arriba: la marca a la izquierda y mis funciones a la derecha (en el celular, una debajo de la otra).

  · La pantalla se arma siempre al tamaño AMPLIADO y, en la pared, se ve achicada (scale): al hacerle
    clic vuelve a su tamaño con un solo transform (nítida, y los videos siguen sin cortarse). La sala
    se acerca al mismo ritmo (zoomEscena en sala.js) y queda difuminada detrás.
  · Si las piezas no entran bien, van en diapositivas: en la pared pasan solas; ampliada, con flechas,
    puntos, teclado (← →) o deslizando. Esc / Cerrar / clic afuera vuelven a la pared. Las piezas de
    una serie (un carrusel, una etapa de la campaña) van juntas, con su nombre abajo a la izquierda.
  · Solo se reproducen los videos de la diapositiva que se ve (en la pared, sin sonido; ampliada, con
    los controles del navegador para darle sonido: arranca al 30% y suena uno solo a la vez).
  · Ampliada, tocar un post (solo las piezas estáticas) lo muestra solo, en grande; los muy largos
    se recorren hacia abajo. Volver: su botón, Esc o tocar afuera.
  · Palco libre (cliente.libre): la pantalla muestra mis datos de contacto, igual que la pantalla
    gigante del final (PantallaContacto.jsx).
*/

const PASO = 8000      // ms por diapositiva en la pared
const PUNTOS = 6       // con más diapositivas, los puntos no entran: queda solo la cuenta (3 / 11)

function sonarSolo(e) {   // al darle sonido a un video, los demás de la tele se callan
  const v = e.currentTarget
  if (v.muted) return
  for (const otro of v.closest('.tele')?.querySelectorAll('video') ?? []) if (otro !== v) otro.muted = true
}

// el margen ('13%') se descuenta del tamaño del logo: como padding se mediría contra el ancho del
// contenedor (la cabecera entera) y el logo podía quedar en cero
export function Logo({ cliente, className }) {
  const lado = `${100 - 2 * parseFloat(cliente.margen ?? 0)}%`
  return (
    <span className={className} style={{ background: cliente.fondo ?? cliente.bandera?.tela }}>
      <img src={cliente.logo} alt="" draggable={false} style={{ objectFit: cliente.ajuste ?? 'cover', width: lado, height: lado, placeSelf: 'center' }} />
    </span>
  )
}

// onVer: (solo ampliada y en la diapositiva que se ve) tocar un post lo muestra solo, en grande
function Pieza({ pieza, pagina, ampliado, onVer }) {
  const estilo = { width: `${pieza.ancho}px`, height: `${pieza.alto}px` }
  if (pieza.tipo === 'video') {
    return (
      <video
        ref={prepararVideo}
        className="tele__pieza"
        style={estilo}
        src={pieza.src}
        poster={pieza.poster}
        data-pagina={pagina}
        muted
        loop
        playsInline
        preload="metadata"
        controls={ampliado}
        onVolumeChange={sonarSolo}
        aria-label={pieza.alt}
      />
    )
  }
  if (!onVer) return <img className="tele__pieza" style={estilo} src={pieza.src} alt={pieza.alt} decoding="async" draggable={false} />
  return (
    <img
      className="tele__pieza tele__pieza--ver"
      style={estilo}
      src={pieza.src}
      alt={pieza.alt}
      decoding="async"
      draggable={false}
      role="button"
      tabIndex={0}
      title="Ver sola"
      onClick={(e) => { e.stopPropagation(); onVer(pieza) }}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onVer(pieza) } }}
    />
  )
}

// un post solo, lo más grande que entre en la tele; los muy largos (mailings) a un ancho cómodo y
// se recorren hacia abajo
function medidaFoco(p, d) {
  const u = Math.min(d.w, d.h)
  const ancho = d.w - 0.12 * u, alto = d.h - (d.w >= d.h ? 0.26 : 0.32) * u   // (lo que dejan el botón y el pie: PalcoTele.css)
  if (p.h / p.w > 1.9) {
    const w = Math.min(p.w * 1.25, d.w >= d.h ? d.w * 0.42 : ancho)
    return { w, h: (w * p.h) / p.w, desliza: true }
  }
  const s = Math.min(ancho / p.w, alto / p.h, 2.2)
  return { w: p.w * s, h: p.h * s, desliza: false }
}

// palco libre: la tele muestra lo mismo que la pantalla gigante del final (mis datos y los mismos
// botones); se enciende como marcador al entrar al palco. Los mensajes ya escritos hablan del palco
export function Contacto({ activa }) {
  return (
    <div className={`marcador marcador--tele${activa ? ' marcador--on' : ''}`}>
      <PantallaContacto contexto="palco" enfocable={activa} />
    </div>
  )
}

export default function PalcoTele({ cliente, geo, activa, ampliado, setAmpliado, escRef }) {
  const piezas = cliente.piezas
  const funciones = cliente.funciones ?? []
  const hay = piezas.length > 0
  const t = geo.tele
  const d = t.movil && cliente.libre ? { ...t, s: 1 } : destino(t)
  const paredX = t.movil ? t.x + (t.w - d.w / d.s) / 2 : t.x
  const paredY = t.movil ? t.y + (t.h - d.h / d.s) / 2 : t.y
  // dónde termina la cabecera (cambia con el largo del nombre y de las funciones): las piezas van debajo
  const [tope, setTope] = useState(null)
  const maximo = t.movil && d.h > d.w ? 1 : cliente.porPantalla
  const { arriba, paginas } = useMemo(() => paginar(piezas, d.w, d.h, tope, maximo), [piezas, d.w, d.h, tope, maximo])
  const n = paginas.length
  const [pagina, setPagina] = useState(0)
  const pg = Math.min(pagina, Math.max(0, n - 1))
  const [foco, setFoco] = useState(null)      // el post que se ve solo (ampliada)
  const vista = ampliado ? foco : null
  const teleRef = useRef(null), cerrarRef = useRef(null), cabeceraRef = useRef(null), focoRef = useRef(null)
  const toque = useRef(null), arrastre = useRef(false)
  const reducido = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  // la tele está armada a su tamaño ampliado: offsetTop/offsetHeight ya vienen en esa escala
  useLayoutEffect(() => {
    const el = cabeceraRef.current
    if (!el) return
    const medir = () => setTope(Math.ceil(el.offsetTop + el.offsetHeight))
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => ro.disconnect()
  }, [hay])

  const ir = useCallback((i) => setPagina(((i % n) + n) % n), [n])
  const abrir = () => { if (hay && activa && !ampliado) { setFoco(null); setAmpliado(true) } }
  const cerrar = useCallback(() => {
    setAmpliado(false)
    teleRef.current?.focus({ preventScroll: true })
  }, [setAmpliado])
  const ver = (pieza) => { if (!arrastre.current) setFoco(pieza) }   // (no si fue un deslizamiento)
  const dejarDeVer = useCallback(() => {
    setFoco(null)
    cerrarRef.current?.focus({ preventScroll: true })
  }, [])

  // Esc cierra primero el post solo, luego la tele ampliada y recién el palco (PalcoInterior.jsx mira escRef)
  useEffect(() => {
    escRef.current = vista ? dejarDeVer : ampliado ? cerrar : null
    return () => { escRef.current = null }
  }, [vista, ampliado, cerrar, dejarDeVer, escRef])

  // ampliada: el foco va a "Cerrar" y las flechas del teclado pasan las diapositivas (no con un post solo)
  useEffect(() => {
    if (!ampliado || vista) return
    cerrarRef.current?.focus({ preventScroll: true })
    const tecla = (e) => {
      if (e.key === 'ArrowRight') ir(pg + 1)
      else if (e.key === 'ArrowLeft') ir(pg - 1)
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [ampliado, vista, ir, pg])

  // post solo: el foco va a su botón para volver
  useEffect(() => { if (vista) focoRef.current?.focus({ preventScroll: true }) }, [vista])

  // en la pared las diapositivas pasan solas
  useEffect(() => {
    if (!activa || ampliado || n < 2 || reducido) return
    const id = setInterval(() => setPagina((p) => (p + 1) % n), PASO)
    return () => clearInterval(id)
  }, [activa, ampliado, n, reducido])

  // solo suenan/corren los videos de la diapositiva que se ve (y no con un post solo encima); en la
  // pared, siempre mudos
  useEffect(() => {
    for (const v of teleRef.current?.querySelectorAll('video') ?? []) {
      if (!ampliado) v.muted = true
      if (activa && !vista && Number(v.dataset.pagina) === pg) v.play()?.catch(() => {})
      else v.pause()
    }
  }, [activa, ampliado, vista, pg, paginas])

  // deslizar (ampliada): pasar de diapositiva
  const bajar = (e) => {
    arrastre.current = false
    const controles = e.target.tagName === 'VIDEO' && (!t.movil || e.clientY > e.target.getBoundingClientRect().bottom - 52)
    toque.current = controles || vista ? null : e.clientX
  }
  const subir = (e) => {
    if (!ampliado || toque.current === null) return
    const dx = e.clientX - toque.current
    toque.current = null
    arrastre.current = Math.abs(dx) > 10
    if (n > 1 && Math.abs(dx) > 48) ir(pg + (dx < 0 ? 1 : -1))
  }
  const medida = vista && medidaFoco(vista, d)

  const clases = ['tele', activa && 'tele--activa', ampliado && 'tele--ampliada', hay && 'tele--piezas'].filter(Boolean).join(' ')
  const estilo = {
    '--marca': cliente.color,
    width: `${d.w}px`,
    height: `${d.h}px`,
    transform: ampliado ? `translate(${d.x}px, ${d.y}px)` : `translate(${paredX}px, ${paredY}px) scale(${1 / d.s})`,
  }
  const enPared = hay && !ampliado

  return (
    <>
      {ampliado && <div className="sala__cortina" onClick={cerrar} aria-hidden="true" />}
      <div
        ref={teleRef}
        className={clases}
        style={estilo}
        role={enPared ? 'button' : 'region'}
        tabIndex={activa && enPared ? 0 : -1}
        aria-label={hay ? `Piezas de ${cliente.nombre}${enPared ? ': ver en grande' : ''}` : cliente.libre ? 'Palco disponible: contáctame' : `Pantalla de ${cliente.nombre}`}
        onClick={abrir}
        onKeyDown={(e) => { if (enPared && e.key === 'Enter') { e.preventDefault(); abrir() } }}
        onPointerDown={bajar}
        onPointerUp={subir}
        onPointerCancel={() => { toque.current = null }}
      >
        <div className="tele__vidrio">
          <div className="tele__fondo" />
          {hay ? (
            <>
              <div ref={cabeceraRef} className="tele__cabecera">
                <div className="tele__marca">
                  <Logo cliente={cliente} className="tele__logo" />
                  <span className="tele__nombre">
                    <span className="tele__titulo t-display">{cliente.nombre}</span>
                    <span className="tele__resumen t-label">{resumen(piezas)}</span>
                  </span>
                </div>
                {funciones.length > 0 && (
                  <div className="tele__rol">
                    <span className="tele__rol-titulo t-label">Mis funciones</span>
                    <ul className="tele__funciones">
                      {funciones.map((f) => <li key={f} className="t-label">{f}</li>)}
                    </ul>
                  </div>
                )}
              </div>
              {(n > 1 || paginas[pg]?.serie) && (
                <span className="tele__pie t-label">
                  {paginas[pg]?.serie && <span className="tele__serie">{paginas[pg].serie}</span>}
                  {n > 1 && <span className="tele__cuenta">{pg + 1} / {n}</span>}
                </span>
              )}
              <div className="tele__pista" style={{ transform: `translateX(${-pg * 100}%)` }}>
                {paginas.map((p, i) => (
                  <div
                    key={i}
                    className={`tele__pagina${p.fila ? '' : ' tele__pagina--col'}`}
                    style={{ paddingTop: `${arriba}px` }}
                    role="group"
                    aria-hidden={i !== pg}
                    aria-label={p.serie ?? `Diapositiva ${i + 1}`}
                  >
                    {p.piezas.map((pz) => (
                      <Pieza key={pz.src} pieza={pz} pagina={i} ampliado={ampliado} onVer={ampliado && !vista && i === pg ? ver : null} />
                    ))}
                  </div>
                ))}
              </div>
              {n > 1 && n <= PUNTOS && (
                <div className="tele__puntos">
                  {paginas.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      className={`tele__punto${i === pg ? ' tele__punto--activo' : ''}`}
                      tabIndex={ampliado ? 0 : -1}
                      aria-label={`Diapositiva ${i + 1}`}
                      aria-current={i === pg}
                      onClick={(e) => { if (ampliado) { e.stopPropagation(); ir(i) } }}
                    />
                  ))}
                </div>
              )}
              <span className="tele__ampliar t-label" aria-hidden="true"><span>⤢</span> Ver en grande</span>
            </>
          ) : cliente.libre ? (
            <Contacto activa={activa} />
          ) : (
            <div className="tele__vacio">
              <Logo cliente={cliente} className="tele__logo" />
              <span className="t-label">{cliente.nombre}</span>
            </div>
          )}
          <div className="tele__brillo" />
          {vista && (
            <div className="tele__foco" role="dialog" aria-modal="true" aria-label={vista.alt} onClick={dejarDeVer}>
              <button
                ref={focoRef}
                type="button"
                className="tele__foco-volver t-label"
                onClick={(e) => { e.stopPropagation(); dejarDeVer() }}
              >
                <span aria-hidden="true">←</span> Volver a las piezas
              </button>
              <div className={`tele__foco-lienzo${medida.desliza ? ' tele__foco-lienzo--desliza' : ''}`} data-desliza={medida.desliza || undefined}>
                <img
                  key={vista.src}
                  className="tele__foco-pieza"
                  src={vista.src}
                  alt={vista.alt}
                  style={{ width: `${medida.w}px`, height: `${medida.h}px` }}
                  draggable={false}
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
              <p className="tele__foco-pie">{vista.alt}</p>
            </div>
          )}
        </div>
      </div>
      {ampliado && n > 1 && !vista && (
        <>
          <button
            type="button"
            className="sala__flecha"
            style={{ left: `${d.fuera ? d.x - 56 : d.x + 10}px`, top: `${d.y + d.h / 2 - 22}px` }}
            aria-label="Diapositiva anterior"
            onClick={() => ir(pg - 1)}
          >‹</button>
          <button
            type="button"
            className="sala__flecha"
            style={{ left: `${d.fuera ? d.x + d.w + 12 : d.x + d.w - 54}px`, top: `${d.y + d.h / 2 - 22}px` }}
            aria-label="Diapositiva siguiente"
            onClick={() => ir(pg + 1)}
          >›</button>
        </>
      )}
      {ampliado && (
        <button
          ref={cerrarRef}
          type="button"
          className="sala__cerrar t-label"
          style={{ right: `${window.innerWidth - d.x - d.w}px`, top: `${Math.max(14, d.y - 52)}px` }}
          onClick={cerrar}
        >
          <span aria-hidden="true">✕</span> Cerrar
        </button>
      )}
    </>
  )
}

// la banderola de la marca, colgada en la pared al costado de la tele (se acerca y difumina con la sala)
export function Banderola({ cliente, geo, activa }) {
  const b = geo.bandera
  const { tela, ribete } = cliente.bandera
  return (
    <div
      className={`banderola${activa ? ' banderola--activa' : ''}`}
      style={{ left: `${b.x}px`, top: `${b.y}px`, fontSize: `${b.w / 10}px`, '--tela': tela, '--ribete': ribete, '--luz': geo.luz }}
      aria-hidden="true"
    >
      <svg className="banderola__cuerda" viewBox="0 0 100 30" preserveAspectRatio="none">
        <path d="M50 1 L5 30 M50 1 L95 30" />
      </svg>
      <span className="banderola__clavo" />
      <div className="banderola__mueve">
        <span className="banderola__palo" />
        <div className="banderola__tela">
          <div className="banderola__centro">
            <Logo cliente={cliente} className="banderola__logo" />
            <span className="banderola__franjas" />
          </div>
        </div>
        <span className="banderola__borla" />
      </div>
    </div>
  )
}
