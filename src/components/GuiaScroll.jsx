import './GuiaScroll.css'

/*
  Indicación de scroll, abajo al centro: igual de sutil que la de la portada (Hero: "Scroll" con una
  línea fina que se dibuja). La línea marca hacia dónde ir:
  · dir 'abajo' (en los palcos): la línea va debajo del texto y crece hacia abajo.
  · dir 'arriba' (al final): la línea va encima del texto y crece hacia arriba.
  Se muestra desde el CSS de quien la usa (CanchaZoom.css: en los palcos · Marcador.css: con la
  pantalla gigante encendida); es solo una pista visual.
*/
export default function GuiaScroll({ dir = 'abajo' }) {
  return (
    <div className={`guia guia--${dir} t-label`} aria-hidden="true">
      <span>Scroll</span>
      <i />
    </div>
  )
}
