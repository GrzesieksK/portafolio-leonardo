import { useEffect, useRef, useState } from 'react'
import { CLIENTES, palcoDe } from '../data/clientes.js'
import { precargarInterior } from './interiorCarga.js'
import { control } from './gente/control.js'
import { Y, BASE, ASIENTOS, f, G, radio, por, xEn, contornoAsientos, bordeVecino } from '../data/palcosGeo.js'

/*
  Palcos del último fotograma del zoom (medidos sobre el fotograma de 1920×1080).
  Cada palco se dibuja con SUS líneas: la ventana del segundo piso, el borde de la
  franja entre pisos, la sala de vidrio, su puerta doble (con el parante del medio),
  el contorno de sus asientos (respaldo por respaldo, medido sobre la imagen) y los escalones delante
  de la puerta. La silueta sigue su forma real: donde los asientos del palco vecino
  tapan parte de la puerta, el contorno hace el escalón.

  Estados (solo con el video quieto en su final: .zoom__fondo--final):
   · normal: las líneas se ven resaltadas, sin luz → se entiende que se pueden elegir
   · mouse encima: las líneas del palco se encienden (trazo de luz que se dibuja) y
     el resto del fondo se oscurece un poco, con un borde suave alrededor del palco
   · al salir: vuelve el fondo normal y las líneas sin luz
  En celular: tocar un palco lo enciende; tocar fuera (o hacer scroll) lo apaga.
*/


// Si los asientos propios (su costado derecho d) tapan el pie del marco izquierdo de la puerta
// (x = pi), el borde de la puerta los sigue: puntos de arriba hacia abajo hasta el umbral u
function pieIzquierdo(d, pi, u) {
  const pts = [...d.filter((q) => q[1] < u), [xEn(d, u), u]]
  if (pts.at(-1)[0] <= pi + 0.5) return null
  const k = pts.findIndex((q) => q[0] > pi)
  const cruce = k > 0
    ? [pi, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * (pi - pts[k - 1][0]) / (pts[k][0] - pts[k - 1][0])]
    : [pi, pts[0][1]]
  return [cruce, ...pts.slice(k)]
}

// Arma la silueta (para el área, la luz y el hueco del oscurecido) y las líneas del palco
const PALCOS = BASE.map((p, i) => {
  const [pi, pc, pd] = p.puerta
  const u = p.umbral ?? Y.umbral
  const [e1, e2] = p.escalones ?? [Y.escalon1, Y.escalon2]
  const a = ASIENTOS[i], prev = BASE[i - 1], vecino = ASIENTOS[i + 1]
  // la sala empieza donde termina la puerta del palco anterior (si la puerta se mete)
  const sala = prev && prev.puerta[2] - p.L > 3 ? prev.puerta[2] : p.L
  // los asientos del palco siguiente tapan la parte baja de la puerta
  const B = bordeVecino(vecino, pd)
  // …o empiezan más a la derecha (palco 9): los escalones de la puerta llegan hasta ellos
  const S = !B && vecino && xEn(vecino.izq, Y.base) > pd + 3
    ? [[xEn(vecino.izq, u), u], ...vecino.izq.filter((q) => q[1] > u)]
    : null
  const finEscalon = (y) => (B ? xEn(B, y) : S ? xEn(vecino.izq, y) : pd)

  // silueta: sala → puerta (recortada por los asientos vecinos) → pie → asientos propios
  const x0 = a.e[0] + G, y0 = a.y[0], r0 = radio(a, 0)
  let silueta = `M${sala} ${Y.techo}H${pd}` +
    (B ? `V${f(B[0][1])}` + por(B) : S ? `V${u}` + por(S) : `V${Y.base}`) +
    `H${f(a.izq.at(-1)[0])}` + por(a.izq.slice(0, -1).reverse())
  if (sala <= x0) silueta += `H${sala}`
  else if (sala < x0 + r0) silueta += `L${f(x0)} ${f(y0 + r0)}L${sala} ${f(y0 + r0 * (1 - Math.sqrt((sala - x0) / r0)) ** 2)}`
  else silueta += `L${f(x0)} ${f(y0 + r0)}Q${f(x0)} ${f(y0)} ${f(x0 + r0)} ${f(y0)}H${sala}`
  silueta += 'Z'

  // marco de la puerta (si los asientos, vecinos o propios, tapan su pie, sigue su borde)
  const pie = pieIzquierdo(a.der, pi, u)
  const puerta = `M${pi} ${Y.puerta}H${pd}` +
    (B && B[0][1] < u
      ? `V${f(B[0][1])}` + por(B.filter((q) => q[1] < u)) + `L${f(xEn(B, u))} ${u}`
      : `V${u}`) +
    (pie ? por([...pie].reverse()) : `L${pi} ${u}`) + 'Z'
  const escalon = (y) => `M${f(xEn(a.der, y))} ${y}H${f(finEscalon(y))}`

  const lineas = [
    silueta,
    `M${sala} ${Y.piso2}H${pd}`,      // ventana del 2.º piso (abajo)
    `M${sala} ${Y.banda}H${pd}`,      // comienzo de la sala
    puerta,                           // marco de la puerta
    contornoAsientos(a),              // respaldos silla por silla y costados de los asientos
    escalon(e1),                      // escalones de la puerta
    escalon(e2),
  ]
  if (pc) lineas.push(`M${pc} ${Y.puerta}V${u}`)  // parante entre las dos hojas
  return { silueta, lineas, cx: (sala + pd) / 2 }
})

const VISTA = { lg: '0 0 1920 1080', movil: '656 0 608 1080' } // movil: el mismo recorte que sus fotogramas
const RANGO = { lg: [0, 1920], movil: [656, 1264] }

// Luz del trazo al encender un palco: el color de la marca del cliente; los palcos libres
// ("Disponible") se encienden en blanco
const LUZ_LIBRE = { color: '#dfe7ee' }
const ESPERA_AVISO = 30000   // ms sin hacer nada para que vuelva "Selecciona un palco"
const luzDe = (i) => (CLIENTES[i]?.color ? CLIENTES[i] : LUZ_LIBRE)

// Luz del trazo: núcleo nítido con halo del color dado
function LuzFiltro({ id, color }) {
  return (
    <filter id={id} x="-20%" y="-40%" width="140%" height="180%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="6" result="difuso" />
      <feFlood floodColor={color} floodOpacity="0.9" />
      <feComposite in2="difuso" operator="in" result="halo" />
      <feGaussianBlur in="SourceGraphic" stdDeviation="1.4" result="nucleo" />
      <feMerge>
        <feMergeNode in="halo" />
        <feMergeNode in="halo" />
        <feMergeNode in="nucleo" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  )
}

// Escudo del cliente: su logo en un cuadrado redondeado (o su nombre si aún no hay logo)
function Escudo({ c, grande }) {
  return (
    <div className={`escudo${grande ? ' escudo--grande' : ''}`} style={{ '--fondo': c.fondo }}>
      {c.logo
        ? <img src={c.logo} alt={grande ? c.nombre : ''} draggable="false" style={{ objectFit: c.ajuste ?? 'cover', padding: c.margen }} />
        : <span className="escudo__texto t-display">{c.texto}</span>}
    </div>
  )
}

// Escudo grande abajo al centro: sale del medio de la cancha hacia arriba, como el escudo de
// un equipo en la transmisión de un partido (destello en el césped, sube girando y brillo; solo el logo)
function Escena({ c, sale }) {
  return (
    <div className={`escena${sale ? ' escena--sale' : ''}`}>
      <span className="escena__luz" />
      <span className="escena__haz" />
      <div className="escena__giro">
        <Escudo c={c} grande />
      </div>
    </div>
  )
}

// dentro: se está visitando un palco (PalcoInterior)
export default function Palcos({ set, onEntrar, dentro = false, movil = false }) {
  const [sel, setSel] = useState(null)       // palco encendido
  const [hueco, setHueco] = useState(null)   // último palco encendido (el hueco sigue mientras se aclara)

  // la gente de los palcos va encima de las líneas: se oscurece sola con lo mismo (PalcosGente.jsx)
  useEffect(() => {
    control.sel = sel ?? -1
    control.hueco = hueco === null ? null : PALCOS[hueco].silueta
  }, [sel, hueco])
  const [escena, setEscena] = useState(null) // escudo grande: { i, sale }
  const [vista, setVista] = useState(null)   // parte del fotograma que se ve (x en el fotograma)
  const [aviso, setAviso] = useState(true)   // título "Selecciona un palco"
  const [final, setFinal] = useState(false)  // se ve esta parte (video quieto en su último fotograma)
  // al salir de un palco el título vuelve a aparecer (igual que al volver a esta parte con el scroll)
  const [estabaDentro, setEstabaDentro] = useState(dentro)
  if (estabaDentro !== dentro) {
    setEstabaDentro(dentro)
    if (!dentro) setAviso(true)
  }
  const svgRef = useRef(null)
  const escenaRef = useRef(null)

  const tipoRef = useRef('mouse')   // con qué se tocó por última vez (mouse, dedo, lápiz)
  const encender = (i) => {
    precargarInterior(palcoDe(i).interior)   // los videos para entrar (si no se pidieron ya)
    setAviso(false)
    setSel(i)
    setHueco(i)
    setEscena((e) => (CLIENTES[i] ? { i, sale: false } : e && { ...e, sale: true }))
  }
  const apagar = () => {
    setSel(null)
    setEscena((e) => (e && !e.sale ? { ...e, sale: true } : e))
  }

  // clic en un palco: se entra por su puerta (con el dedo: el 1er toque lo enciende, el 2º entra).
  // Los libres también (palcoDe: adentro, la tele invita a contactarme)
  const entrar = (i) => {
    if (!palcoDe(i).interior || !onEntrar) return
    apagar()
    setAviso(false)
    onEntrar(i)
  }

  // el escudo grande termina de salir y se quita
  useEffect(() => {
    if (!escena?.sale) return
    const t = setTimeout(() => setEscena((e) => (e?.sale ? null : e)), 420)
    return () => clearTimeout(t)
  }, [escena])

  // celular: tocar fuera de los palcos o hacer scroll los apaga; mouse: al irse del final
  useEffect(() => {
    if (sel === null) return
    const fuera = (e) => { if (!e.target.closest?.('.palco, .palcos__entrar')) apagar() }
    const panorama = movil ? svgRef.current.parentElement.parentElement : null
    panorama?.addEventListener('scroll', apagar)
    window.addEventListener('pointerdown', fuera, true)
    window.addEventListener('scroll', apagar, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', fuera, true)
      panorama?.removeEventListener('scroll', apagar)
      window.removeEventListener('scroll', apagar)
    }
  }, [sel, movil])

  // ¿se ve esta parte? (la clase la pone CanchaZoom cuando el video llega a su final). Al irse a
  // otra parte (scroll hacia arriba o hacia la pantalla gigante) el título queda listo: al volver
  // aparece de nuevo "Selecciona un palco"
  useEffect(() => {
    const fondo = svgRef.current.parentElement
    const ver = () => {
      const f = fondo.classList.contains('zoom__fondo--final')
      setFinal(f)
      if (!f) setAviso(true)
    }
    ver()
    const mo = new MutationObserver(ver)
    mo.observe(fondo, { attributes: true, attributeFilter: ['class'] })
    return () => mo.disconnect()
  }, [])

  // en pantallas anchas (donde se ven los palcos con interior) sus videos se bajan apenas se
  // llega a esta parte, para que al hacer clic la entrada arranque al instante
  useEffect(() => {
    if (final && set === 'lg' && !movil) CLIENTES.forEach((c) => precargarInterior(c?.interior))
  }, [final, set, movil])

  // el título vuelve solo si la persona pasa 30 s sin hacer nada en esta parte (sin palco
  // encendido); cualquier movimiento, toque, tecla o scroll vuelve a contar desde cero
  useEffect(() => {
    if (aviso || !final || sel !== null) return
    let t = 0
    const contar = () => { clearTimeout(t); t = setTimeout(() => setAviso(true), ESPERA_AVISO) }
    const ev = ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart', 'scroll']
    ev.forEach((n) => window.addEventListener(n, contar, { passive: true }))
    contar()
    return () => { clearTimeout(t); ev.forEach((n) => window.removeEventListener(n, contar)) }
  }, [aviso, final, sel])

  // dónde termina el pie de los palcos en pantalla (el escudo grande va debajo, sin taparlos)
  // y qué parte del fotograma se ve (los escudos chicos no se salen de la pantalla)
  useEffect(() => {
    const svg = svgRef.current, esc = escenaRef.current
    const medir = () => {
      const m = svg.getScreenCTM()
      if (!m) return
      const caja = svg.getBoundingClientRect()
      const pie = m.d * Y.base + m.f - caja.top
      esc.style.setProperty('--pie', `${Math.round(pie)}px`)
      const inv = m.inverse()
      setVista([inv.a * caja.left + inv.e, inv.a * caja.right + inv.e])
    }
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(svg)
    return () => ro.disconnect()
  }, [set])

  const [v0, v1] = vista ?? RANGO[set] ?? RANGO.lg
  const cliente = escena && CLIENTES[escena.i]

  return (
    <>
      <svg
        ref={svgRef}
        className={`zoom__palcos${sel !== null ? ' zoom__palcos--activo' : ''}`}
        viewBox={VISTA[set] ?? VISTA.lg}
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          {/* luz del trazo: núcleo blanco cálido con halo amarillo; con cliente, del color de su marca */}
          {PALCOS.map((p, i) => <LuzFiltro key={i} id={`palco-luz-${i}`} color={luzDe(i).color} />)}
          {/* líneas sin luz: un filo oscuro para que se lean sobre el vidrio claro */}
          <filter id="palco-contraste" x="-5%" y="-10%" width="110%" height="120%">
            <feGaussianBlur in="SourceAlpha" stdDeviation="1.2" result="borde" />
            <feFlood floodColor="#000" floodOpacity="0.7" />
            <feComposite in2="borde" operator="in" result="sombra" />
            <feMerge>
              <feMergeNode in="sombra" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="palco-hueco-suave" x="-20%" y="-40%" width="140%" height="180%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
          {/* oscurecido: todo menos el palco encendido (con borde suave) */}
          <mask id="palco-mascara" maskUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1080">
            <rect x="0" y="0" width="1920" height="1080" fill="#fff" />
            {hueco !== null && (
              <path d={PALCOS[hueco].silueta} fill="#000" stroke="#000" strokeWidth="14" strokeLinejoin="round" filter="url(#palco-hueco-suave)" />
            )}
          </mask>
        </defs>

        <rect className="palcos__sombra" x="0" y="0" width="1920" height="1080" mask="url(#palco-mascara)" />

        {PALCOS.map((p, i) => (
          <g
            key={i}
            className={`palco${sel === i ? ' palco--activo' : ''}${palcoDe(i).interior ? ' palco--entra' : ''}`}
            style={{ '--marca': luzDe(i).color, '--nucleo': luzDe(i).nucleo }}
            data-palco={i + 1}
          >
            <path
              className="palco__area"
              d={p.silueta}
              onPointerEnter={(e) => { if (!movil && e.pointerType === 'mouse') encender(i) }}
              onPointerLeave={(e) => { if (!movil && e.pointerType === 'mouse' && sel === i) apagar() }}
              onPointerDown={(e) => {
                if (movil) return
                tipoRef.current = e.pointerType
                if (e.pointerType === 'mouse') return
                if (sel === i && palcoDe(i).interior) entrar(i)
                else if (sel === i) apagar()
                else encender(i)
              }}
              role={movil ? 'button' : undefined}
              aria-label={movil ? CLIENTES[i]?.nombre ?? `Palco ${i + 1} disponible` : undefined}
              aria-pressed={movil ? sel === i : undefined}
              tabIndex={movil ? 0 : undefined}
              onKeyDown={movil ? (e) => {
                if (e.key === 'Enter') {
                  if (sel === i) entrar(i)
                  else encender(i)
                }
              } : undefined}
              onClick={() => {
                // El navegador cancela el clic cuando el dedo arrastra la tribuna.
                if (movil && sel !== i) encender(i)
                else if (movil || tipoRef.current === 'mouse') entrar(i)
              }}
            />
            <g className="palco__lineas" filter="url(#palco-contraste)">
              {p.lineas.map((d, k) => <path key={k} d={d} />)}
            </g>
            <g className="palco__luz" filter={`url(#palco-luz-${i})`}>
              {p.lineas.map((d, k) => <path key={k} d={d} pathLength="100" />)}
            </g>
            {/* encima del palco (sobre la tribuna de arriba, sin tapar el palco): el escudo
                chico del cliente o, en los palcos libres, el cartel "Disponible" */}
            <foreignObject
              className="palco__marca"
              x={f(Math.min(Math.max(p.cx, v0 + 62), v1 - 62) - 60)}
              y="262" width="120" height="128"
            >
              <div className={`marca${CLIENTES[i] ? '' : ' marca--pronto'}`}>
                {CLIENTES[i]
                  ? <Escudo c={CLIENTES[i]} />
                  : <span className="marca__pronto t-label">Disponible</span>}
                <span className="marca__punta" />
              </div>
            </foreignObject>
          </g>
        ))}
      </svg>

      {/* título arriba al centro: invita a elegir un palco (se va al encender el primero) */}
      <p className={`palcos__aviso t-display${aviso && sel === null ? ' palcos__aviso--ver' : ''}`}>Selecciona un palco</p>

      {movil && sel !== null && (
        <button type="button" className="palcos__entrar t-label" onClick={() => entrar(sel)}>
          Entrar <span aria-hidden="true">→</span>
        </button>
      )}

      {/* escudo grande: abajo al centro, debajo de los palcos */}
      <div ref={escenaRef} className="palcos__escena">
        {cliente && <Escena key={escena.i} c={cliente} sale={escena.sale} />}
      </div>
    </>
  )
}
