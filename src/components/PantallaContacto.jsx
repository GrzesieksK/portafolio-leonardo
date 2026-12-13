import { DATOS } from '../data/perfil.js'
import './Marcador.css'

/*
  La pantalla de contacto, como el marcador de un estadio: arriba la franja con el cargo (rojo del
  estadio), el nombre en LED blanco, el teléfono en una casilla de marcador (las cifras giran como un
  contador al encenderse), el correo y los botones "Contáctame" y "Ver CV".
  La usan la pantalla gigante del final (Marcador.jsx) y las teles de los palcos disponibles
  (PalcoTele.jsx). En los palcos se suma, a la izquierda, la invitación de siempre ("Palco
  disponible · Tu marca puede aparecer aquí" con el lugar del logo); los datos van a la derecha y los
  botones abajo, a lo ancho (en vertical, todo en una columna).

  · El número abre WhatsApp; "Contáctame" abre Gmail con un correo nuevo para mí; el correo de la
    pantalla es solo texto (se puede copiar); "Ver CV" abre el PDF.
  · contexto: 'general' o 'palco' (la invitación y el mensaje ya escrito en WhatsApp y en Gmail).
  · enfocable: false mientras no se ve (los enlaces no reciben el foco del teclado).
  · El encendido lo anima .marcador--on en un elemento de afuera (Marcador.css).
*/

const TIRA = '01234567890123456789'.split('')   // una vuelta entera y cae en su cifra

// una cifra del marcador: gira como un contador y se detiene en d. La cifra fija (invisible) le da
// el ancho y el alto exactos de la letra: la tira que gira nunca queda cortada a los costados
function Cifra({ d, k }) {
  return (
    <span className="marcador__cifra" style={{ '--d': d, '--k': k }}>
      <span className="marcador__fija">{d}</span>
      <span className="marcador__tira">{TIRA.map((c, i) => <span key={i}>{c}</span>)}</span>
    </span>
  )
}

const afuera = { target: '_blank', rel: 'noopener noreferrer' }

export default function PantallaContacto({ ref, contexto = 'general', enfocable = true, className = '' }) {
  const palco = contexto === 'palco'
  const enlaces = DATOS.enlaces[contexto] ?? DATOS.enlaces.general
  const tab = enfocable ? undefined : -1
  let i = 0, k = 0
  return (
    <section ref={ref} className={`marcador__panel marcador__panel--${palco ? 'palco' : 'general'} ${className}`}
      aria-label={palco ? 'Palco disponible: datos de contacto' : 'Datos de contacto'}>
      <span className="marcador__leds" aria-hidden="true" />
      <span className="marcador__scan" aria-hidden="true" />
      <span className="marcador__mascara" aria-hidden="true" />
      <span className="marcador__reflejo" aria-hidden="true" />
      <div className="marcador__contenido">
        <p className="marcador__barra t-label">
          <span className="marcador__vivo" aria-hidden="true" />
          {/* en dos líneas (celular) corta después de la barra, no antes */}
          <span className="marcador__cargo">{DATOS.cargo.replace(' /', ' /')}</span>
        </p>

        <div className="marcador__cuerpo">
          {palco && (
            <>
              <div className="marcador__oferta">
                <span className="marcador__hueco t-label" aria-hidden="true">Tu logo</span>
                <div className="marcador__invita">
                  <span className="marcador__sobre t-label">Palco disponible</span>
                  <p className="marcador__titulo t-display"><span>Tu marca</span> puede<br />aparecer aquí</p>
                </div>
              </div>
              <span className="marcador__linea" aria-hidden="true" />
            </>
          )}

          <div className="marcador__ficha">
            {/* el nombre y el teléfono forman un bloque del mismo ancho (la casilla se estira al nombre) */}
            <div className="marcador__bloque">
              <h2 className="marcador__nombre t-display" aria-label={DATOS.nombre.join(' ')}>
                {DATOS.nombre.map((p) => (
                  <span key={p} className="marcador__palabra" aria-hidden="true">
                    {[...p].map((c) => <span key={i} className="marcador__letra" style={{ '--i': i++ }}>{c}</span>)}
                  </span>
                ))}
              </h2>
              {/* el teléfono entero en UNA casilla (los grupos solo con un espacio): abre WhatsApp */}
              <a className="marcador__fono t-display" href={enlaces.whatsapp} {...afuera} tabIndex={tab}
                aria-label={`WhatsApp ${DATOS.telefono.join(' ')}`} title="Escribirme por WhatsApp">
                {DATOS.telefono.map((g) => (
                  <span key={g} className="marcador__grupo" aria-hidden="true">
                    {[...g].map((c, j) => (/\d/.test(c) ? <Cifra key={j} d={+c} k={k++} /> : <span key={j} className="marcador__signo" />))}
                  </span>
                ))}
              </a>
            </div>
            <p className="marcador__correo t-label">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5h18v11H3z M3.5 7l8.5 6.5L20.5 7" /></svg>
              <span className="marcador__texto">{DATOS.correo}</span>
            </p>
          </div>

          <div className="marcador__botones">
            <a className="marcador__boton marcador__boton--contacto t-label" href={enlaces.gmail} {...afuera} tabIndex={tab} title="Escribirme por Gmail">
              Contáctame <span aria-hidden="true">→</span>
            </a>
            <a className="marcador__boton marcador__boton--cv t-label" href={DATOS.cv} {...afuera} tabIndex={tab} title="Abrir mi CV (PDF)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2.8h8.2L19 7.6v13.6H6z M14 3v5h5 M9 12.5h7 M9 16h7" /></svg>
              Ver CV
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
